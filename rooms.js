'use strict'
const RoomBoard=(()=>{
 const title='Кабинеттерді броньдау|Бронирование кабинетов|Room booking'
 const viewTitle='Бос кабинеттер|Свободные кабинеты|Available rooms'
 const kinds={
  free:'Бос|Свободно|Free',class:'Сабақ|Занятие|Class',booking:'Бронь|Бронь|Booked',
  maintenance:'Жөндеу|Ремонт|Repairs',event:'Іс-шара|Мероприятие|Event'
 }
 let dialog,refresh=()=>{}
 function close(){dialog?.close();dialog?.remove();dialog=null;refresh=()=>{}}
 function open({api,role,t,esc,icons,icon,stamp}){
  close()
  const admin=role==='admin',student=role==='student'
  const d=dialog=document.createElement('dialog')
  d.className='rb';d.setAttribute('aria-labelledby','rb-title')
  document.body.append(d)
  d.onclose=()=>{if(dialog===d)close()}
  const find=selector=>d.querySelector(selector)
  let state,date=stamp||'',building='',slot='',mode='all',choice='',kind='booking',seq=0,saving=false,message=''
  const build=r=>r.name.includes(' · ')?r.name.split(' · ')[0]:''
  const label=r=>build(r)?r.name.slice(build(r).length+3):r.name
  const option=(id,name,current)=>`<option value="${esc(id)}" ${id===current?'selected':''}>${esc(name)}</option>`
  const error=e=>{
   const msgs={
    unpublished:'Алдымен кестені жариялаңыз.|Для бронирования нужно опубликовать расписание с кабинетами и временем пар.|Publish a schedule with rooms and class periods first.',
    elapsed:'Уақыт өтіп кетті.|Эта пара уже началась. Выберите другую.|This period has started. Choose another.',
    busy:'Бұл уақытта кабинет бос емес немесе сабағыңыз бар.|Кабинет или ваше время уже заняты. Проверьте доступные варианты.|This room or your time is no longer free.',
    denied:'Рұқсат жоқ.|Недостаточно прав или бронь уже снята.|Not permitted or already cancelled.',
    stale:'Кесте өзгерді.|Расписание изменилось.|Schedule changed.'
   }
   return t(msgs[e.code||e.message]||'Тексеру мүмкін болмады. Қайталаңыз.|Не удалось проверить доступность. Повторите попытку.|Unable to check availability. Please retry.')
  }
  const heading=`<div class="rb-top"><span>${icon('door-open')}</span><h2 id="rb-title">${t(student?viewTitle:title)}</h2><button data-rb="close" aria-label="${t('Жабу|Закрыть|Close')}">${icon('x')}</button></div>`
  const loading=t('Тексеру…|Проверяем занятость…|Checking availability…')
  function draw(){
   const {slots,rooms,entries}=state
   const places=[...new Set(rooms.map(build).filter(Boolean))]
   if(!places.includes(building))building=''
   const current=slots.find(s=>s.id===slot)||slots.find(s=>!s.past&&!s.busy)||slots.find(s=>!s.past)||slots[0]
   slot=current.id
   const catalogue=rooms.filter(r=>!building||build(r)===building)
   const inSlot=new Map(entries.filter(e=>e.slot===slot).map(e=>[e.room,e]))
   const free=catalogue.filter(r=>!inSlot.has(r.id))
   const room=rooms.find(r=>r.id===choice)
   const chosen=inSlot.get(choice)
   const occupied=current.busy&&!admin&&!student
   const blocked=current.past||occupied
   const allow=room&&!chosen&&!blocked&&!student
   const cancel=room&&chosen?.id&&!current.past
   const only=mode==='free'
   const active=entries.filter(e=>e.id&&e.kind!=='class')
   const badge=(key,title)=>`<button data-rb="mode" data-key="${key}" aria-pressed="${mode===key}">${title}</button>`
   const tile=r=>{
    const entry=inSlot.get(r.id),status=entry?.kind||'free'
    return `<button class="rb-tile rb-${status}" data-rb="pick" data-key="${esc(r.id)}" aria-pressed="${choice===r.id}" ${entry?.id?'data-managed="true"':''}>
     <small>${esc(build(r))}</small><b>${esc(label(r))}</b>
     <span>${entry?.mine?t('Менің броным|Моя бронь|My booking'):t(kinds[status])}</span></button>`
   }
   const item=e=>`<button class="rb-item" data-rb="item" data-key="${esc(e.id)}"><span><b>${esc(rooms.find(x=>x.id===e.room)?.name)}</b>
    <small>${esc(slots.find(x=>x.id===e.slot)?.name)} · ${t(kinds[e.kind])} ${esc(e.by||'')}</small></span>${icon('chevron-right')}</button>`
   const notice=current.past?'Бұл уақыт өтті|Пара уже началась или закончилась|This period has already started':occupied?'Бұл уақытта сабағыңыз немесе бронь бар|В это время у вас занятие или бронь|You have a class or reservation at this time':''
   const summary=room?`<div class="rb-selection"><div><b>${esc(room.name)} · ${esc(current.name)}</b>
    <small>${chosen?t(kinds[chosen.kind])+(chosen.by?' · '+esc(chosen.by):''):t(kinds.free)}${room.capacity?' · '+esc(room.capacity)+' '+t('орын|мест|seats'):''}</small></div>
    ${allow&&admin?`<select name="rbKind" aria-label="${t('Түрі|Назначение|Purpose')}">${['booking','maintenance','event'].map(k=>option(k,t(kinds[k]),kind)).join('')}</select>`:''}
    ${allow?`<button class="rb-primary" data-rb="reserve">${icon('calendar-check')}${t(kind==='booking'?'Броньдау|Забронировать|Book room':'Жабу|Закрыть кабинет|Block room')}</button>`:''}
    ${cancel?`<button class="rb-cancel" data-rb="cancel">${t('Броньды жою|Снять бронь|Cancel booking')}</button>`:''}</div>`:''
   const grid=(only?free:catalogue).map(tile).join('')
   d.innerHTML=heading+`<div class="rb-body">
    <div class="rb-filters"><label>${t('Күн|Дата|Date')}<input type="date" name="rbDate" value="${esc(date)}" min="${state.min}" max="${state.max}" required></label>
    <label>${t('Корпус|Корпус|Building')}<select name="rbBuilding">${option('',t('Барлығы|Все корпуса|All buildings'),building)}${places.map(p=>option(p,p,building)).join('')}</select></label></div>
    <div class="rb-periods">${slots.map(s=>{
      const used=entries.filter(e=>e.slot===s.id&&catalogue.some(r=>r.id===e.room)).length
      return `<button data-rb="slot" data-key="${esc(s.id)}" aria-pressed="${s.id===slot}"><b>${esc(s.name)}</b>
      <small>${s.past?t('Өтті|Прошло|Past'):s.busy?t('Бос емессіз|Вы заняты|You’re busy'):t('Бос|Свободно|Free')+' · '+(catalogue.length-used)}</small></button>`
    }).join('')}</div>
    <div class="rb-modes">${badge('all',t('Барлығы|Все|All')+' · '+catalogue.length)}${badge('free',t('Бос|Свободны|Free')+' · '+free.length)}
    ${student?'':badge('list',t(admin?'Күндік бронь|Брони за день|Day bookings':'Менің броньдарым|Мои за день|My day')+' · '+active.length)}</div>
    ${mode==='list'?`<div class="rb-list">${active.map(item).join('')||t('Бронь жоқ|На эту дату броней нет|No reservations for this date')}</div>`:
      `${notice?`<p class="rb-tip">${t(notice)}</p>`:''}<div class="rb-grid">${grid||t('Бос кабинет жоқ|Свободных кабинетов нет|No rooms available')}</div>`}
    </div><div class="rb-foot"><div role="status">${esc(message)}</div>${summary||(!student&&mode!=='list'?`<small>${t('Уақыт пен кабинетті таңдаңыз|Выберите время и кабинет|Choose a time and room')}</small>`:'')}</div>`
   icons()
   const strip=find('.rb-periods'),selected=strip.querySelector('[aria-pressed=true]')
   if(selected&&strip.scrollWidth>strip.clientWidth)strip.scrollLeft=selected.offsetLeft-strip.offsetLeft
  }
  async function load(action='roomBoard',args={},quiet=false){
   if(saving||!d.open)return
   const n=++seq
   saving=action!=='roomBoard'
   if(!quiet){
    if(!state)d.innerHTML=heading+`<p class="rb-wait">${loading}</p>`
    else{d.setAttribute('aria-busy','true');find('[role=status]').textContent=loading}
    icons()
   }
   try{
    const next=await api(action,{date,...args})
    if(n!==seq||!d.open)return
    if(quiet&&JSON.stringify(state)===JSON.stringify(next))return
    state=next;date=next.date
    if(saving)message=t(action==='reserveRoom'?'Сақталды|Бронь сохранена|Reservation saved':'Бронь жойылды|Бронь снята|Reservation cancelled')
    draw()
   }catch(e){
    if(n!==seq||!d.open)return
    message=error(e)
    if(state&&saving){
     saving=false
     return load()
    }
    state=null
    d.innerHTML=heading+`<p class="rb-wait">${esc(message)}</p><button class="rb-retry" data-rb="refresh">${t('Қайталау|Обновить|Retry')}</button>`
    icons()
   }finally{
    if(n===seq){saving=false;d.removeAttribute('aria-busy')}
   }
  }
  refresh=()=>{if(d.open&&state&&!saving&&!d.hasAttribute('aria-busy'))load('roomBoard',{},true)}
  d.onchange=e=>{
   const {name,value}=e.target
   if(name==='rbDate'&&(!value||!e.target.validity.valid)){e.target.value=date;return}
   message=''
   if(name==='rbDate'){date=value;choice=slot='';load();return}
   if(name==='rbBuilding'){building=value;choice='';mode='all'}
   if(name==='rbKind')kind=value
   draw()
  }
  d.onclick=e=>{
   const btn=e.target.closest('[data-rb]')
   if(!btn)return
   const {rb,key}=btn.dataset
   if(rb==='close')return close()
   if(saving||d.hasAttribute('aria-busy'))return
   message=''
   if(rb==='refresh')return load()
   if(rb==='slot'){slot=key;choice='';if(mode==='list')mode='all'}
   if(rb==='mode'){mode=key;choice=''}
   if(rb==='pick'){choice=key;kind='booking'}
   if(rb==='item'){
    const item=state.entries.find(o=>o.id===key)
    choice=item.room;slot=item.slot;mode='all';building=build(state.rooms.find(r=>r.id===choice))
   }
   if(rb==='reserve'){mode='all';return load('reserveRoom',{room:choice,slot,kind})}
   if(rb==='cancel'){
    const entry=state.entries.find(o=>o.room===choice&&o.slot===slot)
    if(entry?.id&&confirm(t('Броньды жою керек пе?|Снять эту бронь?|Cancel this reservation?')))return load('cancelRoom',{id:entry.id})
    return
   }
   const scroll=find('.rb-body')?.scrollTop||0
   draw()
   if(rb==='pick')find('.rb-body').scrollTop=scroll
  }
  d.showModal()
  load()
 }
 function trigger(t,icon,student=false){
  return `<button type="button" data-open-rooms>${icon('door-open')}${t(student?viewTitle:title)}${icon('chevron-right')}</button>`
 }
 return {open,close,trigger,refresh:()=>refresh()}
})()

