"""Date-specific room use. The caller owns authentication and the write transaction."""
from datetime import date, datetime, timedelta, timezone
import re
import secrets

SCHEMA = """
CREATE TABLE IF NOT EXISTS room_bookings(
    id TEXT PRIMARY KEY, org TEXT NOT NULL, stamp TEXT NOT NULL,
    slot TEXT NOT NULL, room TEXT NOT NULL, owner TEXT NOT NULL,
    teacher TEXT, kind TEXT NOT NULL, period TEXT NOT NULL,
    UNIQUE(org, stamp, slot, room), UNIQUE(org,stamp,slot,teacher));
CREATE INDEX IF NOT EXISTS booking_day ON room_bookings(org,stamp);
"""
ACTIONS = ("roomBoard","reserveRoom","cancelRoom")
# Seed institution and hosted service share Kazakhstan civil time.
def now():
    return datetime.now(timezone(timedelta(hours=5)))


def started(stamp, label, clock):
    match = re.match(r"^(\d{1,2}):([0-5]\d)", label)
    return stamp < clock.date().isoformat() or (stamp == clock.date().isoformat() and
        (not match or (int(match[1]),int(match[2])) <= (clock.hour,clock.minute)))


def active(conn, org):
    clock = now()
    return [(stamp,slot,room,teacher,period) for stamp,slot,room,teacher,period in conn.execute(
        "SELECT stamp,slot,room,teacher,period FROM room_bookings WHERE org=? AND stamp>=?",
        (org,clock.date().isoformat()))]


def constraints(conn, r):
    """Project dated bookings onto the recurring week when planning a permanent edit."""
    return {(str(date.fromisoformat(stamp).weekday()),slot,room,teacher)
            for stamp,slot,room,teacher,_ in active(conn,r["id"])}


def compatible(conn, r):
    import smart
    reservations = active(conn, r["id"])
    if not reservations:
        return True
    if r.get("publicData") is None:
        return False
    slots = {s["id"]:s["name"] for s in r["catalog"]["slots"]}
    rooms = {s["id"] for s in r["catalog"]["rooms"]}
    by_date = {}
    for stamp,slot,room,teacher,period in reservations:
        if slots.get(slot)!=period or room not in rooms:
            return False
        if stamp not in by_date:
            by_date[stamp] = smart.daily(r,stamp)
        if any(l["slotId"]==slot and (l["roomId"]==room or teacher==l["teacherId"])
               for l in by_date[stamp]):
            return False
    return True


def api(conn,r,action,p,check,role,owner,teacher=None):
    import smart
    org,admin = r["id"],role=="admin"
    clock=now()
    today=clock.date()
    latest=today+timedelta(days=90)
    stamp=p.get("date") or today.isoformat()
    check(isinstance(stamp,str) and len(stamp)==10 and today.isoformat()<=stamp<=latest.isoformat())
    check(date.fromisoformat(stamp).isoformat()==stamp)
    if action=="cancelRoom":
        check(role in ("teacher","admin"),"denied")
        check(isinstance(p.get("id"),str))
        row=conn.execute("SELECT owner,period FROM room_bookings WHERE id=? AND org=? AND stamp=?",
                         (p["id"],org,stamp)).fetchone()
        check(row and (admin or row[0]==owner),"denied")
        check(not started(stamp,row[1],clock),"elapsed")
        conn.execute("DELETE FROM room_bookings WHERE id=? AND org=?",(p["id"],org))
    catalog=r.get("catalog") or {}
    slots,rooms=catalog.get("slots",[]),catalog.get("rooms",[])
    check(r.get("publicData") is not None and slots and rooms,"unpublished")
    lessons=smart.daily(r,stamp)
    busy={(l["slotId"],l["roomId"]) for l in lessons}
    own={l["slotId"] for l in lessons if teacher and teacher==l["teacherId"]}
    if action=="reserveRoom":
        kind=p.get("kind","booking")
        check((role=="teacher" and teacher and kind=="booking") or
              (admin and kind in ("booking","maintenance","event")),"denied")
        slot,room=p.get("slot"),p.get("room")
        period=next((s["name"] for s in slots if s["id"]==slot),None)
        check(period and any(x["id"]==room for x in rooms))
        check(not started(stamp,period,clock),"elapsed")
        check(slot not in own and (slot,room) not in busy,"busy")
        check(not conn.execute("""SELECT 1 FROM room_bookings WHERE org=? AND stamp=? AND slot=?
            AND (room=? OR teacher=?)""",(org,stamp,slot,room,teacher)).fetchone(),"busy")
        conn.execute("INSERT INTO room_bookings VALUES(?,?,?,?,?,?,?,?,?)",
                     (secrets.token_hex(16),org,stamp,slot,room,owner,teacher,kind,period))
    entries=[dict(slot=s,room=k,kind="class") for s,k in busy]
    accounts = {}
    if admin:
        accounts=dict(conn.execute("SELECT id,username FROM go_users WHERE org=?",(org,)))
    for bid,s,k,uid,tid,kind in conn.execute(
            "SELECT id,slot,room,owner,teacher,kind FROM room_bookings WHERE org=? AND stamp=?",(org,stamp)):
        row=dict(slot=s,room=k,kind=kind)
        if admin or uid==owner:
            row.update(id=bid,mine=uid==owner)
        if admin and tid:
            row["by"]=r["roster"]["teachers"].get(tid) or accounts.get(uid,"")
        if teacher and tid==teacher:
            own.add(s)
        entries.append(row)
    data=(r.get("dispatch") or {}).get("rooms",{})
    return dict(org=org,date=stamp,min=today.isoformat(),max=latest.isoformat(),entries=entries,
                rooms=[dict(id=x["id"],name=x["name"],capacity=data.get(x["id"],{}).get("capacity"))
                       for x in rooms],
                slots=[dict(id=x["id"],name=x["name"],past=started(stamp,x["name"],clock),
                            busy=x["id"] in own) for x in slots])

