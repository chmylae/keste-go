'use strict'

const ScheduleAudit = (() => {
  const resources = ['groups', 'teachers', 'rooms']
  const references = [...resources, 'subjects', 'slots']
  const key = (...parts) => JSON.stringify(parts)
  const loadKey = row => key(row.groups, row.teachers, row.subjects)

  function audit(db, lessons = db.lessons) {
    // Breaks between periods are not gaps. Only whole unused periods count.
    const slots = [...db.slots].sort((a,b) => a.begin.localeCompare(b.begin))
    const index = new Map(slots.map((slot,i) => [slot.id,i]))
    const records = Object.fromEntries(references.map(k => [k,new Map(db[k].map(x => [x.id,x]))]))
    const bookings = new Map()
    const result = {groupGaps:0, teacherGaps:0, conflicts:0, gaps:[]}
    for (const lesson of lessons) {
      const day = String(lesson?.day)
      if (!/^[0-6]$/.test(day) || !['number','string'].includes(typeof lesson.day) ||
          references.some(k => !records[k].has(lesson[k]))) {
        result.conflicts++
        continue
      }
      const size = Number(records.groups.get(lesson.groups).size)
      const capacity = Number(records.rooms.get(lesson.rooms).capacity)
      if (!(size > 0 && capacity >= size)) result.conflicts++
      const period = index.get(lesson.slots)
      for (const kind of resources) {
        const id = lesson[kind]
        const k = key(kind,id,day)
        if (!bookings.has(k)) bookings.set(k,{kind,id,day,occupied:new Set()})
        const times = bookings.get(k).occupied
        if (times.has(period)) result.conflicts++
        times.add(period)
      }
    }
    for (const {kind,id,day,occupied} of bookings.values()) {
      if (kind === 'rooms' || occupied.size < 2) continue
      const missing = []
      const last = Math.max(...occupied)
      for (let i = Math.min(...occupied)+1; i < last; i++) {
        if (!occupied.has(i)) missing.push(slots[i].id)
      }
      if (!missing.length) continue
      result[kind === 'groups' ? 'groupGaps' : 'teacherGaps'] += missing.length
      result.gaps.push({kind,id,day,slots:missing})
    }
    return result
  }

  function load(lessons) {
    const totals = new Map()
    for (const row of lessons) {
      const {groups,teachers,subjects} = row
      const k = loadKey(row)
      if (!totals.has(k)) totals.set(k,{groups,teachers,subjects,count:0})
      totals.get(k).count++
    }
    return [...totals.values()]
  }

  function matches(lessons, required) {
    const remaining = new Map(load(lessons).map(row => [loadKey(row),row.count]))
    for (const row of required) {
      const count = Number(row.count)
      const k = loadKey(row)
      if (!Number.isSafeInteger(count) || count <= 0 || !remaining.has(k) || count > remaining.get(k)) return false
      const rest = remaining.get(k)-count
      if (rest === 0) remaining.delete(k)
      else remaining.set(k,rest)
    }
    return remaining.size === 0
  }

  function worsens(db, beforeLessons, afterLessons) {
    const gapKey = gap => key(gap.kind,gap.id,gap.day)
    const previous = new Map(audit(db,beforeLessons).gaps.map(g => [gapKey(g),g.slots.length]))
    return audit(db,afterLessons).gaps.find(g => g.slots.length > (previous.get(gapKey(g)) || 0)) || null
  }

  return {audit,load,matches,worsens}
})()

if (typeof module !== 'undefined') module.exports = ScheduleAudit
