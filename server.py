"""Local SmartKeste demo: two web interfaces and one SQLite database."""
import argparse
import ipaddress
import os
import re
import hashlib
import hmac
import json
import secrets
import sqlite3
import time
import threading
import unicodedata
import portal
import student_push
import bookings
import smart
import neural
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
FILES = {
    "/": "index.html", "/admin/": "index.html",
    **{"/"+name: name for name in (
        "app.js", "style.css", "bridge.js", "lesson-picker.js", "live.js",
        "schedule-audit.js", "planner.js", "planner.css", "dispatch.js", "dispatch.css",
        "assets/lucide.min.js", "assets/campus.png", "assets/student.png")},
}
GO_FILES = {"/": "go.html", "/go.js":"go.js", "/go.css":"go.css","/assets/campus.png":"assets/campus.png", "/live.js":"live.js",
            "/mobile.css":"mobile.css", "/go.webmanifest":"go.webmanifest",
            "/go-push.js":"go-push.js",
            "/assets/go-192.png":"assets/go-192.png", "/assets/go-512.png":"assets/go-512.png",
            "/studio.js":"studio.js", "/studio.css":"studio.css",
            "/dispatch.js":"dispatch.js", "/dispatch.css":"dispatch.css",
            "/assets/lucide.min.js":"assets/lucide.min.js","/assets/student.png":"assets/student.png"}
for routes in (FILES,GO_FILES):
    routes.update({"/rooms.js":"rooms.js","/rooms.css":"rooms.css"})
    routes.update({"/assistant.js":"assistant.js","/assistant.css":"assistant.css"})
MIME = {".webmanifest": "application/manifest+json", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8", ".png": "image/png"}
SCHEMA = """
CREATE TABLE IF NOT EXISTS organizations(
 id TEXT PRIMARY KEY, title TEXT UNIQUE NOT NULL, password BLOB NOT NULL,
 record TEXT NOT NULL, staff TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
 token TEXT PRIMARY KEY, org TEXT NOT NULL, expires REAL NOT NULL);
CREATE TABLE IF NOT EXISTS requests(
 id TEXT PRIMARY KEY, org TEXT NOT NULL, teacher TEXT NOT NULL,
 content TEXT NOT NULL, status TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS org_requests ON requests(org,teacher);
"""


def check(condition, code="invalid"):
    if not condition:
        raise portal.RequestError(code)


def password_hash(password, org):
    check(isinstance(password, str) and 8 <= len(password) <= 120)
    return hashlib.pbkdf2_hmac("sha256", password.encode(), org.encode(), 600000)


def session(conn, org):
    token = secrets.token_urlsafe(32)
    conn.execute("DELETE FROM sessions WHERE expires <= ?", (time.time(),))
    conn.execute("INSERT INTO sessions VALUES(?,?,?)",
                 (portal.digest(token), org, time.time()+portal.SESSION_SECONDS))
    return token


def inbox(conn, org, teacher=None):
    sql = "SELECT content, status FROM requests WHERE org=?"
    args = [org]
    if teacher is not None:
        sql += " AND teacher=?"
        args.append(teacher)
    return [dict(json.loads(row[0]), status=row[1])
            for row in conn.execute(sql + " ORDER BY rowid DESC", args)]


def title(r):
    values = []
    for key in ("name", "city"):
        text = r[key]
        check(isinstance(text, str) and text.strip() and len(text) <= 200)
        check(not any(unicodedata.category(c).startswith("C") for c in text))
        values.append(" ".join(unicodedata.normalize("NFKC", text).casefold().split()))
    return json.dumps(values)


def admin_session(conn, org, p):
    token = portal.digest(p.get("token",""))
    check(conn.execute("SELECT 1 FROM sessions WHERE token=? AND org=? AND expires>?",
                       (token,org,time.time())).fetchone(),"session")
    return token


generation_slot = threading.BoundedSemaphore(1)


def connect(db):
    """Local paths use SQLite. A hosted database supplies its own connection."""
    if isinstance(db, (str, bytes, os.PathLike)):
        return sqlite3.connect(db, timeout=10)
    return db.connect()


def check_generation_access(db, p):
    org = p.get("org")
    check(isinstance(org, str) and 1 <= len(org) <= 64, "session")
    with closing(connect(db)) as conn, conn:
        conn.execute("BEGIN")
        admin_session(conn, org, p)
        row = conn.execute("SELECT record FROM organizations WHERE id=?", (org,)).fetchone()
        check(row and json.loads(row[0])["revision"] == p.get("revision"), "stale")


def generate_preview(db, p):
    """A preview must not publish, block other edits, or outlive its input revision."""
    check_generation_access(db, p)
    check(generation_slot.acquire(blocking=False), "generating")
    try:
        # Keep the rest of the site available if the solver is not installed.
        import scheduler
        result = scheduler.generate(p)
    except (ValueError, TypeError, IndexError, KeyError, OverflowError, AttributeError):
        raise portal.RequestError("invalid") from None
    except Exception:
        raise portal.RequestError("generation") from None
    finally:
        generation_slot.release()
    check_generation_access(db, p)
    return result


def api(conn, action, p):
    if action == "list":
        result = []
        for (raw,) in conn.execute("SELECT record FROM organizations ORDER BY rowid"):
            r = json.loads(raw)
            result.append({k:r.get(k) for k in ("id","name","city","type")})
        return result

    org = p["org"]
    check(isinstance(org,str) and 1 <= len(org) <= 64)
    row = conn.execute("SELECT password,record,staff FROM organizations WHERE id=?", (org,)).fetchone()
    if action == "create":
        check(not row,"duplicate")
        r = p["record"]
        check(all(c.isascii() and (c.isalnum() or c in "-_") for c in org))
        check(r["id"]==org and not r.get("publicData") and not r.get("dispatchEdits"))
        check(not r.get("dateCovers") and not r.get("dateMoves"))
        portal.roster(r)
        conn.execute("INSERT INTO organizations VALUES (?,?,?,?,?)",
                     (org,title(r),password_hash(p["password"],org),json.dumps(r),"{}"))
        return {"token":session(conn,org)}

    check(row)
    current = json.loads(row[1])
    if action == "login":
        check(hmac.compare_digest(row[0],password_hash(p["password"],org)), "password")
        return {"record":current, "token":session(conn,org)}

    token = admin_session(conn, org, p)
    if action in ("moveOptions","moveClass"):
        check(p.get("revision")==current["revision"],"stale")
        before = smart.lesson(current,p.get("lesson"),p.get("sourceDate"))
        check(before, "stale")
        if action=="moveOptions":
            return portal.dated_options(conn,current,before,p)
        # Date edits never replace or decrypt the administrator's weekly draft.
        updated = dict(current)
        portal.dated_request(conn,None,before["teacherId"],updated,p,before,p["changes"],False,admin=True)
        portal.supersede_requests(conn,updated)
        portal.notify_students(conn,current,updated)
        return dict(revision=updated["revision"],dateMoves=updated["dateMoves"],inbox=inbox(conn,org))
    if action in bookings.ACTIONS:
        return bookings.api(conn,current,action,p,check,"admin","admin")
    if action == "logout":
        conn.execute("DELETE FROM sessions WHERE token=?", (token,))
        return {}
    if action in ("forecast","balance"):
        if action=="forecast":
            return smart.forecast(conn,current)
        check(portal.automatic(current),"denied")
        return smart.load_plan(conn,current)
    if action == "inbox":
        return inbox(conn,org)
    if action == "sync":
        return {"record": current if current["revision"] != p.get("revision") else None,
                "inbox": inbox(conn, org), "access": portal.access(conn, org)}
    if action == "access":
        return portal.access(conn, org)
    if action == "invite":
        return portal.invite(conn, current, p)
    if action == "revoke":
        return portal.revoke(conn, org, p)
    check(action=="save")
    check(p["previous"]==current["revision"],"stale")
    r = p["record"]
    check(r["id"]==org)
    # A server-applied move has a new revision but the administrator's encrypted
    # draft still predates that move. Only a client that merged it may save.
    check(not r.get("dispatchEdits"), "stale")
    if current.get("dispatchEdits"):
        check(p.get("dispatchBase") == current["revision"], "stale")
    if current.get("dispatch"):
        check(isinstance(r.get("dispatch"), dict), "stale")
    if "dispatch" in r:
        check(isinstance(r["dispatch"], dict) and type(r["dispatch"].get("enabled")) is bool)
    if p.get("transfers"):
        check(portal.automatic(current) and
              p["transfers"]==smart.load_plan(conn,current)["changes"],"stale")
    if smart.moves(current):
        r["dateMoves"] = smart.moves(current)
    else:
        r.pop("dateMoves",None)
    if smart.dates(current):
        r["dateCovers"] = smart.dates(current)
        check(smart.compatible(r),"dated")
    else:
        r.pop("dateCovers",None)
    check(smart.compatible(r),"dated")
    check(isinstance(p["staff"], dict))
    decision = p.get("decision")
    if decision:
        status = decision["status"]
        check(status in ("approved","rejected"))
        if status == "approved":
            pending = conn.execute("""SELECT content FROM requests
                    WHERE org=? AND id=? AND status='pending'""", (org, decision["id"])).fetchone()
            # A substitution without a verified assignee cannot be approved
            # as a normal room or time change by an older administrator tab.
            check(pending and not json.loads(pending[0]).get("substitute"), "stale")
            item=json.loads(pending[0])
            if item.get("targetDate"):
                check(r.get("publicData")==current.get("publicData"),"stale")
                smart.apply_occurrence(conn,r,item,check)
            elif item.get("swapBefore"):
                portal.verify_exchange(conn,current,r,item)
        updated=conn.execute("UPDATE requests SET status=? WHERE org=? AND id=? AND status='pending'",
                             (status,org,decision["id"]))
        check(updated.rowcount==1,"stale")
    check(bookings.compatible(conn,r),"booked")
    conn.execute("UPDATE organizations SET title=?,record=?,staff=? WHERE id=?",
                 (title(r),json.dumps(r),json.dumps(p["staff"]),org))
    portal.sync_roster(conn, r, p["staff"])
    portal.supersede_requests(conn, r)
    portal.notify_students(conn, current, r)
    return {"inbox": inbox(conn, org), "dateMoves":r.get("dateMoves",[])}


class ChangeSignal:
    """Opaque change cursor for one institution. No account data is broadcast."""

    def __init__(self):
        self.ready = threading.Condition()
        self.cursor = secrets.token_urlsafe(18)

    def publish(self):
        with self.ready:
            self.cursor = secrets.token_urlsafe(18)
            self.ready.notify_all()

    def wait(self, previous, timeout=20):
        with self.ready:
            self.ready.wait_for(lambda: previous != self.cursor, timeout=timeout)
            return self.cursor


class Changes:
    """The two HTTP listeners share a single in-process change feed."""

    def __init__(self):
        self.lock = threading.Lock()
        self.signals = {}

    def channel(self, org):
        with self.lock:
            if org not in self.signals:
                self.signals[org] = ChangeSignal()
            return self.signals[org]

    @staticmethod
    def identity(db, is_go, p):
        with closing(connect(db)) as conn:
            if is_go:
                org = portal.session_user(conn, p.get("token", ""))[2]
                check(p.get("org", org) == org, "session")
            else:
                org = p.get("org")
                check(isinstance(org, str), "session")
                admin_session(conn, org, p)
            return org

    def watch(self, db, is_go, p):
        org = self.identity(db, is_go, p)
        # Do not hold a database connection or transaction during the wait.
        cursor = self.channel(org).wait(p.get("cursor"))
        check(self.identity(db, is_go, p) == org, "session")
        return {"cursor": cursor}

    def after_commit(self, action, p, result):
        if action in ("save", "invite", "revoke", "moveClass"):
            org = p["org"]  # verified by admin_session
        elif action in ("request", "availability", "coverDay", "saveStyle", "reserveRoom", "cancelRoom", "readNotices"):
            org = result["org"]
        elif action == "signup":
            org = result["view"]["org"]
        else:
            return
        self.channel(org).publish()


class Attempts:
    """Local, thread-safe rolling limits on authentication failures."""

    def __init__(self):
        self.lock = threading.Lock()
        self.entries = {}

    def reserve(self, address, path):
        if path not in ("/api/login", "/api/create", "/api/signin", "/api/signup", "/api/preview"):
            return None
        key = (address, path)
        with self.lock:
            now = time.monotonic()
            bucket = self.entries.setdefault(key, {})
            for old in [k for k, t in bucket.items() if t < now - 60]:
                del bucket[old]
            check(len(bucket) < 10, "limited")
            ticket = object()
            bucket[ticket] = now
            return key, ticket

    def success(self, reservation):
        if reservation:
            key, ticket = reservation
            with self.lock:
                self.entries[key].pop(ticket, None)


def go_domain(value):
    """One bare DNS name for the HTTPS proxy. Empty means loopback only."""
    value = value.strip().lower()
    if not value:
        return ""
    parts = value.split(".")
    if (len(value)>253 or len(parts)<2 or parts[-1].isdigit() or
            not all(re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", part) for part in parts)):
        raise argparse.ArgumentTypeError("Expected the Keste Go DNS name without scheme, port or path")
    return value


class Handler(BaseHTTPRequestHandler):
    attempts = Attempts()
    changes = Changes()
    timeout = 60

    @property
    def is_go(self):
        return self.server.is_go

    def public_go(self):
        domain = getattr(self.server, "go_domain", "")
        return (self.server.is_go and bool(domain) and self.client_address[0]=="127.0.0.1"
                and self.headers.get("Host","").lower()==domain
                and self.headers.get("X-Forwarded-Proto")=="https")

    def allowed(self):
        local = {f"{name}:{self.server.server_port}" for name in ("localhost","127.0.0.1")}
        return len(self.headers.get_all("Host", []))==1 and (
            self.headers.get("Host") in local or self.public_go())

    def rate_address(self):
        if self.public_go():
            # The local reverse proxy replaces this header with the TCP peer address.
            return str(ipaddress.ip_address(self.headers.get("X-Real-IP","127.0.0.1")))
        return self.client_address[0]

    def respond(self,body,mime="application/json",status=200):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        images = "img-src 'self' data:; " if self.is_go else ""
        self.send_header("Content-Security-Policy",images+"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path=urlsplit(self.path).path
        if self.allowed() and not self.is_go and path in ("/campus/","/campus"):
            self.send_response(302)
            self.send_header("Location",f"http://127.0.0.1:{self.server.server_port+1}/")
            self.end_headers()
            return
        files=GO_FILES if self.is_go else FILES
        if not self.allowed() or path not in files:
            return self.send_error(404)
        file=ROOT/files[path]
        content=file.read_bytes()
        if path=="/admin/":
            content=content.replace(b"<head>", b'<head><base href="/">')
        self.respond(content,MIME[file.suffix])

    def do_POST(self):
        scheme="https://" if self.public_go() else "http://"
        if (not self.allowed() or self.headers.get_all("Origin",[])!=[scheme+self.headers["Host"].lower()]
                or self.headers.get_content_type()!="application/json" or not self.path.startswith("/api/")):
            return self.send_error(403)
        try:
            size=int(self.headers.get("Content-Length","0"))
            max_bytes = {}
            if self.is_go:
                max_bytes["/api/saveStyle"] = 850_000
            if not self.is_go:
                max_bytes.update({"/api/save": 10_000_000, "/api/create": 10_000_000})
                max_bytes["/api/generate"] = 3_000_000
            check(0 < size < max_bytes.get(self.path, 32_768))
            p=json.loads(self.rfile.read(size))
            check(isinstance(p,dict))
            action=self.path[5:]
            if action == "design":
                check(self.is_go, "denied")
            if action in ("assistant","aiStatus","design"):
                org=self.changes.identity(self.server.db,self.is_go,p)
                try:
                    if action=="design":
                        result=neural.design(org,p)
                    else:
                        result=neural.status() if action=="aiStatus" else neural.ask(org,p)
                except neural.CloudError as exc:
                    result={"problem":str(exc)}
                check(self.changes.identity(self.server.db,self.is_go,p)==org,"session")
                self.respond(json.dumps(result).encode())
                return
            if action == "generate":
                check(not self.is_go, "denied")
                result = generate_preview(self.server.db, p)
                self.respond(json.dumps(result).encode())
                return
            if action == "watch":
                result=self.changes.watch(self.server.db,self.is_go,p)
                self.respond(json.dumps(result).encode())
                return
            reservation=self.attempts.reserve(self.rate_address(), self.path)
            with closing(connect(self.server.db)) as conn, conn:
                readonly=action in ("list","inbox","me","stylePhoto","access","preview","sync","assess","freeOptions","coverCheck","forecast","balance","roomBoard")
                conn.execute("BEGIN" if readonly else "BEGIN IMMEDIATE")
                handle=portal.api if self.is_go else api
                result=handle(conn,action,p)
            self.changes.after_commit(action,p,result)
            if action in ("save","request","coverDay","pushTest","moveClass"):
                student_push.WAKE.set()
            self.attempts.success(reservation)
            self.respond(json.dumps(result).encode())
        except ConnectionError:
            # Navigating away or signing out can cancel an outstanding watch.
            return
        except sqlite3.IntegrityError:
            self.respond(b'{"error":"duplicate"}',status=409)
        except portal.RequestError as exc:
            reason = str(exc)
            status = {"limited": 429, "generating": 409, "generation": 503}.get(reason, 400)
            self.respond(json.dumps({"error": reason}).encode(), status=status)
        except (KeyError, ValueError, TypeError, AttributeError, IndexError, OverflowError,
                RecursionError, sqlite3.ProgrammingError):
            self.respond(b'{"error":"invalid"}', status=400)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--port",type=int,default=8765)
    parser.add_argument("--db",default=str(ROOT/"smartkeste.sqlite3"))
    parser.add_argument("--go-domain",type=go_domain,default=os.getenv("KESTE_GO_DOMAIN",""))
    args=parser.parse_args()
    with closing(sqlite3.connect(args.db)) as conn, conn:
        conn.executescript(SCHEMA+portal.SCHEMA)
        portal.migrate(conn)
    with (ThreadingHTTPServer(("127.0.0.1",args.port),Handler) as server,
          ThreadingHTTPServer(("127.0.0.1",args.port+1),Handler) as go):
        server.db=go.db=args.db
        server.is_go=False
        go.is_go=True
        go.go_domain=args.go_domain
        student_push.start(lambda: connect(args.db), args.go_domain)
        print(f"SmartKeste: http://127.0.0.1:{args.port}/   Keste Go: http://127.0.0.1:{args.port+1}/",flush=True)
        threading.Thread(target=go.serve_forever,daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            go.shutdown()

