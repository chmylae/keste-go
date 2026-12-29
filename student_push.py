"""Web Push subscriptions and a durable, coalescing outbox for student devices."""
import base64
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sys
import threading
import time
from urllib.parse import urlsplit

vendor = Path(__file__).resolve().parent / ".push-deps"
if vendor.is_dir():
    sys.path.insert(0, str(vendor))
try:
    import requests
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives import serialization
    from pywebpush import webpush, WebPushException
except ImportError:
    webpush = None

SCHEMA = """
CREATE TABLE IF NOT EXISTS go_push_keys(
    id INTEGER PRIMARY KEY, public TEXT NOT NULL, secret TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS go_push_devices(
    device TEXT PRIMARY KEY, uid TEXT NOT NULL, endpoint TEXT UNIQUE NOT NULL,
    subscription TEXT NOT NULL, lang INTEGER NOT NULL, pending TEXT, due REAL,
    attempts INTEGER NOT NULL DEFAULT 0, tested REAL NOT NULL DEFAULT 0, state TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS go_push_uid ON go_push_devices(uid);
CREATE INDEX IF NOT EXISTS go_push_due ON go_push_devices(due);
"""
ACTIONS = ("pushStatus","pushSubscribe","pushRemove","pushTest")
WAKE = threading.Event()
PROVIDERS = re.compile(r"fcm\.googleapis\.com|web\.push\.apple\.com|"
                       r"updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?notify\.windows\.com")


def encode(raw):
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def keys(conn):
    saved = conn.execute("SELECT public,secret FROM go_push_keys WHERE id=1").fetchone()
    if saved:
        return saved
    key = ec.generate_private_key(ec.SECP256R1())
    public = encode(key.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint))
    secret = encode(key.private_bytes(serialization.Encoding.DER, serialization.PrivateFormat.PKCS8,
                                      serialization.NoEncryption()))
    conn.execute("INSERT INTO go_push_keys VALUES(1,?,?)", (public, secret))
    return public, secret


def subscription(data, check):
    check(isinstance(data, dict) and isinstance(data.get("keys"), dict))
    url = data.get("endpoint")
    check(isinstance(url, str) and len(url) <= 3072 and re.fullmatch(r"https://[!-~]+", url))
    try:
        addr = urlsplit(url)
    except ValueError:
        check(False)
    check(PROVIDERS.fullmatch(addr.netloc) and addr.path.startswith("/") and
          len(addr.path)>1 and not addr.fragment and "\\" not in url, "pushProvider")
    params = {}
    for name, size in (("auth",16), ("p256dh",65)):
        value = data["keys"].get(name)
        check(isinstance(value,str) and re.fullmatch(r"[\w-]{20,90}", value, re.ASCII))
        try:
            raw = base64.urlsafe_b64decode(value+"==")
            check(len(raw)==size and encode(raw)==value)
            if name=="p256dh":
                ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), raw)
        except ValueError:
            check(False)
        params[name] = value
    return dict(endpoint=url, keys=params)


def device_id(value):
    if isinstance(value, str) and re.fullmatch("[0-9a-f]{64}",value):
        return hashlib.sha256(value.encode()).hexdigest()


def api(conn, uid, action, p, check):
    device = device_id(p.get("device"))
    check(device)
    if action=="pushRemove":
        conn.execute("DELETE FROM go_push_devices WHERE uid=? AND device=?", (uid,device))
        return {}
    check(webpush is not None, "pushOffline")
    public, _ = keys(conn)
    if action=="pushSubscribe":
        data = subscription(p.get("subscription"), check)
        lang = p.get("lang")
        check(type(lang) is int and 0<=lang<=2 and p.get("public")==public)
        # One browser profile has one subscription for this origin.
        conn.execute("DELETE FROM go_push_devices WHERE device=? OR endpoint=?", (device,data["endpoint"]))
        check(conn.execute("SELECT COUNT(*) FROM go_push_devices WHERE uid=?",(uid,)).fetchone()[0]<10,
              "pushLimit")
        conn.execute("""INSERT INTO go_push_devices(device,uid,endpoint,subscription,lang,state)
                        VALUES(?,?,?,?,?,'ready')""",(device,uid,data["endpoint"],json.dumps(data),lang))
    elif action=="pushTest":
        now = time.time()
        updated = conn.execute("""UPDATE go_push_devices SET pending=?,due=?,tested=?,attempts=0,state='queued'
            WHERE uid=? AND device=? AND pending IS NULL AND tested<?""",
            ("test-"+secrets.token_hex(12),now+10,now,uid,device,now-60))
        check(updated.rowcount, "pushBusy")
    row = conn.execute("SELECT state FROM go_push_devices WHERE uid=? AND device=?", (uid,device)).fetchone()
    return {"public":public,"state":row[0] if row else "off"}


def enqueue(conn, uid, notice):
    # Multiple rapid edits need one wake-up. The complete history stays in go_notices.
    conn.execute("""UPDATE go_push_devices SET pending=?,due=?,attempts=0,state='queued'
                    WHERE uid=?""", (notice,time.time(),uid))


def deliver(data, lang, test, secret, contact):
    class Direct:
        @staticmethod
        def post(endpoint, **kwargs):
            return requests.post(endpoint, allow_redirects=False, **kwargs)

    try:
        response = webpush(subscription_info=data, data=json.dumps(dict(lang=lang,test=test)),
                           vapid_private_key=secret, vapid_claims={"sub":contact},
                           requests_session=Direct(), timeout=8, ttl=120 if test else 86400,
                           headers={"Urgency":"high","Topic":"keste-test" if test else "keste-schedule"})
        return response.status_code
    except WebPushException as error:
        return getattr(error.response, "status_code", 0)
    except Exception:
        # Requests exceptions can contain an endpoint capability. Do not log them.
        return 0


def dispatch(connect, contact):
    with closing(connect()) as conn, conn:
        row = conn.execute("""SELECT d.device,d.subscription,d.lang,d.pending,d.attempts,k.secret
            FROM go_push_devices d JOIN go_memberships m ON d.uid=m.uid
            JOIN go_push_keys k ON k.id=1 WHERE m.status='active' AND d.due<=?
            ORDER BY d.due LIMIT 1""", (time.time(),)).fetchone()
        if not row:
            due = conn.execute("SELECT MIN(due) FROM go_push_devices").fetchone()[0]
            return None if due is None else max(0.2,due-time.time())
    device, raw, lang, pending, attempts, secret = row
    code = deliver(json.loads(raw), lang, pending.startswith("test-"), secret, contact)
    with closing(connect()) as conn, conn:
        # A newer edit or a re-subscription may have arrived during the HTTP request.
        if code in (404,410):
            conn.execute("DELETE FROM go_push_devices WHERE device=? AND pending=?", (device,pending))
        elif (code in (0,408,429) or code>=500) and attempts<4:
            due = time.time() + (15,60,300,1800)[attempts]
            conn.execute("""UPDATE go_push_devices SET attempts=attempts+1,due=?,state='retry'
                            WHERE device=? AND pending=?""", (due,device,pending))
        else:
            state = "sent" if 200<=code<300 else "failed"
            conn.execute("""UPDATE go_push_devices SET pending=NULL,due=NULL,state=?
                            WHERE device=? AND pending=?""", (state,device,pending))
    return 0


def start(connect, domain):
    if webpush is None:
        print("Web Push unavailable. Install requirements.txt", file=sys.stderr)
        return
    contact = os.getenv("KESTE_PUSH_CONTACT") or ("https://"+domain if domain else "mailto:postmaster@localhost")

    def loop():
        while True:
            WAKE.clear()
            try:
                delay = dispatch(connect,contact)
            except Exception:
                print("Web Push outbox unavailable, retrying",file=sys.stderr)
                delay = 30
            if delay != 0:
                WAKE.wait(delay)

    threading.Thread(target=loop,name="student-push",daemon=True).start()
