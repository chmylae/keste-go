"""Local, deterministic decision engine for one published timetable revision.

Caller owns authentication, substitute eligibility, persistence and notifications.
A period is a catalog position: breaks between periods never count as gaps.
"""
from collections import Counter
from heapq import nsmallest


def _decision(status, code, applied=None, alternatives=None):
    result = {"status": status, "code": code, "alternatives": alternatives or []}
    if applied is not None:
        result["applied"] = applied
    return result


def _require(ok):
    if not ok:
        raise ValueError("metadata")


def _positive(n):
    _require(type(n) in (int, str) and str(n).isascii() and str(n).isdigit() and int(n) > 0)
    return int(n)


def _id(value):
    _require(isinstance(value, str) and value.strip())
    return value


def _gaps(mask):
    if not mask:
        return 0
    first = (mask & -mask).bit_length() - 1
    return mask.bit_length() - first - mask.bit_count()


class _Week:
    """Index published bookings once. The class being moved is excluded."""

    def __init__(self, r, before):
        policy = r["dispatch"]
        _require(policy["enabled"] is True)
        self.days = policy["days"]
        _require(isinstance(self.days, list) and self.days
                 and all(d in list("0123456") for d in self.days)
                 and len(set(self.days)) == len(self.days))
        self.limit = _positive(policy["limit"])
        self.group = _id(before["groupId"])
        self.teacher = _id(before["teacherId"])
        self.size = _positive(policy["sizes"][self.group])
        self.source = {"day": before["day"], "slots": before["slotId"], "rooms": before["roomId"]}
        self.slots = [_id(x["id"]) for x in r["catalog"]["slots"]]
        self.index = {s: i for i, s in enumerate(self.slots)}
        _require(self.slots and len(self.slots) == len(self.index))
        self.rooms = {}
        catalog = r["catalog"].get("rooms")
        ids = [_id(x["id"]) for x in catalog] if catalog is not None else policy["rooms"]
        for room in ids:
            data = policy["rooms"][_id(room)]
            _require(type(data["type"]) in (str, int))
            self.rooms[room] = (_positive(data["capacity"]), _id(str(data["type"])),
                                _id(data["building"]))
        self.occupied = {}
        self.load = Counter()
        found = False
        for item in r["publicData"]:
            d = item["day"]
            _require(d in list("0123456") and item["roomId"] in self.rooms)
            bit = 1 << self.index[item["slotId"]]
            if item["id"] == before["id"]:
                _require(not found and all(item[k] == before[k] for k in
                         ("day", "slotId", "roomId", "groupId", "teacherId")))
                found = True
                continue
            self.load[item["teacherId"]] += 1
            for kind in ("group", "teacher", "room"):
                key = (kind, _id(item[kind + "Id"]), d)
                self.occupied[key] = self.occupied.get(key, 0) | bit
        _require(found)
        self.reserved=set()
        for d,s,rid,tid in r.get("_reserved",()):
            self.reserved.add(("room",rid,d,s))
            if tid:
                self.reserved.add(("teacher",tid,d,s))
        self.old_bit = 1 << self.index[before["slotId"]]
        self.old_keys = {("group", self.group, before["day"]),
                         ("teacher", self.teacher, before["day"])}

    def time_check(self, day, slot, teacher):
        """Check each affected resource/day independently, including departures."""
        if day not in self.days:
            return "day", 0
        if ("teacher",teacher,day,slot) in self.reserved:
            return "booked", 0
        bit = 1 << self.index[slot]
        new_keys = {("group", self.group, day), ("teacher", teacher, day)}
        for key in sorted(new_keys):
            mask = self.occupied.get(key, 0)
            if mask & bit:
                return key[0] + "_busy", 0
            if mask.bit_count() + 1 > self.limit:
                return "limit", 0
        delta = 0
        for key in sorted(self.old_keys | new_keys):
            mask = self.occupied.get(key, 0)
            old = mask | self.old_bit if key in self.old_keys else mask
            new = mask | bit if key in new_keys else mask
            diff = _gaps(new) - _gaps(old)
            if diff > 0:
                return key[0] + "_gap", 0
            delta += diff
        return None, delta

    def room_check(self, day, slot, room):
        if ("room",room,day,slot) in self.reserved:
            return "booked"
        if self.rooms[room][0] < self.size:
            return "capacity"
        if self.occupied.get(("room", room, day), 0) & (1 << self.index[slot]):
            return "room_busy"
        return None

    def nearby(self, day, slot, room):
        """Rank viable alternatives. Never silently change the requested room type."""
        _, kind, building = self.rooms[room]
        suitable = [rid for rid, (capacity, category, _) in self.rooms.items()
                    if category == kind and capacity >= self.size]
        for d in self.days:
            for s in self.slots:
                error, delta = self.time_check(d, s, self.teacher)
                if error:
                    continue
                for rid in suitable:
                    if self.room_check(d, s, rid):
                        continue
                    candidate = {"day": d, "slots": s, "rooms": rid}
                    if candidate == self.source:
                        continue
                    score = (abs(int(day) - int(d)), abs(self.index[s] - self.index[slot]),
                             delta, self.rooms[rid][2] != building, rid != room,
                             self.rooms[rid][0] - self.size, d, self.index[s], rid)
                    yield score, candidate

    def move(self, changes, flex):
        day, slot, room = changes["day"], changes["slots"], changes["rooms"]
        _require(set(changes) == set(self.source) and slot in self.index and room in self.rooms)
        if changes == self.source:
            return _decision("rejected", "same")
        if day not in list("0123456"):
            return _decision("rejected", "day")
        error, _ = self.time_check(day, slot, self.teacher)
        error = error or self.room_check(day, slot, room)
        if not error:
            return _decision("approved", "exact", dict(changes))
        best = [candidate for _, candidate in nsmallest(3, self.nearby(day, slot, room))]
        if flex is True and best and best[0]["day"] == day:
            return _decision("approved", "adjusted", best[0], best[1:])
        return _decision("rejected", error, alternatives=best)

    def substitute(self, changes, substitutes):
        _require(changes == self.source and isinstance(substitutes, (list, tuple, set)))
        candidates = {_id(t) for t in substitutes} - {self.teacher}
        if not candidates:
            return _decision("rejected", "no_substitute")
        day, slot, room = changes["day"], changes["slots"], changes["rooms"]
        error = self.room_check(day, slot, room)
        if error:
            return _decision("rejected", error)
        eligible, failures = [], set()
        for teacher in candidates:
            error, delta = self.time_check(day, slot, teacher)
            if error:
                failures.add(error)
                continue
            today = self.occupied.get(("teacher", teacher, day), 0).bit_count()
            eligible.append((delta, self.load[teacher], today, teacher))
        if not eligible:
            code = next(iter(failures)) if len(failures) == 1 else "no_substitute"
            return _decision("rejected", code)
        chosen = min(eligible)[-1]
        return _decision("approved", "substitute", dict(self.source, teacherId=chosen))


def exchange_options(r, before, peer, reserved):
    """Swap periods within one group's day. Only the two affected bookings are released."""
    if (before["id"] == peer["id"] or before["day"] != peer["day"] or
            before["slotId"] == peer["slotId"] or not before.get("groupId") or
            before["groupId"] != peer.get("groupId") or
            (before["teacherId"], before["subjects"]) == (peer["teacherId"], peer["subjects"])):
        return None
    day = before["day"]
    policy = dict(r.get("dispatch") or {}, enabled=True)
    try:
        plan = dict(r, dispatch=policy, _reserved=reserved,
                    publicData=[l for l in r["publicData"] if l["id"] != peer["id"]])
        week = _Week(plan, before)
        if day not in week.days:
            return None
        for source, target in ((before,peer),(peer,before)):
            tid, sid = source["teacherId"],target["slotId"]
            bits = week.occupied.get(("teacher",tid,day),0)
            bit = 1 << week.index[sid]
            if bits & bit or ("teacher",tid,day,sid) in week.reserved:
                return None
            if before["teacherId"] != peer["teacherId"]:
                if _gaps(bits | bit) > _gaps(bits | (1 << week.index[source["slotId"]])):
                    return None
        # Prefer keeping the room for the returning class. Require the same room type.
        back = [rid for rid in week.rooms if week.rooms[rid][1]==week.rooms[peer["roomId"]][1]
                and not week.room_check(day, before["slotId"], rid)]
        if not back:
            return None
        back.sort(key=lambda rid:(rid!=peer["roomId"],rid!=before["roomId"],week.rooms[rid][2]!=week.rooms[peer["roomId"]][2]))
        rooms = [rid for rid in week.rooms if not week.room_check(day, peer["slotId"], rid)]
        return dict(rooms=rooms, returnRoom=back[0]) if rooms else None
    except (KeyError, TypeError, ValueError, AttributeError):
        return None


def free_options(r, before, day, date_check):
    """Preview one day without exposing any other class or teacher to the client."""
    policy = r.get("dispatch") or {}
    try:
        week = _Week(dict(r, dispatch=dict(policy, enabled=True)), before)
    except (KeyError, TypeError, ValueError, AttributeError):
        week = None
    result = []
    for slot in r["catalog"]["slots"]:
        sid = slot["id"]
        same_time = (day, sid) == (before["day"], before["slotId"])
        if week:
            error, _ = week.time_check(day, sid, week.teacher)
            available = [] if error else [rid for rid in week.rooms
                                           if not week.room_check(day, sid, rid)]
        else:
            # Legacy publications lack capacity and daily-limit metadata.
            peers = [x for x in r["publicData"] if x["id"] != before["id"]
                     and x["day"] == day and x["slotId"] == sid]
            error = None
            if any(x["groups"] == before["groups"] for x in peers):
                error = "group_busy"
            elif any(x["teacherId"] == before["teacherId"] for x in peers):
                error = "teacher_busy"
            busy = {x["roomId"] for x in peers}
            for d,s,rid,tid in r.get("_reserved",()):
                if (d,s)==(day,sid):
                    busy.add(rid)
                    if tid==before["teacherId"]:
                        error="booked"
            available = [] if error else [x["id"] for x in r["catalog"]["rooms"] if x["id"] not in busy]
        if same_time:
            available = [rid for rid in available if rid != before["roomId"]]
        if not error and not available:
            error = "no_rooms"
        if available and not date_check(day, sid, available[0]):
            error, available = "dated", []
        result.append(dict(slot=sid, rooms=available, code=error))
    return dict(periods=result, limited=week is None)


def evaluate(r, before, changes, flex=False, substitutes=None):
    """Return a decision without modifying the request or the published record."""
    try:
        week = _Week(r, before)
        if substitutes is not None:
            return week.substitute(changes, substitutes)
        return week.move(changes, flex)
    except (KeyError, TypeError, ValueError, AttributeError):
        # An old or incomplete publication needs administrative review.
        return _decision("pending", "metadata")

