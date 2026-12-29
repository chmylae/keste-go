"""Date-specific teaching assignments, coverage risk and weekly load balancing."""
from collections import Counter, defaultdict
from datetime import date, timedelta
import json
import secrets
import time
import bookings


def today():
    return bookings.now().date()


def dates(r):
    return {d: changes for d, changes in (r.get("dateCovers") or {}).items()
            if d >= today().isoformat() and changes}


def moves(r):
    """Keep both ends together, even when the earlier date has passed."""
    cutoff = today().isoformat()
    return [m for m in r.get("dateMoves", []) if max(m["source"], m["target"]) >= cutoff]


def moved_row(m):
    return dict(m["base"], **m["destination"], id=m["id"], moveDate=m["target"],
                movedFrom=m["source"], originalId=m["base"]["id"])


def lesson(r, lid, stamp=None):
    if stamp:
        for m in moves(r):
            if m["id"] == lid and m["target"] == stamp:
                return moved_row(m)
    return next((row for row in r.get("publicData") or [] if row["id"] == lid), None)


def daily(r, stamp, overlays=None):
    day = str(date.fromisoformat(stamp).weekday())
    changes = dates(r).get(stamp, {}) if overlays is None else overlays
    teachers = r["roster"]["teachers"]
    active = moves(r)
    removed = {m["base"]["id"] for m in active if m["source"] == stamp}
    rows = [dict(l, teacherId=changes[l["id"]]["teacherId"],
                 teachers=teachers[changes[l["id"]]["teacherId"]], coverDate=stamp)
            if l["id"] in changes else l
            for l in r.get("publicData") or [] if l["day"] == day and l["id"] not in removed]
    for m in active:
        if m["target"] == stamp:
            rows.append(moved_row(m))
    return rows


def personal_dates(r, role, teacher, own):
    if not r.get("publicData"):
        return {}
    ids = {l["id"] for l in own}
    affected = {stamp for stamp, items in dates(r).items()
                if any(k in ids or role == "teacher" and v["teacherId"] == teacher
                       for k, v in items.items())}
    for m in moves(r):
        if m["base"]["id"] in ids:
            affected.update((m["source"], m["target"]))
    return {stamp: sorted([l for l in daily(r, stamp) if (l["teacherId"] == teacher
                          if role == "teacher" else l.get("originalId",l["id"]) in ids)],
                          key=lambda l:l["slots"]) for stamp in sorted(affected)}


def gap(times):
    return max(times) - min(times) + 1 - len(times) if times else 0


def group_key(row):
    return row.get("groupId") or row["groups"]


def day_error(r, old, new):
    """Validate actual occurrences, including the day a class leaves."""
    slots = {s["id"]:i for i,s in enumerate(r["catalog"]["slots"])}
    limit = r["dispatch"]["limit"]
    used = set()
    for row in new:
        key = row["slotId"], row["roomId"]
        if key in used:
            return "room_busy"
        used.add(key)
    for kind, key in (("teacher", lambda l:l["teacherId"]), ("group",group_key)):
        prev, after = defaultdict(set), defaultdict(set)
        for row in old:
            prev[key(row)].add(slots[row["slotId"]])
        for row in new:
            sid = slots[row["slotId"]]
            times = after[key(row)]
            if sid in times:
                return kind+"_busy"
            times.add(sid)
        for k, times in after.items():
            if len(times) > max(limit,len(prev[k])):
                return "limit"
            if gap(times) > gap(prev[k]):
                return kind+"_gap"


def day_valid(r, stamp, overlays):
    names = r["roster"]["teachers"]
    base = {l["id"]: l for l in r["publicData"] if l["day"] == str(date.fromisoformat(stamp).weekday())}
    for key, v in overlays.items():
        if v["teacherId"] not in names or base.get(key) != v["base"]:
            return False
    return not day_error(r, base.values(), daily(r,stamp,overlays))


def compatible(r):
    try:
        batch = moves(r)
        if r.get("publicData") is None:
            return not batch
        days = set(dates(r))
        if batch:
            source = {l["id"]:l for l in r["publicData"]}
            catalog = {k:{x["id"]:x["name"] for x in r["catalog"][k]} for k in ("slots","rooms")}
            for m in batch:
                lid = m["base"]["id"]
                if source.get(lid) != m["base"] or lid in dates(r).get(m["source"],{}):
                    return False
                target = m["destination"]
                if (catalog["slots"].get(target["slotId"]) != target["slots"] or
                        catalog["rooms"].get(target["roomId"]) != target["rooms"] or
                        r["dispatch"]["rooms"][target["roomId"]]["capacity"] <
                        r["dispatch"]["sizes"][m["base"]["groupId"]]):
                    return False
                days.update((m["source"], m["target"]))
        return all(day_valid(r,d,dates(r).get(d,{})) for d in days)
    except (KeyError, TypeError, ValueError):
        return False


def occurrence_options(conn, r, before, source, target, check):
    clock = bookings.now()
    for value in (source,target):
        check(isinstance(value,str) and len(value)==10)
        stamp = date.fromisoformat(value)
        check(stamp.isoformat()==value and clock.date() <= stamp <= clock.date()+timedelta(days=90))
    check(str(date.fromisoformat(source).weekday())==before["day"],"stale")
    check(not bookings.started(source,before["slots"],clock),"elapsed")
    dates_used = {source,target}
    days = {d:daily(r,d) for d in dates_used}
    check(not before.get("coverDate") and before in days[source],"stale")
    policy = r.get("dispatch") or {}
    gid = before.get("groupId")
    check(gid and gid in policy.get("sizes",{}) and policy.get("rooms"),"metadata")
    size = policy["sizes"][gid]
    day = str(date.fromisoformat(target).weekday())
    reservations = bookings.active(conn,r["id"])
    reserved = {(d,s,rid) for d,s,rid,_,_ in reservations if d in dates_used}
    blocked = {(d,s,tid) for d,s,_,tid,_ in reservations if tid and d in dates_used}
    absent = {(d,v["base"]["teacherId"]) for d in dates_used
              for v in dates(r).get(d,{}).values() if v.get("allDay")}

    def options(sid, name):
        if bookings.started(target,name,clock):
            return "elapsed",[],None
        if day not in policy["days"]:
            return "day",[],None
        original = source == target and sid == before["slotId"]
        occupants = [l for l in days[target] if l!=before and l["slotId"]==sid and
                     (group_key(l)==gid or l["teacherId"]==before["teacherId"])]
        if len(occupants)>1:
            return "teacher_busy",[],None
        peer = occupants[0] if occupants else None
        if peer and peer.get("coverDate"):
            return "dated",[],None
        if peer and group_key(peer)==gid and (peer["teacherId"],peer["subjects"])==(before["teacherId"],before["subjects"]):
            return "identical",[],None
        remaining = {d:[l for l in rows if not (d==source and l==before or d==target and l==peer)]
                     for d,rows in days.items()}
        taken = reserved | {(d,l["slotId"],l["roomId"]) for d,rows in remaining.items() for l in rows}
        def free(d,s,row):
            needed = policy["sizes"].get(row.get("groupId")) if row else size
            if not needed:
                return []
            return [x["id"] for x in r["catalog"]["rooms"]
                    if (d,s,x["id"]) not in taken and policy["rooms"][x["id"]]["capacity"]>=needed
                    and (not row or policy["rooms"][x["id"]]["type"]==policy["rooms"][row["roomId"]]["type"])]
        rooms = free(target,sid,None)
        if original:
            rooms = [k for k in rooms if k!=before["roomId"]]
        if not rooms:
            return "no_rooms",[],None
        if (target,sid,before["teacherId"]) in blocked:
            return "booked",[],None
        if (target,before["teacherId"]) in absent:
            return "dated",[],None
        remaining[target].append(dict(before,slotId=sid,roomId=rooms[0]))
        back = None
        if peer:
            old = before["slotId"]
            if (source,old,peer["teacherId"]) in blocked or (source,peer["teacherId"]) in absent:
                return "peer_busy",[],None
            choices = free(source,old,peer)
            if not choices:
                return "no_rooms",[],None
            back = peer["roomId"] if peer["roomId"] in choices else choices[0]
            remaining[source].append(dict(peer,slotId=old,roomId=back))
        for d,rows in remaining.items():
            error = day_error(r,days[d],rows)
            if error:
                if peer and error=="teacher_busy" and not any(
                    l["teacherId"]==before["teacherId"] and l["slotId"]==sid and l!=peer
                    for l in days[target]):
                    error="peer_busy"
                return error,[],None
        return None,rooms,dict(id=peer["id"],subject=peer["subjects"],group=peer["groups"],returnRoom=back,
                               revision=r["revision"]) if peer else None

    periods=[]
    for slot in r["catalog"]["slots"]:
        code,rooms,swap = options(slot["id"],slot["name"])
        periods.append(dict(slot=slot["id"],rooms=rooms,code=code,swap=swap))
    return dict(periods=periods,revision=r["revision"],day=day)


def apply_occurrence(conn,r,item,check):
    """Validate again on manual approval. Never modify the weekly rows."""
    source,target = item["date"],item["targetDate"]
    before, values = item["before"],item["changes"]
    option = occurrence_options(conn,r,before,source,target,check)
    period = next((p for p in option["periods"] if p["slot"]==values["slots"]),None)
    check(period and values["rooms"] in period["rooms"],"busy")
    swap,peer = period["swap"],item.get("swapBefore")
    check(bool(swap)==bool(peer),"stale")
    batch = moves(r)
    def put(row, start, end, change, labels):
        dest = dict(day=change["day"],slotId=change["slots"],roomId=change["rooms"],**labels)
        # Replace a dated exception instead of nesting moves. A full undo
        # restores the weekly occurrence and releases its protected slot.
        if row.get("moveDate"):
            original = next((m for m in batch if m["id"]==row["id"]), None)
            check(original and moved_row(original)==row,"stale")
            batch.remove(original)
            base,start,key = original["base"],original["source"],original["id"]
            if start==end and base["slotId"]==dest["slotId"] and base["roomId"]==dest["roomId"]:
                return
        else:
            base,key = row,"once-"+secrets.token_hex(16)
        batch.append(dict(id=key,base=base,source=start,target=end,destination=dest))
    put(before,source,target,values,item["changeLabels"])
    if peer:
        check(peer==lesson(r,swap["id"],target) and swap["id"]==peer["id"] and
              swap["returnRoom"]==item["swapChanges"]["rooms"],"stale")
        put(peer,target,source,item["swapChanges"],item["swapLabels"])
    candidate=dict(r,dateMoves=batch)
    check(compatible(candidate),"dated")
    check(bookings.compatible(conn,candidate),"booked")
    r["dateMoves"]=batch


def eligible(conn,r):
    active = {row[0] for row in conn.execute("""SELECT u.teacher_id FROM go_substitutes s
              JOIN go_users u ON u.id=s.uid JOIN go_memberships m ON m.uid=u.id
              WHERE u.org=? AND u.role='teacher' AND m.status='active'""",(r["id"],))}
    qualifications = defaultdict(set)
    for l in r.get("publicData") or []:
        if l["teacherId"] in active:
            qualifications[l["subjects"]].add(l["teacherId"])
    return active, qualifications


def load_plan(conn,r):
    rows = r.get("publicData") or []
    active, qualified = eligible(conn,r)
    original = Counter(x["teacherId"] for x in rows)
    load = original.copy()
    changes = []
    # Each transfer reduces the sum of squared loads, retaining subject/group counts.
    moved = set()
    for _ in range(len(rows)):
        choices = []
        for i,l in enumerate(rows):
            src = l["teacherId"]
            if i in moved:
                continue
            for dst in qualified[l["subjects"]]:
                if load[src]-load[dst] >= 2:
                    choices.append((load[dst]-load[src], load[dst], i, dst))
        if not choices:
            break
        _,_,i,dst = min(choices)
        src = rows[i]["teacherId"]
        moved.add(i)
        load[src] -= 1
        load[dst] += 1
        changes.append(dict(id=rows[i]["id"], teacher=dst))
    return dict(changes=changes, before=dict(original), after=dict(load), ready=len(active),
                revision=r["revision"])


def forecast(conn,r):
    rows = r.get("publicData") or []
    active, q = eligible(conn,r)
    missing = Counter()
    limited = Counter()
    occupied = {(l["teacherId"],l["day"],l["slotId"]) for l in rows}
    load = Counter(l["teacherId"] for l in rows)
    days = Counter((l["teacherId"],l["day"]) for l in rows)
    policy = r.get("dispatch") or {}
    limit = policy.get("limit") or len((r.get("catalog") or {}).get("slots",[]))
    order = {x["id"]:i for i,x in enumerate((r.get("catalog") or {}).get("slots",[]))}
    times = defaultdict(set)
    for l in rows:
        if l["slotId"] in order:
            times[l["teacherId"],l["day"]].add(order[l["slotId"]])
    for l in rows:
        t,d,s = l["teacherId"],l["day"],l["slotId"]
        candidates = q[l["subjects"]] - {t}
        if not candidates:
            missing[l["subjects"]] += 1
        elif s not in order or gap(times[t,d]-{order[s]})>gap(times[t,d]) or not any(
                (v,d,s) not in occupied and days[v,d]<limit and
                gap(times[v,d]|{order[s]})<=gap(times[v,d]) for v in candidates):
            limited[l["subjects"]] += 1
    return dict(revision=r["revision"],total=len(rows),ready=len(active),missing=sum(missing.values()),
                busy=sum(limited.values()), subjects=(missing+limited).most_common(5),
                peak=load.most_common(3), full=sum(x>=limit for x in days.values()),
                over=sum(x>limit for x in days.values()),limit=limit)


def cover(conn,r,uid,teacher,p,write,check):
    stamp = p.get("date")
    check(isinstance(stamp,str) and len(stamp)==10)
    when = date.fromisoformat(stamp)
    check(when.isoformat()==stamp and today() <= when <= today()+timedelta(days=90))
    all_rows = daily(r,stamp)
    chosen = p.get("lesson") or ""
    own = [l for l in all_rows if l["teacherId"]==teacher and (not chosen or chosen==l["id"])]
    own.sort(key=lambda l:l["slots"])
    check(not any(l.get("coverDate") or l.get("moveDate") for l in own),"stale")
    if not own:
        return dict(status="empty", code="no_classes", rows=[])
    check(len(own)<=32)
    if write:
        check(p.get("revision")==r["revision"],"stale")
    overlays = dates(r).get(stamp,{}).copy()
    _,q = eligible(conn,r)
    occupied = {(l["teacherId"],l["slotId"]) for l in all_rows}
    occupied.update((tid,slot) for d,slot,_,tid,_ in bookings.active(conn,r["id"]) if d==stamp and tid)
    absent = {v["base"]["teacherId"] for v in overlays.values() if v.get("allDay")}
    absent.add(teacher)
    names = r["roster"]["teachers"]
    base = {l["id"]:l for l in r["publicData"]}
    load = Counter(l["teacherId"] for l in r["publicData"])
    monday = when - timedelta(days=when.weekday())
    for d,items in dates(r).items():
        if 0 <= (date.fromisoformat(d)-monday).days < 7:
            for item in items.values():
                load[item["teacherId"]]+=1
                load[item["base"]["teacherId"]]-=1
    choices = {}
    for l in own:
        choices[l["id"]] = [v for v in q[l["subjects"]]-absent if (v,l["slotId"]) not in occupied
                            and v!=base[l["id"]]["teacherId"]]
    order = sorted(own,key=lambda l:len(choices[l["id"]]))
    tries = 0
    def match(i):
        nonlocal tries
        if tries>=3000:
            return False
        tries+=1
        if i==len(order):
            return day_valid(r,stamp,overlays)
        l=order[i]
        key=l["id"]
        for v in sorted(choices[key],key=lambda v:(load[v],v)):
            overlays[key]=dict(base=base[key],teacherId=v,allDay=not chosen)
            load[v]+=1
            if match(i+1):
                return True
            load[v]-=1
        return False
    success=all(choices.values()) and match(0)
    status="approved" if success else "rejected"
    code="date_ok" if success else "date_fail"
    info=[]
    for l in own:
        target=overlays[l["id"]]["teacherId"] if success else None
        info.append(dict(id=l["id"],subject=l["subjects"],group=l["groups"],
                         time=l["slots"],name=names[target] if success else ""))
    if write:
        check(p.get("selection")==info,"stale")
        for l,row in zip(own,info):
            change=dict(day=l["day"],slots=l["slotId"],rooms=l["roomId"])
            item=dict(id=secrets.token_hex(16), lesson=l["id"],teacher=teacher,before=l,
                      changes=change,reason="",authorId=uid,auto=True,substitute=True,
                      created=int(time.time()),code=code,date=stamp,substituteName=row["name"],
                      changeLabels=dict(slots=l["slots"],rooms=l["rooms"]))
            conn.execute("INSERT INTO requests VALUES(?,?,?,?,?)",
                         (item["id"],r["id"],teacher,json.dumps(item),status))
        if success:
            r["dateCovers"]={**dates(r),stamp:overlays}
            r["revision"]=secrets.token_hex(16)
            conn.execute("UPDATE organizations SET record=? WHERE id=?",(json.dumps(r),r["id"]))
    return dict(rows=info,revision=r["revision"],status=status,code=code)

