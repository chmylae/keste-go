"""Keste Go appearance values. No user CSS, URLs or executable markup."""
import base64
import binascii
import json
import re

OPTIONS = {
    "mode": ["light", "dark", "auto"],
    "background": ["plain", "midnight", "aurora", "glass", "nature", "space", "photo"],
    "font": ["system", "humanist", "serif", "mono"],
    "motion": ["smooth", "reduced", "off"],
    "layout": ["default", "table", "list", "cards", "calendar"],
}
RANGES = {"radius": [0, 28], "opacity": [65, 100], "size": [90, 120]}
WIDGETS = ["next", "stats", "today"]
COLOR = re.compile(r"#[a-fA-F0-9]{6}")


def valid(values, *, ai=False):
    if not isinstance(values, dict):
        return False
    for k, v in values.items():
        if k in OPTIONS:
            if v not in OPTIONS[k] or (ai and v == "photo"):
                return False
        elif k in RANGES:
            low, high = RANGES[k]
            if type(v) is not int or not low <= v <= high:
                return False
        elif k == "accent":
            if not isinstance(v, str) or not COLOR.fullmatch(v):
                return False
        elif k == "blur":
            if type(v) is not bool:
                return False
        elif k == "widgets":
            if not isinstance(v, list) or any(x not in WIDGETS for x in v) or len(set(v)) != len(v):
                return False
        elif k == "subjects" and not ai:
            if not isinstance(v, dict) or len(v) > 150:
                return False
            if any(not 0 < len(s) <= 256 or not isinstance(c, str) or not COLOR.fullmatch(c)
                   for s, c in v.items()):
                return False
        else:
            return False
    return True


def read(conn, uid):
    row = conn.execute("SELECT revision, settings FROM go_styles WHERE uid=?", (uid,)).fetchone()
    return {"revision": row[0], "settings": json.loads(row[1])} if row else {"revision": 0, "settings": {}}


def save(conn, uid, payload, check):
    current = read(conn, uid)
    revision = payload.get("revision")
    check(type(revision) is int and revision == current["revision"], "stale")
    settings = payload.get("settings")
    check(valid(settings))
    photo = payload.get("photo")
    if settings.get("background") == "photo":
        if photo is None:
            row = conn.execute("SELECT photo FROM go_styles WHERE uid=?", (uid,)).fetchone()
            check(row and row[0])
            photo = row[0]
        else:
            check(isinstance(photo, str) and len(photo) <= 720000)
            try:
                jpeg = base64.b64decode(photo, validate=True)
            except (binascii.Error, ValueError):
                check(False)
            check(jpeg.startswith(b"\xff\xd8\xff") and jpeg.endswith(b"\xff\xd9"))
    else:
        check(photo is None)
    conn.execute("""INSERT INTO go_styles VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE
                    SET revision=excluded.revision,settings=excluded.settings,photo=excluded.photo""",
                 (uid, revision+1, json.dumps(settings), photo))
    return read(conn, uid)

