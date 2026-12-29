"""Single-instance Render service with a shared Neon Postgres database."""
import ipaddress
import os
import re
import sqlite3
import threading
from urllib.parse import urlsplit

import certifi
import psycopg
import portal
import server


class Postgres:
    def __init__(self, url):
        self.url = url
        self.limit = threading.BoundedSemaphore(12)

    def raw(self):
        return psycopg.connect(self.url, connect_timeout=10, prepare_threshold=None)

    def setup(self):
        # Only new databases use this schema. Local SQLite migrations stay local.
        # A nullable "due REAL," also needs sub-second precision for Web Push.
        schema = re.sub(r'\bREAL\b', 'DOUBLE PRECISION',
                        (server.SCHEMA + portal.SCHEMA).replace(' BLOB ', ' BYTEA '))
        with self.raw() as conn:
            conn.execute("SELECT pg_advisory_xact_lock(58143901)")
            conn.execute(schema)
            if conn.execute("""SELECT 1 FROM information_schema.columns
                WHERE table_schema=current_schema() AND table_name='go_push_devices'
                  AND column_name='due' AND data_type='real'""").fetchone():
                conn.execute('ALTER TABLE go_push_devices ALTER COLUMN due TYPE DOUBLE PRECISION')
            # PostgreSQL fills trailing columns omitted from INSERT ... VALUES.
            for table in ('organizations','requests','go_users','go_invites'):
                conn.execute(psycopg.sql.SQL(
                    "ALTER TABLE {} ADD COLUMN IF NOT EXISTS rowid BIGINT GENERATED ALWAYS AS IDENTITY"
                ).format(psycopg.sql.Identifier(table)))

    def connect(self):
        if not self.limit.acquire(timeout=10):
            raise psycopg.OperationalError("Busy")
        try:
            return Transaction(self.raw(), self.limit)
        except Exception:
            self.limit.release()
            raise


class Transaction:
    def __init__(self, raw, limit):
        self.raw, self.limit = raw, limit

    def execute(self, query, values=()):
        if query == "BEGIN IMMEDIATE":
            # Same writer serialization as the local service, including invite claims.
            return self.raw.execute("SELECT pg_advisory_xact_lock(58143901)")
        if query == "BEGIN":
            return self.raw.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        if query.startswith("INSERT OR IGNORE "):
            query = query.replace("INSERT OR IGNORE ", "INSERT ", 1) + " ON CONFLICT DO NOTHING"
        try:
            return self.raw.execute(query.replace("?", "%s"), values)
        except psycopg.IntegrityError:
            raise sqlite3.IntegrityError("duplicate") from None
        except (psycopg.DataError, psycopg.ProgrammingError):
            raise ValueError("invalid") from None

    def __enter__(self):
        return self

    def __exit__(self, error, *_):
        if error is None:
            self.raw.commit()
        else:
            self.raw.rollback()

    def close(self):
        try:
            self.raw.close()
        finally:
            self.limit.release()


class Hosted(server.Handler):
    is_go = True

    def allowed(self):
        return self.headers.get_all("Host", []) == [self.server.domain]

    def public_go(self):
        # Render terminates TLS and redirects plain HTTP at the edge.
        return self.allowed()

    def rate_address(self):
        try:
            return str(ipaddress.ip_address(self.headers.get('X-Forwarded-For','').split(',')[-1].strip()))
        except ValueError:
            return self.client_address[0]

    def do_GET(self):
        if self.path == '/healthz':
            self.respond(b'{"ok":true}')
            return
        if not self.allowed():
            return self.send_error(404)
        path = urlsplit(self.path).path
        if path in ('/admin', '/campus', '/campus/'):
            self.send_response(302)
            self.send_header('Location', '/admin/' if path=='/admin' else '/')
            self.end_headers()
            return
        self.is_go = path in server.GO_FILES
        super().do_GET()

    def do_POST(self):
        # Same-origin APIs. The admin and Go handlers each verify their own tokens.
        self.is_go = not self.path.startswith('/admin/api/')
        if not self.is_go:
            self.path = self.path[len('/admin'):]
        if (not re.fullmatch(r'/api/[A-Za-z]+', self.path)
                or self.headers.get('Transfer-Encoding')
                or len(self.headers.get_all('Content-Length', [])) != 1):
            return self.send_error(400)
        try:
            super().do_POST()
        except psycopg.Error:
            self.respond(b'{"error":"network"}', status=503)

    def log_request(self, code='-', size='-'):
        # Do not put user-controlled paths, payloads or credentials in logs.
        pass


if __name__ == "__main__":
    domain = server.go_domain(os.environ['RENDER_EXTERNAL_HOSTNAME'])
    dsn = os.environ['DATABASE_URL']
    if not domain or not urlsplit(dsn).hostname:
        raise SystemExit("Missing hosting configuration")
    params = psycopg.conninfo.conninfo_to_dict(dsn)
    # The bundled libpq/OpenSSL on Render may not locate the distro's CA directory.
    params.update(sslmode='verify-full', sslrootcert=certifi.where())
    db = Postgres(psycopg.conninfo.make_conninfo(**params))
    db.setup()
    server.student_push.start(db.connect, domain)
    with server.ThreadingHTTPServer(("0.0.0.0",int(os.getenv("PORT","10000"))), Hosted) as listener:
        listener.db, listener.domain = db, domain
        listener.serve_forever()

