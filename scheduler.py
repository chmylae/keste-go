"""Build a weekly timetable. Only a preview is returned, never a database write."""
import re
import sys
import uuid
from collections import Counter, defaultdict
from pathlib import Path

vendor = Path(__file__).resolve().parent / ".scheduler-deps"
if vendor.is_dir() and str(vendor) not in sys.path:
    sys.path.insert(0, str(vendor))
from ortools.sat.python import cp_model


def require(ok):
    if not ok:
        raise ValueError("invalid")


def integer(value):
    require(type(value) in (str, int) and str(value).isascii() and str(value).isdigit())
    return int(value)


def directory(rows):
    require(isinstance(rows, list))
    result = {}
    for row in rows:
        key = row["id"]
        require(isinstance(key, str) and 0 < len(key) <= 128 and key not in result)
        result[key] = row
    return result


def generate(p):
    groups, teachers, subjects, periods, rooms = (
        directory(p[name]) for name in ("groups", "teachers", "subjects", "slots", "rooms"))
    days, limit = p["days"], integer(p["limit"])
    require(isinstance(days, list) and 1 <= len(days) <= 7
            and all(d in list("0123456") for d in days) and len(set(days)) == len(days))
    days = sorted(days)
    require(1 <= limit <= len(periods) <= 32)
    slots = sorted(periods, key=lambda s: periods[s]["begin"])
    end = ""
    for slot in slots:
        a, b = periods[slot]["begin"], periods[slot]["end"]
        require(all(re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]", v) for v in (a,b)))
        require(end <= a < b)
        end = b
    size = {g: integer(row["size"]) for g,row in groups.items()}
    capacity = {r: integer(row["capacity"]) for r,row in rooms.items()}
    require(all(0 < n <= 100000 for n in [*size.values(), *capacity.values()]))
    need = Counter()
    require(isinstance(p["load"], list) and p["load"])
    for row in p["load"]:
        g, t, s = row["groups"], row["teachers"], row["subjects"]
        count = integer(row["count"])
        require(g in groups and t in teachers and s in subjects and 1 <= count <= 10000)
        need[g,t,s] += count
    pairs = Counter()
    pupils, staff = defaultdict(list), defaultdict(list)
    for (g,t,s), count in need.items():
        if (g,t) not in pairs:
            pupils[g].append((g,t))
            staff[t].append((g,t))
        pairs[g,t] += count
    for key, people in (("groups", pupils), ("teachers", staff)):
        for person, edges in people.items():
            count = sum(pairs[e] for e in edges)
            if count > limit * len(days):
                return dict(issue="overload", kind=key, id=person, required=count,
                            available=limit * len(days))

    # Rooms are interchangeable subject to capacity. For each distinct group size,
    # enough rooms must exist for all groups at or above that threshold.
    thresholds = {}
    for n in sorted({size[g] for g in pupils}, reverse=True):
        fits = sum(c >= n for c in capacity.values())
        if fits == 0:
            return dict(issue="room", id=next(g for g in pupils if size[g] == n), size=n)
        if fits in thresholds:
            del thresholds[fits]
        thresholds[fits] = n
    bounds = []
    for fits, n in thresholds.items():
        big = [g for g in pupils if size[g] >= n]
        if fits >= len(big):
            continue
        total = sum(pairs[e] for g in big for e in pupils[g])
        available = fits * len(slots) * len(days)
        if total > available:
            return dict(issue="rooms", size=n, required=total, available=available)
        bounds.append((fits, big))

    width = len(days) * len(slots)
    if width * (len(pairs) + sum(len(big) for _,big in bounds)) + len(days)*len(need) > 160000:
        return {"issue":"size"}
    # First try an even daily load. If that extra preference is infeasible,
    # relax only that preference, keeping the no-gap and safety constraints hard.
    for balanced in (True, False):
        result, status = solve(days, slots, limit, pairs, pupils, staff, bounds, balanced, need)
        if result is not None:
            previous = p.get("previous", [])
            require(isinstance(previous, list))
            directory(previous)
            lessons = assign(result, need, previous, size, capacity, rooms)
            return {"lessons":lessons, "balanced":balanced}
    return {"issue":"impossible" if status == cp_model.INFEASIBLE else "timeout"}


def solve(days, slots, limit, pairs, pupils, staff, bounds, balanced, need):
    model = cp_model.CpModel()
    cells = [(d,s) for d in days for s in slots]
    # Subjects taught by the same teacher to the same group are interchangeable
    # until placement. Aggregation avoids a permutation for each identical class.
    booking = {}
    for e, count in pairs.items():
        booking[e] = {c: model.new_bool_var("") for c in cells}
        model.add(sum(booking[e].values()) == count)

    present = {}
    early = []
    for people in (pupils, staff):
        for who, edges in people.items():
            total = sum(pairs[e] for e in edges)
            low, rem = divmod(total, len(days))
            for d in days:
                line, starts = [], []
                for i,s in enumerate(slots):
                    here = model.new_bool_var("")
                    model.add(sum(booking[e][d,s] for e in edges) == here)
                    if people is pupils:
                        present[who,d,s] = here
                        early.append(i * here)
                    # A contiguous day has at most one transition from free to busy.
                    if i == 0:
                        starts.append(here)
                    else:
                        start = model.new_bool_var("")
                        model.add(start >= here - line[-1])
                        starts.append(start)
                    line.append(here)
                model.add(sum(starts) <= 1)
                model.add(sum(line) <= limit)
                if balanced:
                    model.add_linear_constraint(sum(line), low, low + bool(rem))
    for fits, big in bounds:
        for d,s in cells:
            model.add(sum(present[g,d,s] for g in big) <= fits)
    # Keep repeated subjects on different days when possible, even when
    # several teachers share a subject. This is a preference, not a hard rule.
    day_subjects = {}
    if balanced:
        parts = defaultdict(list)
        per_day = defaultdict(list)
        for (g,t,sub), count in need.items():
            for d in days:
                x = model.new_int_var(0, min(count,limit), "")
                day_subjects[g,t,sub,d] = x
                parts[g,t,d].append(x)
                per_day[g,sub,d].append(x)
            model.add(sum(day_subjects[g,t,sub,d] for d in days) == count)
        for (g,t,d), chunks in parts.items():
            model.add(sum(chunks) == sum(booking[g,t][d,s] for s in slots))
        repeats = []
        for chunks in per_day.values():
            extra = model.new_int_var(0, limit, "")
            model.add(sum(chunks) <= 1 + extra)
            repeats.append(extra)
        model.minimize(sum(early) + 3 * sum(repeats))
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 2.5 if balanced else 7
    solver.parameters.num_search_workers = 4
    solver.parameters.random_seed = 23
    status = solver.solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None, status
    day_stock = defaultdict(Counter)
    for (g,t,sub,d), x in day_subjects.items():
        day_stock[g,t,d][sub] = solver.value(x)
    return [(d,s,[(g,t,day_stock.get((g,t,d))) for g,t in pairs
                 if solver.value(booking[g,t][d,s])]) for d,s in cells], status


def assign(result, need, previous, size, capacity, rooms):
    """Spread each pair's subjects and allocate rooms largest group first."""
    stock, old, favorite, campus = defaultdict(Counter), defaultdict(list), defaultdict(Counter), defaultdict(Counter)
    for (g,t,subject), count in need.items():
        stock[g,t][subject] = count
    for row in previous:
        g,t,r = row["groups"],row["teachers"],row["rooms"]
        old[g,t,row["subjects"]].append(row)
        if r in rooms:
            favorite[g,t][r] += 1
            campus[g][rooms[r].get("buildings")] += 1

    daily = Counter()
    planned = []
    for d,slot,edges in result:
        free = set(rooms)
        for g,t,day_stock in sorted(edges, key=lambda e: -size[e[0]]):
            remaining = day_stock if day_stock is not None else stock[g,t]
            sub = min((s for s in remaining if remaining[s]),
                      key=lambda s:(daily[d,g,s], -remaining[s], s))
            remaining[sub] -= 1
            daily[d,g,sub] += 1
            def rank(r):
                return (-favorite[g,t][r], -campus[g][rooms[r].get("buildings")], capacity[r], r)
            room = min((r for r in free if capacity[r] >= size[g]), key=rank)
            free.remove(room)
            row = dict(day=d, slots=slot, groups=g, teachers=t, subjects=sub, rooms=room)
            candidates = old[g,t,sub]
            match = next((x for x in candidates if x["day"] == d and x["slots"] == slot), None)
            if match:
                row["id"] = match["id"]
                candidates.remove(match)
            planned.append(row)
    for row in planned:
        if "id" not in row:
            candidates = old[row["groups"],row["teachers"],row["subjects"]]
            row["id"] = candidates.pop()["id"] if candidates else str(uuid.uuid4())
    return planned

