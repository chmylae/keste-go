"""Standalone, no-account Web Push delivery check. No timetable or user database."""
import base64
import json
import os
import re
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

import requests
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from pywebpush import webpush, WebPushException

ROOT = Path(__file__).resolve().parent
HOST = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
PORT = int(os.getenv("PORT","8997"))
ORIGIN = "https://"+HOST if HOST else f"http://127.0.0.1:{PORT}"
FILES = {"/":("index.html","text/html; charset=utf-8"),"/check.js":("check.js","text/javascript"),
         "/worker.js":("worker.js","text/javascript"),"/go.webmanifest":("go.webmanifest","application/manifest+json"),
         "/assets/go-192.png":("assets/go-192.png","image/png"),"/assets/go-512.png":("assets/go-512.png","image/png")}
PROVIDER = re.compile(r"fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?notify\.windows\.com")
key = ec.generate_private_key(ec.SECP256R1())
public = base64.urlsafe_b64encode(key.public_key().public_bytes(
    serialization.Encoding.X962,serialization.PublicFormat.UncompressedPoint)).decode().rstrip("=")
private = base64.urlsafe_b64encode(key.private_bytes(serialization.Encoding.DER,
    serialization.PrivateFormat.PKCS8,serialization.NoEncryption())).decode().rstrip("=")
lock = threading.Lock()
jobs = {}


class Direct:
    @staticmethod
    def post(url, **options):
        return requests.post(url,allow_redirects=False,**options)


def deliver(job, sub, lang):
    state="failed"
    try:
        response=webpush(subscription_info=sub,data=json.dumps({"lang":lang,"test":True}),
                         vapid_private_key=private,requests_session=Direct(),ttl=120,timeout=10,
                         headers={"Urgency":"high"},vapid_claims={"sub":ORIGIN if HOST else "mailto:postmaster@localhost"})
        if 200<=response.status_code<300:
            state="accepted"
    except WebPushException as e:
        if getattr(e.response,"status_code",0) in (404,410):
            state="expired"
    except Exception:
        pass
    with lock:
        if job in jobs:
            jobs[job][1]=state


def enqueue(body):
    sub=body["subscription"]
    url=sub["endpoint"]
    lang=body["lang"]
    if type(lang) is not int or lang not in range(3) or body["public"]!=public:
        raise ValueError()
    if len(url)>3072 or not re.fullmatch(r"https://[!-~]+",url) or "\\" in url:
        raise ValueError()
    target=urlsplit(url)
    if not PROVIDER.fullmatch(target.netloc) or not target.path.startswith("/") or len(target.path)<2 or target.fragment:
        raise ValueError()
    keys={}
    for k,size in (("auth",16),("p256dh",65)):
        v=sub["keys"][k]
        if not re.fullmatch(r"[A-Za-z0-9_-]{20,90}",v):
            raise ValueError()
        decoded=base64.urlsafe_b64decode(v+"==")
        if len(decoded)!=size:
            raise ValueError()
        if k=="p256dh":
            ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(),decoded)
        keys[k]=v
    now=time.monotonic()
    import hashlib
    tag=hashlib.sha256(url.encode()).digest()
    with lock:
        for ident in list(jobs):
            if jobs[ident][0]<now-600:
                del jobs[ident]
        if len(jobs)>=120 or sum(t>now-30 for t,_,_ in jobs.values())>=12 or any(
                t>now-30 and k==tag for t,_,k in jobs.values()):
            return None
        job=secrets.token_urlsafe(24)
        jobs[job]=[now,"waiting",tag]
    timer=threading.Timer(10,deliver,args=(job,dict(endpoint=url,keys=keys),lang))
    timer.daemon=True
    timer.start()
    return job


class Handler(BaseHTTPRequestHandler):
    timeout=12

    def log_message(self,*args):
        pass

    def send(self,data,status=200,mime="application/json"):
        if isinstance(data,dict):
            data=json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(data)))
        self.send_header("Cache-Control","no-store")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path=self.path.split("?")[0]
        if path=="/public":
            return self.send({"public":public})
        if path not in FILES:
            return self.send({},404)
        name,mime=FILES[path]
        self.send((ROOT/name).read_bytes(),mime=mime)

    def do_POST(self):
        if self.headers.get("Origin")!=ORIGIN or self.headers.get_content_type()!="application/json":
            return self.send({},403)
        try:
            size=int(self.headers["Content-Length"])
            if not 0<size<=5000:
                raise ValueError()
            body=json.loads(self.rfile.read(size))
            if self.path=="/test":
                job=enqueue(body)
                return self.send({"job":job},202 if job else 429)
            if self.path=="/status":
                with lock:
                    status=jobs.get(body["job"],[0,"unknown"])[1]
                return self.send({"status":status})
        except (TypeError,ValueError,KeyError,RecursionError):
            pass
        self.send({},400)


if __name__=="__main__":
    ThreadingHTTPServer(("0.0.0.0" if HOST else "127.0.0.1",PORT),Handler).serve_forever()
