"""Accounts and timetable views for the independent Keste Go site."""
import copy
import hashlib
import hmac
import json
import secrets
import time
import dispatch_rules
import smart
import appearance
import bookings
import student_push

SCHEMA = """
CREATE TABLE IF NOT EXISTS go_users(
    id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password BLOB NOT NULL,
    org TEXT NOT NULL, role TEXT NOT NULL, profile TEXT NOT NULL,
    teacher_id TEXT, binding TEXT, UNIQUE(org,teacher_id,binding));
CREATE TABLE IF NOT EXISTS go_sessions(
    digest TEXT PRIMARY KEY, uid TEXT NOT NULL, expires REAL NOT NULL);
CREATE TABLE IF NOT EXISTS go_memberships(
    uid TEXT PRIMARY KEY, status TEXT NOT NULL CHECK(status IN ('active','revoked')));
CREATE TABLE IF NOT EXISTS go_substitutes(uid TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS go_styles(
    uid TEXT PRIMARY KEY, revision INTEGER NOT NULL, settings TEXT NOT NULL, photo TEXT);
CREATE TABLE IF NOT EXISTS go_invites(
    id TEXT PRIMARY KEY, digest TEXT NOT NULL UNIQUE, org TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('student','teacher')),
    profile TEXT NOT NULL, expires REAL NOT NULL);
CREATE TABLE IF NOT EXISTS go_legacy_groups(
    org TEXT NOT NULL, name TEXT NOT NULL, group_id TEXT NOT NULL, PRIMARY KEY(org,name));
CREATE INDEX IF NOT EXISTS go_invites_org ON go_invites(org,expires);
CREATE INDEX IF NOT EXISTS go_sessions_uid ON go_sessions(uid);
CREATE TABLE IF NOT EXISTS go_notices(
    uid TEXT NOT NULL, id TEXT NOT NULL, created REAL NOT NULL,
    content TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(uid,id));
CREATE INDEX IF NOT EXISTS go_notice_time ON go_notices(uid,created);
"""

SESSION_SECONDS = 8 * 3600
SCHEMA += bookings.SCHEMA + student_push.SCHEMA
INVITE_SECONDS = 48 * 3600
CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"


def migrate(conn):
    """Perform the one-time transition from open enrolment to invitations."""
    if conn.execute("PRAGMA user_version").fetchone()[0] >= 1:
        return
    # Pre-upgrade browser tabs may be shared, including our demo preview tabs.
    conn.execute("DELETE FROM sessions")
    conn.execute("DELETE FROM go_sessions")
    rows = conn.execute("""SELECT id,role,username,org,teacher_id,binding FROM go_users
                            WHERE id NOT IN (SELECT uid FROM go_memberships)""")
    for uid, role, username, org, teacher, binding in rows:
        # Only this specific locally provisioned demo student was verified.
        verified = (role == "student" and org == "6beee7cc-8007-49e7-8ce1-3b590bedef79"
                    and username == "poly.student")
        if role == "teacher":
            _, staff = organization(conn, org)
            verified = bool(binding and staff.get(teacher) == binding)
        conn.execute("INSERT INTO go_memberships VALUES(?,?)",
                     (uid, "active" if verified else "revoked"))
        if not verified:
            conn.execute("UPDATE go_users SET binding=NULL WHERE id=?", (uid,))
    for raw, staff in conn.execute("SELECT record,staff FROM organizations"):
        sync_roster(conn, json.loads(raw), json.loads(staff))
    conn.execute("PRAGMA user_version=1")


class RequestError(ValueError):
    """A short, localizable error code safe to send to the client."""


def check(ok, key="invalid"):
    if not ok:
        raise RequestError(key)


def digest(text):
    check(isinstance(text, str) and len(text) <= 128, "session")
    return hashlib.sha256(text.encode()).hexdigest()


def user_password(value, salt):
    check(isinstance(value, str) and 8 <= len(value) <= 120, "weak")
    return hashlib.pbkdf2_hmac("sha256", value.encode(), salt.encode(), 600000)


def organization(conn, oid):
    row = conn.execute("SELECT record,staff FROM organizations WHERE id=?", (oid,)).fetchone()
    check(row, "school")
    return json.loads(row[0]), json.loads(row[1])


def groups(r):
    if r.get("roster") is not None:
        return r["roster"]["groups"]
    result = {}
    for x in r.get("publicData") or []:
        result[x["groups"]] = dict(name=x["groups"], faculty=x.get("faculty", ""),
                                    program=x.get("program", ""), id=x.get("groupId"))
    return list(result.values())


def roster(r):
    """Legacy publications do not have a separate roster or stable group IDs."""
    if r.get("roster") is not None:
        people = r["roster"]["teachers"]
    else:
        people = {l["teacherId"]: l["teachers"] for l in r.get("publicData") or []}
    student_groups = groups(r)
    by_name = {g["name"]: g for g in student_groups}
    by_id = {g["id"]: g for g in student_groups if g.get("id")}
    check(len(by_name) == len(student_groups))
    if r.get("roster") is not None:
        check(len(by_id) == len(student_groups) and isinstance(people, dict))
    return people, by_name, by_id


def resolve(directory, role, profile):
    people, by_name, by_id = directory
    if role == "teacher":
        tid = profile["id"]
        return {"id": tid, "name": people[tid]} if tid in people else None
    if profile.get("id"):
        return by_id.get(profile["id"])
    return by_name.get(profile["name"])


def disable(conn, uid):
    conn.execute("DELETE FROM go_push_devices WHERE uid=?", (uid,))
    conn.execute("UPDATE go_memberships SET status='revoked' WHERE uid=?", (uid,))
    conn.execute("DELETE FROM go_sessions WHERE uid=?", (uid,))
    conn.execute("DELETE FROM go_substitutes WHERE uid=?", (uid,))
    # Release the staff binding for a replacement account without deleting history.
    conn.execute("DELETE FROM room_bookings WHERE owner=? AND stamp>=?",(uid,bookings.now().date().isoformat()))
    conn.execute("UPDATE go_users SET binding=NULL WHERE id=?", (uid,))


def sync_roster(conn, r, staff):
    """Reconcile membership atomically with every save, not only on next login."""
    oid = r["id"]
    directory = roster(r)
    # Bind pre-ID publications once. Reusing a deleted group's display name must
    # not expose the old lessons to a new cohort before the next publication.
    legacy = {l["groups"] for l in r.get("publicData") or [] if not l.get("groupId")}
    if not legacy:
        conn.execute("DELETE FROM go_legacy_groups WHERE org=?", (oid,))
    if r.get("roster") is not None:
        for name in legacy:
            # Record even missing groups. A later creation using an old name
            # must not acquire an unclaimed legacy publication.
            gid = directory[1].get(name, {}).get("id", "")
            conn.execute("INSERT OR IGNORE INTO go_legacy_groups VALUES(?,?,?)", (oid, name, gid))
    rows = conn.execute("""SELECT id,role,profile,teacher_id,binding FROM go_users u
             JOIN go_memberships m ON u.id=m.uid WHERE u.org=? AND m.status='active'""", (oid,))
    for uid, role, raw, tid, binding in rows.fetchall():
        profile = json.loads(raw)
        current = resolve(directory, role, {"id": tid} if role == "teacher" else profile)
        if not current or (binding and staff.get(tid) != binding):
            disable(conn, uid)
        elif current != profile:
            conn.execute("UPDATE go_users SET profile=? WHERE id=?", (json.dumps(current), uid))
    pending = conn.execute("SELECT id,role,profile FROM go_invites WHERE org=?", (oid,))
    for iid, role, raw in pending.fetchall():
        profile = json.loads(raw)
        current = resolve(directory, role, profile)
        if not current:
            conn.execute("DELETE FROM go_invites WHERE id=?", (iid,))
        elif current != profile:
            conn.execute("UPDATE go_invites SET profile=? WHERE id=?", (json.dumps(current), iid))


def access(conn, oid):
    users = conn.execute("""SELECT id,username,role,profile,status,s.uid IS NOT NULL
        FROM go_users u JOIN go_memberships m ON u.id=m.uid
        LEFT JOIN go_substitutes s ON s.uid=u.id WHERE org=? ORDER BY u.rowid DESC""", (oid,))
    pending = conn.execute("""SELECT id,role,profile,expires FROM go_invites
        WHERE org=? AND expires>? ORDER BY rowid DESC""", (oid, time.time()))
    return {
        "accounts": [dict(id=uid, username=login, role=role, name=json.loads(raw)["name"],
                          status=status, available=bool(available))
                     for uid, login, role, raw, status, available in users],
        "invites": [dict(id=iid, role=role, name=json.loads(raw)["name"], expires=expires)
                    for iid, role, raw, expires in pending]
    }


def invite(conn, r, p):
    oid, role, target = r["id"], p["role"], p["target"]
    check(isinstance(target, str) and target and role in ("student", "teacher"))
    directory = roster(r)
    conn.execute("DELETE FROM go_invites WHERE org=? AND expires<=?", (oid, time.time()))
    if role == "student":
        profile = directory[1].get(target)
        check(profile, "group")
    else:
        profile = resolve(directory, role, {"id": target})
        check(profile, "teacher")
        occupied = conn.execute("""SELECT 1 FROM go_users u JOIN go_memberships m ON u.id=m.uid
            WHERE org=? AND teacher_id=? AND status='active'""", (oid, target))
        check(not occupied.fetchone(), "occupied")
        existing = conn.execute("SELECT profile FROM go_invites WHERE org=? AND role='teacher'", (oid,))
        check(not any(json.loads(raw)["id"] == target for raw, in existing), "occupied")
    iid, expires = secrets.token_hex(16), int(time.time()) + INVITE_SECONDS
    code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(20))
    conn.execute("INSERT INTO go_invites VALUES(?,?,?,?,?,?)",
                 (iid, digest(code), oid, role, json.dumps(profile), expires))
    return dict(id=iid, role=role, name=profile["name"], expires=expires,
                code="-".join(code[i:i+5] for i in range(0, len(code), 5)))


def revoke(conn, oid, p):
    item = p["id"]
    check(isinstance(item, str))
    if p["kind"] == "account":
        check(conn.execute("SELECT 1 FROM go_users WHERE id=? AND org=?", (item, oid)).fetchone(), "stale")
        disable(conn, item)
    else:
        check(p["kind"] == "invite")
        deleted = conn.execute("DELETE FROM go_invites WHERE org=? AND id=?", (oid, item))
        check(deleted.rowcount == 1, "stale")
    return {}


def invitation(conn, p):
    code = p.get("code")
    check(isinstance(code, str) and code.isascii() and len(code) <= 64, "code")
    code = "".join(code.split()).replace("-", "").upper()
    row = conn.execute("""SELECT id,org,role,profile FROM go_invites
                       WHERE digest=? AND expires>?""", (digest(code), time.time())).fetchone()
    check(row, "code")
    iid, oid, role, raw = row
    r, staff = organization(conn, oid)
    profile = resolve(roster(r), role, json.loads(raw))
    check(profile, "code")
    check(p.get("org", oid) == oid and p.get("role", role) == role, "code")
    if role == "student":
        check(p.get("group", profile["name"]) == profile["name"], "code")
    return iid, role, profile, r, staff


def session_user(conn, token):
    """Use the active membership for identity, including on long polls."""
    row = conn.execute("""SELECT u.id,username,org,role,profile,teacher_id,binding
        FROM go_sessions s JOIN go_users u ON u.id=s.uid
        JOIN go_memberships m ON m.uid=u.id
        WHERE digest=? AND expires>? AND status='active'""", (digest(token),time.time())).fetchone()
    check(row, "session")
    return row


def profile_for(conn, token):
    uid, username, oid, role, profile, teacher, binding = session_user(conn, token)
    r, staff = organization(conn,oid)
    if binding:
        check(staff.get(teacher) == binding, "revoked")
    current = resolve(roster(r), role, json.loads(profile))
    check(current, "revoked")
    return uid,username,role,current,teacher,r


def automatic(r):
    policy = r.get("dispatch")
    return (isinstance(policy, dict) and policy.get("enabled") is True
            and r.get("autoPublish") is True and r.get("publicData") is not None)


NOTICE_LIMIT = 50


def student_notices(conn, uid):
    rows = conn.execute("""SELECT id,created,seen,content FROM go_notices
                           WHERE uid=? ORDER BY created DESC LIMIT ?""", (uid, NOTICE_LIMIT))
    return [dict(json.loads(raw), id=key, created=stamp, seen=bool(seen))
            for key, stamp, seen, raw in rows]


def notify_students(conn, old, new):
    """Write a single private bulletin per affected student in the publication transaction."""
    previous, current = old.get("publicData"), new.get("publicData")
    if previous == current and old.get("dateMoves") == new.get("dateMoves") and (
            old.get("dateCovers") == new.get("dateCovers")):
        return
    oid = new["id"]
    aliases = dict(conn.execute("SELECT name,group_id FROM go_legacy_groups WHERE org=?", (oid,)))
    changes = {}

    def group(row):
        gid = row.get("groupId") or aliases.get(row["groups"])
        return ("id", gid) if gid else ("name", row["groups"])

    def snapshot(row, stamp=None):
        if row is None:
            return None
        return dict({k: row.get(k, "") for k in ("day","subjects","teachers","slots","rooms")},
                    date=stamp)

    def add(key, before, after):
        if before != after:
            changes.setdefault(key, []).append(dict(before=before, after=after))

    if current is None:
        kind = "hidden"
    elif previous is None:
        kind = "published"
    else:
        kind = "update"
        before = {(group(l), l["id"]): l for l in previous}
        for row in current:
            key = group(row)
            add(key, snapshot(before.pop((key, row["id"]), None)), snapshot(row))
        for (key, _), row in before.items():
            add(key, snapshot(row), None)
        # Students need the last published position, even on the second move.
        known = {m["id"]:m for m in smart.moves(old)}
        for move in smart.moves(new):
            prior = known.pop(move["id"], None)
            row = move["base"]
            old_place = (snapshot(smart.moved_row(prior),prior["target"]) if prior
                         else snapshot(row,move["source"]))
            add(group(row), old_place, snapshot(smart.moved_row(move),move["target"]))
        for move in known.values():
            row = move["base"]
            add(group(row), snapshot(smart.moved_row(move),move["target"]),
                snapshot(row,move["source"]))
        covers = smart.dates(old)
        for stamp, entries in smart.dates(new).items():
            for lid, cover in entries.items():
                if lid not in covers.get(stamp, {}):
                    row = cover["base"]
                    name = new["roster"]["teachers"][cover["teacherId"]]
                    add(group(row), snapshot(row, stamp), snapshot(dict(row, teachers=name), stamp))
        if not changes:
            return

    students = conn.execute("""SELECT u.id,u.profile FROM go_users u
        JOIN go_memberships m ON u.id=m.uid
        WHERE u.org=? AND u.role='student' AND m.status='active'""", (oid,)).fetchall()
    created = time.time()
    payloads = {}
    for uid, raw in students:
        profile = json.loads(raw)
        key = ("id", profile["id"]) if profile.get("id") else ("name", profile["name"])
        items = changes.get(key, [])
        if kind == "update" and not items:
            continue
        if key not in payloads:
            payloads[key] = json.dumps(dict(kind=kind, changes=items[:20], total=len(items)),
                                       ensure_ascii=False, separators=(",",":"))
        notice = secrets.token_hex(16)
        conn.execute("INSERT INTO go_notices(uid,id,created,content) VALUES(?,?,?,?)",
                     (uid, notice, created, payloads[key]))
        student_push.enqueue(conn, uid, notice)
        conn.execute("""DELETE FROM go_notices WHERE uid=? AND id NOT IN
            (SELECT id FROM go_notices WHERE uid=? ORDER BY created DESC LIMIT ?)""",
                     (uid, uid, NOTICE_LIMIT))


def schedule(conn, role, profile, teacher, r, username="", uid=None):
    rows = r.get("publicData") or []
    result = {"role":role,"username":username,"organization":r["name"],"org":r["id"],
              "city":r["city"],"published":r.get("publicData") is not None,"requests":[]}
    if role == "teacher":
        rows = [l for l in rows if l["teacherId"] == teacher]
        people = (r.get("roster") or {}).get("teachers", {})
        result["name"] = people.get(teacher, rows[0]["teachers"] if rows else profile["name"])
        result["catalog"] = r.get("catalog") or {}
        result["automatic"] = automatic(r)
        result["available"] = bool(conn.execute(
            "SELECT 1 FROM go_substitutes WHERE uid=?", (uid,)).fetchone())
        requests = conn.execute("SELECT content,status FROM requests WHERE org=? AND teacher=? ORDER BY rowid DESC",
                                (r["id"],teacher))
        legacy_owner = None
        for raw, status in requests:
            item = json.loads(raw)
            # A new account bound to the same staff entry must not inherit
            # the previous account's private request reasons.
            if "authorId" not in item and legacy_owner is None:
                legacy_owner = not conn.execute("""SELECT 1 FROM go_users
                        WHERE org=? AND teacher_id=? AND id<>?""", (r["id"], teacher, uid)).fetchone()
            if item.pop("authorId", uid if legacy_owner else None) == uid:
                result["requests"].append(dict(item, status=status))
    else:
        if profile.get("id"):
            aliases = dict(conn.execute("SELECT name,group_id FROM go_legacy_groups WHERE org=?",
                                        (r["id"],)))
            rows = [l for l in rows if (l.get("groupId") or aliases.get(l["groups"])) == profile["id"]]
        else:
            rows = [l for l in rows if not l.get("groupId") and l["groups"] == profile["name"]]
        result["group"] = profile
        result["name"] = profile["name"]
        result["notices"] = student_notices(conn, uid)
    result["dateRows"] = smart.personal_dates(r,role,teacher,rows)
    result["today"] = smart.today().isoformat()
    result["periods"] = [x["id"] for x in (r.get("catalog") or {}).get("slots",[])]
    result["lessons"] = sorted(rows,key=lambda l:(int(l["day"]),l["slots"]))
    result["style"] = appearance.read(conn,uid)
    return result


def same_lesson(current, before):
    if not current or not isinstance(before, dict):
        return False
    # Old publications predate stable group IDs. Preserve their valid requests
    # while still distinguishing two current groups with the same display name.
    if not current.get("groupId") or not before.get("groupId"):
        return {k:v for k,v in current.items() if k != "groupId"} == {
            k:v for k,v in before.items() if k != "groupId"}
    return current == before


def supersede_requests(conn, r):
    """Close only obsolete requests, in the same transaction as publication."""
    if r.get("publicData") is None:
        return
    pending = conn.execute("""SELECT id,content FROM requests
            WHERE org=? AND status='pending'""", (r["id"],)).fetchall()
    if not pending:
        return
    lessons = {row["id"]: row for row in r["publicData"]}
    catalog = r.get("catalog") or {}
    targets = {field: {row["id"] for row in catalog.get(field, [])}
               for field in ("rooms", "slots")}
    for key, raw in pending:
        item = json.loads(raw)
        def lookup(lid, stamp):
            return smart.lesson(r,lid,stamp) if stamp else lessons.get(lid)
        if (not same_lesson(lookup(item["lesson"],item.get("date")), item["before"])
                or (item.get("swapBefore") and
                    not same_lesson(lookup(item["swapBefore"]["id"],item.get("targetDate")),item["swapBefore"]))
                or any(item["changes"][f] not in ids for f, ids in targets.items())):
            conn.execute("UPDATE requests SET status='superseded' WHERE org=? AND id=?",
                         (r["id"], key))


def substitute_ids(conn, r, before):
    """Use current consent and actual teaching assignments at this school."""
    subject = before.get("subjects", "").strip().casefold()
    if not subject:
        return []
    qualified = {row["teacherId"] for row in r["publicData"]
                 if row.get("subjects", "").strip().casefold() == subject}
    qualified.discard(before["teacherId"])
    active = conn.execute("""SELECT u.teacher_id FROM go_substitutes s
            JOIN go_users u ON u.id=s.uid JOIN go_memberships m ON m.uid=u.id
            WHERE u.org=? AND u.role='teacher' AND m.status='active'""", (r["id"],))
    return sorted(qualified.intersection(roster(r)[0], (tid for tid, in active)))


def labels(catalog, changes):
    return {field: next(x["name"] for x in catalog[field] if x["id"] == changes[field])
            for field in ("slots", "rooms")}


def apply_dispatch(conn, r, before, applied, names, exchange=None):
    """Publish immediately, preserving the encrypted draft for the next admin sync."""
    teacher = applied.get("teacherId", before["teacherId"])
    current = dict(before, day=applied["day"], slotId=applied["slots"], roomId=applied["rooms"],
                   teacherId=teacher, teachers=roster(r)[0][teacher], **names)
    r["publicData"][r["publicData"].index(before)] = current
    if exchange:
        peer,back = exchange
        r["publicData"][r["publicData"].index(peer)] = dict(
            peer,day=back["day"],slotId=back["slots"],roomId=back["rooms"],**labels(r["catalog"],back))
        r.setdefault("dispatchEdits", {})[peer["id"]] = dict(back,teacherId=peer["teacherId"])
    check(smart.compatible(r),"dated")
    check(bookings.compatible(conn,r),"booked")
    r.setdefault("dispatchEdits", {})[before["id"]] = dict(applied, teacherId=teacher)
    r["revision"] = secrets.token_hex(16)
    conn.execute("UPDATE organizations SET record=? WHERE id=?", (json.dumps(r), r["id"]))
    supersede_requests(conn, r)


def exchange_choice(conn, r, before, peer, reserved):
    if not peer or not before:
        return None
    protected = {lid for batch in smart.dates(r).values() for lid in batch}
    protected.update(m["base"]["id"] for m in smart.moves(r))
    if peer["id"] in protected or before["id"] in protected:
        return None
    return dispatch_rules.exchange_options(r,before,peer,reserved)


def verify_exchange(conn, current, updated, item):
    """Manual approval must apply both edits to the exact pair originally requested."""
    old = {l["id"]:l for l in current.get("publicData") or []}
    new = {l["id"]:l for l in updated.get("publicData") or []}
    first, second = item["before"],item["swapBefore"]
    option = exchange_choice(conn,current,first,second,bookings.constraints(conn,current))
    check(option and item["changes"]["rooms"] in option["rooms"] and
          item["swapChanges"]["rooms"]==option["returnRoom"],"stale")
    for src,dest in ((first,item["changes"]),(second,item["swapChanges"])):
        check(same_lesson(old.get(src["id"]),src),"stale")
        expected=dict(src,day=dest["day"],slotId=dest["slots"],roomId=dest["rooms"],
                      **labels(current["catalog"],dest))
        check(same_lesson(new.get(src["id"]),expected),"stale")


def dated_options(conn,r,before,p):
    result=smart.occurrence_options(conn,r,before,p.get("sourceDate"),p.get("targetDate"),check)
    for period in result["periods"]:
        swap=period["swap"]
        if swap:
            peer=smart.lesson(r,swap["id"],p["targetDate"])
            swap["review"]=not automatic(r) or peer["teacherId"]!=before["teacherId"]
    return result


def dated_request(conn,uid,teacher,r,p,before,values,preview,*,admin=False):
    source,target=p.get("sourceDate"),p.get("targetDate")
    check(not p.get("substitute") and not p.get("flex"))
    result=dated_options(conn,r,before,p)
    check(p.get("dateRevision")==result["revision"],"stale")
    check(values["day"]==result["day"])
    period=next((o for o in result["periods"] if o["slot"]==values["slots"]),None)
    check(period and values["rooms"] in period["rooms"],"busy")
    swap=period["swap"]
    check((swap or {}).get("id")==p.get("swapId"),"stale")
    review=not admin and (not automatic(r) or bool(swap and swap["review"]))
    detail={}
    if swap:
        check(p.get("returnRoom")==swap["returnRoom"],"stale")
        peer=smart.lesson(r,swap["id"],target)
        back=dict(day=before["day"],slots=before["slotId"],rooms=swap["returnRoom"])
        detail=dict(swapBefore=peer,swapChanges=back,swapLabels=labels(r["catalog"],back))
    requested={(source,before["id"])}
    if swap:
        requested.add((target,swap["id"]))
    for raw, in conn.execute("SELECT content FROM requests WHERE org=? AND status='pending'",(r["id"],)):
        other=json.loads(raw)
        for d,lid in ((other.get("date"),other["lesson"]),(other.get("targetDate"),other.get("swapBefore",{}).get("id"))):
            check(not any(key==lid and (not d or stamp==d) for stamp,key in requested),"pending")
    status="pending" if review else "approved"
    code="once_review" if review else "once_ok"
    if preview:
        return dict(status=status,code=code,alternatives=[])
    reason=p.get("reason","")
    check(isinstance(reason,str) and len(reason)<=350)
    item=dict(id=secrets.token_hex(16),lesson=before["id"],teacher=teacher,before=before,
              changes=values,reason=reason.strip(),authorId=uid,auto=not review,substitute=False,
              date=source,targetDate=target,created=int(time.time()),code=code,
              changeLabels=labels(r["catalog"],values),**detail)
    if not review:
        smart.apply_occurrence(conn,r,item,check)
        r["revision"]=secrets.token_hex(16)
        conn.execute("UPDATE organizations SET record=? WHERE id=?",(json.dumps(r),r["id"]))
    if not admin:
        conn.execute("INSERT INTO requests VALUES(?,?,?,?,?)",(item["id"],r["id"],teacher,json.dumps(item),status))


def change_request(conn, uid, teacher, r, p, preview=False):
    before = smart.lesson(r,p["lesson"],p.get("sourceDate"))
    check(before and before["teacherId"]==teacher, "stale")
    auto = automatic(r)
    check(same_lesson(before, p["before"]) and (not auto or before == p["before"]), "stale")
    catalog = r["catalog"]
    values = p["changes"]
    check(isinstance(values, dict) and set(values)=={"day","slots","rooms"})
    check(values["day"] in list("0123456"))
    check(any(x["id"]==values["slots"] for x in catalog["slots"]))
    check(any(x["id"]==values["rooms"] for x in catalog["rooms"]))
    if "sourceDate" in p or "targetDate" in p:
        return dated_request(conn,uid,teacher,r,p,before,values,preview)
    substitute, flex = p.get("substitute", False), p.get("flex", False)
    check(type(substitute) is bool and type(flex) is bool)
    source = dict(day=before["day"], slots=before["slotId"], rooms=before["roomId"])
    if substitute:
        check(auto, "denied")
        check(values == source and not flex)
    else:
        check(values != source, "same")
    peer = None
    if p.get("swapId"):
        check(not substitute and not flex and p.get("swapRevision")==r["revision"],"stale")
        peer=next((l for l in r["publicData"] if l["id"]==p["swapId"]),None)
        option=exchange_choice(conn,r,before,peer,bookings.constraints(conn,r))
        check(option and (values["day"],values["slots"])==(peer["day"],peer["slotId"])
              and values["rooms"] in option["rooms"] and p.get("returnRoom")==option["returnRoom"],"stale")
        back=dict(source,rooms=option["returnRoom"])
        auto=auto and peer["teacherId"]==teacher
    if not auto and not peer:
        check(not any(l["id"]!=before["id"] and l["day"]==values["day"]
                  and l["slotId"]==values["slots"] and
                  (l["teacherId"]==teacher or l["groups"]==before["groups"] or l["roomId"]==values["rooms"])
                  for l in r["publicData"]), "busy")
    pending=conn.execute("SELECT content FROM requests WHERE org=? AND status='pending'", (r["id"],))
    requested={before["id"]}
    if peer:
        requested.add(peer["id"])
    for raw, in pending:
        previous=json.loads(raw)
        check(not requested.intersection((previous["lesson"],previous.get("swapBefore",{}).get("id"))),"pending")
    reason = p.get("reason", "")
    check(isinstance(reason, str))
    reason = reason.strip()
    check((reason or preview) and len(reason) <= 350)
    if peer:
        decision=dict(status="approved" if auto else "pending",code="swap" if auto else "swap_review",
                      alternatives=[],swapBefore=peer,swapChanges=back,swapLabels=labels(catalog,back))
        if auto:
            decision["applied"]=values
    elif auto:
        candidates = substitute_ids(conn, r, before) if substitute else None
        decision = dispatch_rules.evaluate(dict(r,_reserved=bookings.constraints(conn,r)), before, values, flex=flex, substitutes=candidates)
        if decision["status"]=="approved" and (smart.dates(r) or smart.moves(r)):
            applied=decision["applied"]
            who=applied.get("teacherId",teacher)
            row=dict(before,day=applied["day"],teacherId=who,teachers=roster(r)[0][who],
                     roomId=applied["rooms"],slotId=applied["slots"],**labels(catalog,applied))
            if not smart.compatible(dict(r,publicData=[row if l==before else l for l in r["publicData"]])):
                decision=dict(status="rejected",code="dated",alternatives=[])
        if substitute and decision["status"] == "approved":
            decision["substituteName"] = roster(r)[0][decision["applied"]["teacherId"]]
    else:
        decision = dict(status="pending", code="manual", alternatives=[])
    if preview:
        return decision
    status = decision.pop("status")
    item=dict(id=secrets.token_hex(16),lesson=before["id"],teacher=teacher,
              before=before,changes=values,reason=reason,authorId=uid,
              auto=auto,substitute=substitute,flex=flex,created=int(time.time()),
              changeLabels=labels(catalog, values), **decision)
    if status == "approved":
        item["appliedLabels"] = labels(catalog, item["applied"])
        apply_dispatch(conn, r, before, item["applied"], item["appliedLabels"],(peer,back) if peer else None)
    conn.execute("INSERT INTO requests VALUES(?,?,?,?,?)",
                 (item["id"],r["id"],teacher,json.dumps(item),status))


def register(conn, login, p):
    iid, role, profile, r, staff = invitation(conn, p)
    check(not conn.execute("SELECT 1 FROM go_users WHERE username=?", (login,)).fetchone(), "taken")
    uid = secrets.token_hex(16)
    hashed = user_password(p["password"], uid)
    teacher = profile["id"] if role == "teacher" else None
    # Claim the code and create the account in the same transaction. A concurrent
    # signup, an admin revocation or an expired invitation cannot be reused.
    claim = conn.execute("DELETE FROM go_invites WHERE id=? AND expires>?", (iid, time.time()))
    check(claim.rowcount == 1, "code")
    conn.execute("INSERT INTO go_users VALUES(?,?,?,?,?,?,?,?)",
                 (uid, login, hashed, r["id"], role, json.dumps(profile), teacher, staff.get(teacher)))
    conn.execute("INSERT INTO go_memberships VALUES(?, 'active')", (uid,))
    return uid


def api(conn, action, p):
    if action == "preview":
        _, role, profile, r, _ = invitation(conn, p)
        return dict(organization=r["name"], role=role, name=profile["name"])
    if action in ("signup","signin"):
        login=p["username"].strip().casefold()
        check(3<=len(login)<=64 and all(c.isalnum() or c in "._-@" for c in login),"username")
        if action=="signup":
            uid = register(conn, login, p)
        else:
            row=conn.execute("""SELECT u.id,password,status FROM go_users u
                    JOIN go_memberships m ON m.uid=u.id WHERE username=?""",(login,)).fetchone()
            hashed=user_password(p["password"],row[0] if row else "missing")
            check(row and hmac.compare_digest(row[1],hashed),"signin")
            check(row[2] == "active", "revoked")
            uid=row[0]
        token=secrets.token_urlsafe(32)
        conn.execute("DELETE FROM go_sessions WHERE expires<=?",(time.time(),))
        conn.execute("INSERT INTO go_sessions VALUES(?,?,?)",(digest(token),uid,time.time()+SESSION_SECONDS))
        _,user,role,profile,teacher,r=profile_for(conn,token)
        return {"token":token,"view":schedule(conn,role,profile,teacher,r,user,uid)}
    token=p.get("token","")
    if action=="logout":
        device = student_push.device_id(p.get("device"))
        if device:
            conn.execute("""DELETE FROM go_push_devices WHERE device=? AND uid IN
                            (SELECT uid FROM go_sessions WHERE digest=?)""", (device,digest(token)))
        conn.execute("DELETE FROM go_sessions WHERE digest=?",(digest(token),))
        return {}
    if action in student_push.ACTIONS:
        uid,_,role,_,_,_=profile_for(conn,token)
        check(role=="student","denied")
        return student_push.api(conn, uid, action, p, check)
    check(action in bookings.ACTIONS or action in ("request", "assess", "freeOptions", "availability", "me", "coverCheck", "coverDay", "saveStyle", "stylePhoto", "readNotices"), "denied")
    uid,login,role,profile,teacher,r=profile_for(conn,token)
    check(p.get("org", r["id"]) == r["id"], "session")
    if action == "readNotices":
        check(role == "student", "denied")
        ids = p.get("ids")
        check(isinstance(ids, list) and 0 < len(ids) <= NOTICE_LIMIT and
              all(isinstance(i, str) and len(i) == 32 for i in ids))
        for key in set(ids):
            conn.execute("UPDATE go_notices SET seen=1 WHERE uid=? AND id=?", (uid, key))
        return {"org":r["id"]}
    if action in bookings.ACTIONS:
        return bookings.api(conn,r,action,p,check,role,uid,teacher)
    if action == "saveStyle":
        return dict(org=r["id"], style=appearance.save(conn,uid,p,check))
    if action == "stylePhoto":
        row=conn.execute("SELECT photo FROM go_styles WHERE uid=? AND revision=?", (uid,p.get("revision"))).fetchone()
        check(row, "stale")
        return {"photo":row[0]}
    if action != "me":
        check(role=="teacher","denied")
        if action == "freeOptions":
            check(p.get("day") in list("0123456"))
            before = smart.lesson(r,p.get("lesson"),p.get("sourceDate"))
            check(before and before["teacherId"]==teacher and before == p.get("before"), "stale")
            if "sourceDate" in p or "targetDate" in p:
                return dated_options(conn,r,before,p)
            covers = smart.dates(r) or smart.moves(r)
            def date_check(day, sid, rid):
                # A confirmed cover pins the original class, including its room.
                # For all other classes, teacher availability depends on time only.
                if not covers:
                    return True
                moved = dict(before, day=day, slotId=sid, roomId=rid)
                return smart.compatible(dict(r, publicData=[
                    moved if l is before else l for l in r["publicData"]]))
            reserved=bookings.constraints(conn,r)
            result=dispatch_rules.free_options(dict(r,_reserved=reserved),before,p["day"],date_check)
            if before["day"]==p["day"] and before.get("groupId"):
                group={l["slotId"]:l for l in r["publicData"] if l.get("groupId")==before["groupId"]
                       and l["day"]==p["day"]}
                for period in result["periods"]:
                    peer=group.get(period["slot"])
                    if not peer or peer==before:
                        continue
                    option=exchange_choice(conn,r,before,peer,reserved)
                    if option:
                        period.update(rooms=option["rooms"],code=None,swap=dict(
                            id=peer["id"],subject=peer["subjects"],revision=r["revision"],
                            review=not automatic(r) or peer["teacherId"]!=teacher,
                            returnRoom=option["returnRoom"]))
            return result
        if action in ("coverCheck","coverDay"):
            check(automatic(r),"denied")
            if action == "coverDay":
                prior = copy.deepcopy(r)
            reply=smart.cover(conn,r,uid,teacher,p,action=="coverDay",check)
            if action == "coverDay":
                notify_students(conn, prior, r)
            return dict(reply,org=r["id"])
        if action == "availability":
            check(type(p.get("available")) is bool)
            if p["available"]:
                conn.execute("INSERT OR IGNORE INTO go_substitutes VALUES(?)", (uid,))
            else:
                conn.execute("DELETE FROM go_substitutes WHERE uid=?", (uid,))
        elif action == "assess":
            return change_request(conn, uid, teacher, r, p, preview=True)
        else:
            prior = copy.deepcopy(r)
            change_request(conn, uid, teacher, r, p)
            notify_students(conn, prior, r)
    return schedule(conn,role,profile,teacher,r,login,uid)

