'use strict'

function setupLessonPicker(form, db, editingId, lang) {
  const {day, groups, teachers, slots, rooms} = form.elements
  const submit = form.querySelector('button[type=submit]')
  const state = document.createElement('div')
  state.className = 'picker-state'
  state.setAttribute('role', 'status')
  submit.before(state)
  const t = (kk, ru, en) => [kk, ru, en][lang]
  let preferredTime = editingId ? slots.value : ''
  let preferredRoom = editingId ? rooms.value : ''

  // The institution's periods do not overlap. An edited class frees its own period.
  const bookings = new Map()
  for (const row of db.lessons) {
    if (row.id === editingId) continue
    const key = row.day + ':' + row.slots
    if (!bookings.has(key)) bookings.set(key, {groups: new Set(), teachers: new Set(), rooms: new Set()})
    const busy = bookings.get(key)
    busy.groups.add(row.groups)
    busy.teachers.add(row.teachers)
    busy.rooms.add(row.rooms)
  }

  function update(initial) {
    const size = Number(db.groups.find(g => g.id === groups.value).size)
    const suitable = db.rooms.filter(r => Number(r.capacity) >= size)
    const busyAt = (d, slot) => bookings.get(d + ':' + slot)
    function available(d, slot) {
      const busy = busyAt(d, slot)
      if (busy && (busy.groups.has(groups.value) || busy.teachers.has(teachers.value))) return false
      return suitable.some(r => !busy?.rooms.has(r.id))
    }

    // Only a brand-new form may move to a different day without user input.
    if (initial && !editingId) {
      const first = [...day.options].find(d => db.slots.some(s => available(d.value, s.id)))
      if (first) day.value = first.value
    }
    const freeSlots = db.slots.filter(s => available(day.value, s.id)).map(s => s.id)
    const slot = freeSlots.includes(preferredTime) ? preferredTime : freeSlots[0]
    for (const option of slots.options) option.disabled = !freeSlots.includes(option.value)
    slots.value = slot || ''
    const busy = busyAt(day.value, slot)
    const freeRooms = new Set(slot ? suitable.filter(r => !busy?.rooms.has(r.id)).map(r => r.id) : [])
    for (const option of rooms.options) option.disabled = !freeRooms.has(option.value)
    rooms.value = freeRooms.has(preferredRoom) ? preferredRoom : freeRooms.values().next().value || ''

    submit.disabled = !slot
    state.classList.toggle('blocked', !slot)
    if (!suitable.length) {
      state.textContent = t(
        'Топқа кемінде ' + size + ' орындық кабинет қажет.',
        'Нет аудитории на ' + size + ' мест. Добавьте более вместительную аудиторию.',
        'Add a room with at least ' + size + ' seats for this group.')
    } else if (!slot) {
      state.textContent = t(
        'Бұл күні ортақ бос уақыт жоқ. Басқа күнді таңдаңыз.',
        'На этот день нет общего свободного времени. Выберите другой день.',
        'No shared opening on this day. Choose another day.')
    } else {
      state.textContent = [
        t('Бос уақыт', 'Свободно', 'Available'),
        day.selectedOptions[0].textContent,
        slots.selectedOptions[0].textContent,
        rooms.selectedOptions[0].textContent
      ].join(' · ')
    }
  }

  form.addEventListener('change', ({target}) => {
    if (![day, groups, teachers, slots, rooms].includes(target)) return
    if (target === slots) preferredTime = slots.value
    if (target === rooms) preferredRoom = rooms.value
    update(false)
  })
  update(true)
}
