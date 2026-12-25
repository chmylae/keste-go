'use strict'
const logo=`<div class="brand"><svg width="41" height="41" viewBox="0 0 44 44" fill="none" aria-hidden="true"><rect width="44" height="44" rx="14" fill="#2a55eb"/><path d="M11 10h7v24h-7zm8 12 9-12h8L24 26z" fill="white"/><path d="m19 22 5-6 4 6 8 12h-9z" fill="#95f2d5"/></svg>Keste<span>Go</span></div>`
const workloadTitle='Жүктеме|Нагрузка|Workload'
const workloadButton=()=>button('overview',ic('chart-column')+text(workloadTitle),'kt-history')
const KesteAI=(()=>{
 function shift(s,i){
  const d=new Date(s+'T12:00:00Z')
  d.setUTCDate(d.getUTCDate()+i)
  return d.toISOString().slice(0,10)
 }
 const weekday=s=>(new Date(s+'T12:00:00Z').getUTCDay()+6)%7
 const monday=s=>shift(s,-weekday(s))
 const rows=(v,s)=>v.dateRows?.[s]||v.lessons.filter(l=>+l.day===weekday(s))
 const week=(v,s)=>Array.from({length:7},(_,i)=>rows(v,shift(monday(s),i))).flat()
 const dateLabel=(s,lang)=>new Date(s+'T12:00:00Z').toLocaleDateString(['kk-KZ','ru-RU','en-GB'][lang],{timeZone:'UTC',day:'numeric',month:'short',weekday:'short'})
return {week,shift,dateLabel,monday}})()
let weekDate=''
// A teacher's agenda uses the same published rows as the student view, including date overrides.
let teacherGroup='',teacherMode='week',teacherMinute='',teacherDate=''
const teacherLabels={
 week:'Апта|Неделя|Week',day:'Күн|День|Day', today:'Бүгін|Сегодня|Today',
 profile:'Менің профилім|Мой профиль|My profile',
 now:'Қазір|Сейчас|In progress', next:'Келесі сабақ|Следующая пара|Next class',
 prev:'Алдыңғы апта|Предыдущая неделя|Previous week',nextWeek:'Келесі апта|Следующая неделя|Next week',
 all:'Барлық топ|Все группы|All groups',print:'Басып шығару|Печать|Print',
 break:'Терезе|Окно|Gap', cover:'Алмастыру|Замена|Cover',
 clear:'Сүзгіні алып тастау|Сбросить фильтр|Clear filter',
 empty:'Бұл күні сабақ жоқ|В этот день занятий нет|No classes this day',
 noGroup:'Бұл топқа сабақ жоқ|У выбранной группы нет занятий|No classes for the selected group'
}
const kt=k=>text(teacherLabels[k])
const dayIndex=s=>String((new Date(s+'T12:00:00Z').getUTCDay()+6)%7)
const kkMonths='қаңтар ақпан наурыз сәуір мамыр маусым шілде тамыз қыркүйек қазан қараша желтоқсан'.split(' ')
function tStamp(s,format={day:'numeric',month:'short'}){
 const d=new Date(s+'T12:00:00Z')
 if(lang===0)return [d.getUTCDate(),format.month?kkMonths[d.getUTCMonth()]:'',format.year?d.getUTCFullYear()+' ж.':''].filter(Boolean).join(' ')
 return d.toLocaleDateString(['kk-KZ','ru-RU','en-GB'][lang],{timeZone:'UTC',...format})
}
const tDate=(anchor,i)=>KesteAI.shift(anchor,Number(i))
const tGroup=l=>l.groupId||l.groups
const tClock=()=>{const now=new Date();return now.getHours()*60+now.getMinutes()}
function tTimes(s){
 const matches=[...s.matchAll(/(\d{1,2}):(\d\d)/g)]
 return matches.map(x=>Number(x[1])*60+Number(x[2]))
}
const teacherWeek=()=>KesteAI.monday(weekDate||view.today)
const phone=matchMedia('(max-width: 760px)')
function mobileNav(){
 const nav=$('.phone-nav')
 if(!view||!phone.matches){nav.replaceChildren();return}
 const week=view.role==='student'?day==='all':teacherMode==='week'
 const item=(action,icon,title,selected=false)=>`<button type="button" data-action="${action}" ${selected?'aria-current="page"':''}><span>${ic(icon)}</span>${title}</button>`
 nav.setAttribute('aria-label',text('Негізгі мәзір|Основное меню|Main menu'))
 nav.innerHTML=item('phoneDay','calendar-check',kt('today'),!week&&tDate(teacherWeek(),day)===view.today)
  +item('phoneWeek','calendar-days',kt('week'),week)
  +item('overview','chart-column',text(workloadTitle))
  +item('phoneProfile','user-round',text('Профиль|Профиль|Profile'))
}
function mobileProfile(){
 if(view.role==='teacher')teacherProfile()
 else{
  modal.innerHTML=dialogHeading(teacherLabels.profile)+`<div class="kt-identity"><b>${esc(view.name)}</b>
   <small>@${esc(view.username)}</small><p>${esc(view.organization)} · ${esc(view.city)}</p>
   <p>${esc(view.group.program)} · ${esc(view.group.faculty)}</p>${Studio.trigger(true)}</div>`
 }
 modal.insertAdjacentHTML('beforeend',button('logout',ic('log-out')+text(switchRole),'plain phone-logout'))
 icons()
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
phone.addEventListener('change',()=>{if(view){mobileNav();icons()}})
function teacherProfile(){
 modal.innerHTML=`${dialogHeading(teacherLabels.profile)}<div class="kt-identity"><b>${esc(view.name)}</b><small>@${esc(view.username)}</small><p>${esc(view.organization)} · ${esc(view.city)}</p></div>${teacherPanel()}`
 modal.querySelector('.kt-identity').insertAdjacentHTML('beforeend',Studio.trigger(true))
 icons()
 if(!modal.open)modal.showModal()
}
function currentClass(){
 const now=tClock(),today=view.today
 for(let i=0;i<15;i++){
  const stamp=KesteAI.shift(today,i)
  const list=view.dateRows?.[stamp]||view.lessons.filter(l=>String(l.day)===dayIndex(stamp))
  for(const l of list){
   const [start,end]=tTimes(l.slots)
   if(i||end>now)return {lesson:l,stamp,live:!i&&now>=start}
  }
 }
 return null
}
function nextClassCard(next){
 if(!next)return ''
 const {stamp,lesson:l,live}=next
 const date=stamp===view.today?kt('today'):stamp===KesteAI.shift(view.today,1)?text('Ертең|Завтра|Tomorrow'):text(days[l.day])
 return `<button class="kt-next ${live?'live':''}" data-action="jumpClass">
  <span class="kt-when"><small><i></i>${live?kt('now'):kt('next')}</small><strong>${esc(l.slots)}</strong></span>
  <span class="kt-what"><small>${date} · ${tStamp(stamp,{day:'numeric',month:'long'})}${l.coverDate?' · '+kt('cover'):''}</small><b>${esc(l.subjects)}</b></span>
  <span class="kt-place"><span>${ic('users')}${esc(view.role==='teacher'?l.groups:l.teachers)}</span><span>${ic('map-pin')}${esc(l.rooms)}</span></span>
  <span class="kt-open">${ic('arrow-up-right')}</span></button>`
}
function teacherToolbar(anchor,groups){
 const week=teacherMode==='week'
 const last=tDate(anchor,6)
 const range=tStamp(anchor,{day:'numeric',...(anchor.slice(0,7)!==last.slice(0,7)?{month:'short'}:{})})+' – '+tStamp(last,{day:'numeric',month:'long',year:'numeric'})
 const iconBtn=(action,label,key)=>`<button class="kt-icon" type="button" data-action="${action}" aria-label="${label}" title="${label}">${ic(key)}</button>`
 const option=(id,k,i)=>`<button type="button" data-action="teacherMode:${id}" aria-pressed="${teacherMode===id}">${ic(i)}${kt(k)}</button>`
 return `<div class="kt-bar">
  <div class="kt-calendar">${iconBtn('week:prev',kt('prev'),'chevron-left')}<label class="kt-pick"><b>${esc(range)}</b>${ic('calendar-days')}<input type="date" name="teacherDate" value="${tDate(anchor,day==='all'?0:day)}" aria-label="${text('Күнді таңдау|Выбрать дату|Pick a date')}"></label>${iconBtn('week:next',kt('nextWeek'),'chevron-right')}${button('week:today',kt('today'),'kt-today')}</div>
  <div class="kt-options">
   <label class="kt-filter${teacherGroup?' active':''}">${ic('users')}<select aria-label="${text('Топ бойынша сүзгі|Фильтр по группе|Filter by group')}" name="teacherGroup">${options([['',kt('all')],...groups],teacherGroup)}</select>${ic('chevron-down')}</label>
   <div class="kt-mode">${option('day','day','list')}${option('week','week','calendar-days')}</div>
   ${iconBtn('teacherPrint',kt('print'),'printer')}
  </div></div><div class="kt-dates${week?' phone-week-dates':''}">${days.map((d,i)=>teacherDayButton(anchor,i,false)).join('')}</div>`
}
function teacherDayButton(anchor,i,full){
 const stamp=tDate(anchor,i)
 const label=`${text(days[i])} · ${tStamp(stamp)}`
 return `<button type="button" class="${stamp===view.today?'is-today':''}" data-action="day:${i}" aria-label="${label}" aria-pressed="${teacherMode==='day'&&day===String(i)}" ${stamp===view.today?'aria-current="date"':''}><span>${text(full?days[i]:abbr[i])}</span><b>${Number(stamp.slice(-2))}</b></button>`
}
function lessonAction(l,ix,live){
 const pending=view.requests.find(r=>r.lesson===l.id&&!r.date&&r.status==='pending')
 const flags=[live&&kt('now'),l.coverDate&&kt('cover'),pending&&text(statuses.pending)].filter(Boolean)
 return `<button type="button" data-action="lessonInfo:${esc(l.id)}" class="kt-lesson kt-c${ix%6}${live?' ongoing':''}${l.id===recent?.row?.id?' updated':''}" aria-label="${esc([l.subjects,l.groups,l.rooms,l.slots,...flags].join(' · '))}">
  <span class="kt-course" data-course="${esc(l.subjects)}">${esc(l.subjects)}</span>
  <span class="kt-meta"><b>${esc(l.groups)}</b><span>${ic('map-pin')}${esc(l.rooms)}</span></span>
  ${flags.length?`<span class="kt-flags">${flags.join(' · ')}</span>`:''}
 </button>`
}
function teacherInfo(id){
 const l=KesteAI.week(view,teacherWeek()).find(o=>o.id===id)
 if(!l)return
 const stamp=tDate(teacherWeek(),l.day)
 const request=view.requests.find(r=>r.lesson===id&&!r.date)
 const pending=request?.status==='pending'
 const line=(i,s)=>`<p>${ic(i)}<b>${esc(s)}</b></p>`
 modal.innerHTML=dialogHeading('Сабақ|Занятие|Class')+`<div class="kt-detail" data-lesson="${esc(l.id)}">
  <small>${text(days[l.day])} · ${tStamp(stamp,{day:'numeric',month:'long'})}</small>
  <h3>${esc(l.subjects)}</h3>${line('clock-3',l.slots)}${line('users',l.groups)}${line('map-pin',l.rooms)}
  ${l.coverDate?line('calendar-check',kt('cover')+' · '+tStamp(stamp)):pending?line('clock',text(statuses.pending)):''}
 </div>`
 icons()
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function renderTeacher(){
 const anchor=teacherWeek()
 const all=KesteAI.week(view,anchor)
 const groups=[...new Map([...view.lessons,...all].map(l=>[tGroup(l),l.groups]))].sort((a,b)=>a[1].localeCompare(b[1]))
 if(teacherGroup&&!groups.some(([id])=>id===teacherGroup))teacherGroup=''
 const week=teacherMode==='week'
 const list=all.filter(l=>(week||day===String(l.day))&&(!teacherGroup||tGroup(l)===teacherGroup))
 const next=currentClass()
 const active=l=>next?.live&&l.id===next.lesson.id&&tDate(anchor,l.day)===next.stamp
 const colors=[...new Set([...view.lessons,...all].map(l=>l.subjects))].sort()
 const card=l=>lessonAction(l,colors.indexOf(l.subjects),active(l))
 const slots=[...(view.catalog?.slots||[])]
 for(const l of all)if(!slots.some(s=>s.id===l.slotId))slots.push({id:l.slotId,name:l.slots})
 slots.sort((a,b)=>a.name.localeCompare(b.name))
 const weekdayRows=days.map((_,i)=>new Map(all.filter(l=>Number(l.day)===i).map(l=>[l.slotId,l])))
 const occupied=weekdayRows.map(map=>slots.flatMap((s,i)=>map.has(s.id)?[i]:[]))
 const isGap=(i,j)=>!teacherGroup&&j>occupied[i][0]&&j<occupied[i].at(-1)&&!weekdayRows[i].has(slots[j].id)
 const cols=days.map((_,i)=>i).filter(i=>i<5||occupied[i].length)
 const slotTime=name=>`<time>${esc(name.split(/\s*[–—-]\s*/)[0])}<small>${esc(name.split(/\s*[–—-]\s*/)[1]||'')}</small></time>`
 const countText=n=>text('Сабақ саны|Пар|Classes')+' · '+n
 const clear=teacherGroup?button('clearGroup',kt('clear'),'link'):''
 const noLessons=`<div class="empty">${ic('calendar-days')}<p>${!view.published?text('Кесте жарияланбаған.|Расписание ещё не опубликовано.|Schedule not published yet.'):teacherGroup?kt('noGroup'):week?text('Осы аптада сабақ жоқ|На этой неделе занятий нет|No classes this week'):kt('empty')}</p>${clear}</div>`
 const gapLabel=`<span class="kt-gap">${ic('coffee')}${kt('break')}</span>`
 const grid=()=>`<div class="kt-grid"><table>
  <thead><tr><th scope="col">${text('Уақыт|Время|Time')}</th>${cols.map(i=>`<th scope="col">${teacherDayButton(anchor,i,true)}</th>`).join('')}</tr></thead>
  <tbody>${slots.map((s,j)=>`<tr><th scope="row">${slotTime(s.name)}</th>${cols.map(i=>{
   const l=weekdayRows[i].get(s.id)
   const shown=l&&(!teacherGroup||teacherGroup===tGroup(l))
   return `<td class="${tDate(anchor,i)===view.today?'kt-today-col':''}">${shown?card(l):isGap(i,j)?gapLabel:l?`<span class="kt-dash kt-other">${ic('users')}${esc(l.groups)}</span>`:'<span class="kt-dash">—</span>'}</td>`
  }).join('')}</tr>`).join('')}</tbody></table></div>`
 const daily=i=>{
  const rows=list.filter(l=>Number(l.day)===i)
  if(!rows.length&&week)return ''
  return `<section class="kt-agenda"><h2>${text(days[i])}, ${tStamp(tDate(anchor,i),{day:'numeric',month:'long'})}<small>${countText(rows.length)}</small></h2>
   ${rows.length?slots.map((s,j)=>{
    const l=weekdayRows[i].get(s.id)
    const show=l&&(!teacherGroup||tGroup(l)===teacherGroup)
    if(!show&&!isGap(i,j))return ''
    return `<div class="kt-period${show&&active(l)?' current':''}">${slotTime(s.name)}${show?card(l):gapLabel}</div>`
   }).join(''):noLessons}</section>`
 }
 const history=workloadButton()
 main.innerHTML=`<section class="schedule kt">
  <div class="kt-head"><div><h1>${text('Менің кестем|Моё расписание|My schedule')}</h1>${syncBadge(lang,linkState)}</div>
  <div class="ai-tools">${history}</div></div>
  ${changeCard()}<div role="alert"></div>
  ${Studio.widgets(next,all)}
  ${teacherToolbar(anchor,groups)}
  <div class="kt-print">${esc(view.name)} · ${esc(view.organization)}${teacherGroup?' · '+esc(groups.find(([id])=>id===teacherGroup)[1]):''}</div>
  ${Studio.month(anchor,teacherGroup)}
  ${week?list.length?grid()+`<div class="kt-narrow">${cols.map(daily).join('')}</div>`:noLessons:daily(Number(day))}
  ${list.length?`<div class="kt-foot"><span>${countText(list.length)}</span>${clear||`<small>${text('Толығырақ көру үшін сабақты таңдаңыз.|Нажмите на пару, чтобы открыть подробности.|Select a class to see details.')}</small>`}</div>`:''}
 </section>`
 teacherMinute=tClock()
 teacherDate=new Date().toDateString()
}
function teacherEvents(k,id){
 if(view?.role!=='teacher')return false
 if(k==='teacherProfile'){teacherProfile();return true}
 if(k==='teacherPrint'){window.print();return true}
 if(k==='lessonInfo'){teacherInfo(id);return true}
 if(k==='day'){
  teacherMode='day';day=id
 }else if(k==='teacherMode'){
  teacherMode=id
  if(id==='day'&&day==='all')day=dayIndex(view.today)
 }else if(k==='week'){
  weekDate=id==='today'?'':KesteAI.shift(teacherWeek(),id==='prev'?-7:7)
  if(id==='today')day=dayIndex(view.today)
 }else if(k==='jumpClass'){
  const next=currentClass()
  if(!next)return true
  teacherGroup='';teacherMode='day';weekDate=next.stamp;day=dayIndex(weekDate)
  draw()
  const b=Array.from(main.querySelectorAll('.kt-agenda .kt-lesson')).find(el=>el.dataset.action==='lessonInfo:'+next.lesson.id)
  b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest'})
  return true
 }else if(k==='clearGroup'){teacherGroup=''}
 else return false
 draw()
 return true
}
setInterval(()=>{
 if(view?.role!=='teacher'||document.hidden||modal.open||document.querySelector('.k-ai[open]'))return
 if(teacherDate!==new Date().toDateString()){
  pullSchedule().catch(()=>{})
  return
 }
 if(teacherMinute!==tClock()&&!document.activeElement?.matches('input,select')){
  const focused=main.contains(document.activeElement)?document.activeElement.dataset.action:null
  renderTeacher();selector()
  Studio.paint()
  icons()
  if(focused)Array.from(main.querySelectorAll('[data-action]')).find(b=>b.dataset.action===focused&&b.getClientRects().length)?.focus({preventScroll:true})
 }
},15000)

function timetable(){
 if(view.role==='teacher')return renderTeacher()
 const anchor=KesteAI.monday(weekDate||view.today)
 const end=KesteAI.shift(anchor,6)
 const dateText=stamp=>KesteAI.dateLabel(stamp,lang)
 const calendar=KesteAI.week(view,anchor)
 const palette=new Map([...new Set(view.lessons.map(l=>l.subjects))].map((name,i)=>[name,i%4]))
 const visible=calendar.filter(l=>day==='all'||String(l.day)===day)
 const row=l=>{
  return `<article class="${l.id===recent?.row?.id?'updated':''}"><time>${esc(l.slots)}</time><div data-course="${esc(l.subjects)}" class="subject c${palette.get(l.subjects)}"><b>${esc(l.subjects)}</b><small>${ic('user-round')}${esc(l.teachers)}</small></div>
  <div class="room">${ic('map-pin')}${esc(l.rooms)}${l.coverDate?' · '+text('Алмастыру|Замена|Cover'):''}</div></article>`
 }
 main.innerHTML=`<div class="board"><aside class="profile">
 <div class="profile-top"><div class="symbol">${ic('graduation-cap')}</div><span>${text(userLabels[view.role])}</span></div>
 <h2>${esc(view.name)}</h2><p>@${esc(view.username)}</p>
 <div class="info">${ic('landmark')}<div><b>${esc(view.organization)}</b><small>${esc(view.city)}</small></div></div>
 <div class="ai-tools">${workloadButton()}${Studio.trigger(true)}</div>
 <div class="info">${ic('book-open')}<div><b>${esc(view.group.program)}</b><small>${esc(view.group.faculty)}</small></div></div></aside>
 <section class="schedule"><div class="between"><h1>${text('Менің кестем|Моё расписание|My schedule')}</h1>${syncBadge(lang,linkState)}</div>
 <div class="phone-group">${ic('graduation-cap')}<b>${esc(view.name)}</b><span>${esc(view.organization)}</span></div>${changeCard()}
 ${Studio.widgets(currentClass(),calendar)}
 <div class="ai-week">${button('week:prev',ic('chevron-left')+'<span class="ai-sr">'+text('Алдыңғы апта|Предыдущая неделя|Previous week')+'</span>')}<button type="button" data-action="week:today">${dateText(anchor)} – ${dateText(end)}</button>${button('week:next',ic('chevron-right')+'<span class="ai-sr">'+text('Келесі апта|Следующая неделя|Next week')+'</span>')}</div>
 <div class="week">${['Апта|Неделя|Week',...abbr].map((s,i)=>{
  const k=i?String(i-1):'all',date=i?tDate(anchor,i-1):''
  return `<button data-action="day:${k}" class="${day===k?'chosen':''}" aria-pressed="${day===k}" ${date===view.today?'aria-current="date"':''}>${text(s)}${date?`<b>${Number(date.slice(-2))}</b>`:''}</button>`
 }).join('')}</div>
 ${Studio.month(anchor)}
 ${Studio.studentTable(visible,row)}
 <div role="alert"></div>
 ${visible.length?days.map((s,i)=>{const a=visible.filter(l=>Number(l.day)===i);return a.length?`<section class="block"><h3>${text(s)}<span>${a.length}</span></h3>`+a.map(row).join('')+'</section>':''}).join(''):`<div class="empty">${ic('calendar-days')}<p>${text(!view.published?'Кесте жарияланбаған.|Расписание ещё не опубликовано.|Not published yet.':'Сабақ жоқ.|На выбранный период занятий нет.|No classes for this period.')}</p></div>`}</section></div>`
}
function draw(){
 header()
 if(view){Studio.sync();timetable();selector();Studio.paint()}
 else account()
 
 if(modal.open&&modal.querySelector('.kt-identity')){
  if(view.role==='teacher'&&!modal.querySelector('.phone-logout'))teacherProfile()
  else mobileProfile()
 }
 if(modal.open&&modal.querySelector('.kt-detail')){
  const id=modal.querySelector('.kt-detail').dataset.lesson
  if(KesteAI.week(view,teacherWeek()).some(l=>l.id===id))teacherInfo(id)
  else modal.close()
 }
 mobileNav()
 icons()
 document.querySelectorAll('[data-action="close"]').forEach(b=>b.ariaLabel=text(closeLabel))

}
function dialogHeading(title){
 return `<div class="between"><h2 id="dialog-title">${text(title)}</h2><button type="button" data-action="close" aria-label="${text(closeLabel)}" class="plain">${ic('x')}</button></div>`
}
// Public sample only. No sign-in, credentials, private database or API calls.
let view=null,day='all',recent=null
const linkState='demo',live=null
const storageKey=()=> 'keste-go.pages.v1.'+view.role
const switchRole='Рөлді ауыстыру|Сменить роль|Switch role'
const localOnly='Стиль осы браузерде сақталады.|Оформление сохраняется в этом браузере.|Appearance is saved in this browser.'
const syncBadge=()=>`<span class="sample-pill">${text('Демо|Демо|Demo')}</span>`
const changeCard=()=>''
const teacherPanel=()=>`<p class="local-note">${text(localOnly)}</p>`
const localDay=()=>{
 const d=new Date()
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function readStyle(){
 try{return JSON.parse(localStorage.getItem(storageKey()))||{revision:0,settings:{}}}
 catch{return {revision:0,settings:{}}}
}
async function action(name,p){
 const old=readStyle()
 if(name==='stylePhoto')return {photo:old.photo||''}
 if(name!=='saveStyle')throw Error('unavailable')
 if(p.revision!==old.revision)throw Error('stale')
 const style={revision:old.revision+1,settings:p.settings}
 const photo=p.settings.background==='photo'?p.photo||old.photo||'':''
 localStorage.setItem(storageKey(),JSON.stringify({...style,photo}))
 return {style}
}
function header(){
 document.documentElement.lang=['kk','ru','en'][lang]
 document.title='Keste Go · '+(view?text(userLabels[view.role]):text('Демо|Демо|Demo'))
 document.body.className=view?(view.role==='teacher'?'inside faculty-view':'inside'):'door'
 $('header').innerHTML=`<div class="top">${logo}<div class="row">${language()}${view?Studio.trigger()+`<button class="switch-role" data-action="logout" title="${text(switchRole)}" aria-label="${text(switchRole)}">${ic('arrow-left-right')}<span>${text(switchRole)}</span></button>`:''}</div></div>`
}
function account(){
 const card=(role,icon,name)=>`<button class="door-role" data-action="preview:${role}"><span>${ic(icon)}</span><div><b>${text(userLabels[role])}</b><small>${esc(name)}</small></div>${ic('arrow-up-right')}</button>`
 main.innerHTML=`<section class="door-intro">
 <div class="door-label"><i></i>Astana Polytechnic College · ${text('Демо|Демо|Demo')}</div>
 <h1>${text('Сабақ кестесі|Расписание занятий|Class schedule')}</h1>
 <p>${text('Кестені көру үшін рөлді таңдаңыз.|Выбери, чьё расписание посмотреть.|Choose a timetable to explore.')}</p>
 <div class="door-options">${card('student','graduation-cap',college.roster.groups[0].name)}${card('teacher','book-open',Object.values(college.roster.teachers)[0])}</div>
 <small class="door-note">${ic('info')}${text('Оқу үлгісі. Барлық деректер ойдан шығарылған.|Учебный пример. Все данные вымышлены.|This demo uses fictional data.')}</small>
 <a class="campus-link" href="./smartkeste/">${ic('landmark')} SmartKeste · ${text('Әкімшілік|Администрация|Administration')} ${ic('arrow-up-right')}</a>
 </section>
 <aside class="door-art"><div><span>Keste Go</span><b>${text('Бір апта. <br>Бүкіл кесте.|Вся неделя<br>перед глазами.|Your week<br>at a glance.')}</b></div></aside>`
}
function identities(role){
 return role==='teacher'?Object.entries(college.roster.teachers):college.roster.groups.map(g=>[g.id,g.name])
}
function preview(role,id){
 if(!['teacher','student'].includes(role))return
 const teacher=role==='teacher'
 const rows=identities(role)
 const [key,name]=rows.find(([k])=>k===id)||rows[0]
 const lessons=college.publicData.filter(l=>l[teacher?'teacherId':'groupId']===key)
 const today=localDay()
 view={role,name,key,username:'demo',organization:college.name,city:college.city,lessons,today,published:true,
  group:college.roster.groups.find(g=>g.id===key),requests:[],catalog:college.catalog}
 const {revision,settings}=readStyle()
 view.style={revision,settings}
 teacherGroup='';weekDate=''
 const daily=phone.matches&&lessons.some(l=>String(l.day)===dayIndex(today))
 day=daily?dayIndex(today):'all';teacherMode=daily?'day':'week'
 Studio.start();draw();window.scrollTo(0,0)
}
function selector(){
 const label=text(view.role==='teacher'?'Оқытушы|Преподаватель|Teacher':'Топ|Группа|Group')
 const host=main.querySelector('.kt-head,.schedule>.between')
 host.insertAdjacentHTML('afterend',`<label class="demo-picker">${ic(view.role==='teacher'?'book-open':'graduation-cap')}<span>${label}</span><select aria-label="${label}" name="person">${options(identities(view.role),view.key)}</select>${ic('chevron-down')}</label>`)
}
function overview(){
 const rows=KesteAI.week(view,teacherWeek()).filter(l=>!teacherGroup||tGroup(l)===teacherGroup)
 modal.innerHTML=dialogHeading('Апталық жүктеме|Нагрузка за неделю|Weekly workload')+
 `<p class="summary-week">${tStamp(teacherWeek())} – ${tStamp(tDate(teacherWeek(),6))} · ${text('Сабақ саны|Пар|Classes')} <b>${rows.length}</b></p>`+
 days.map((s,i)=>{
  const n=rows.filter(l=>+l.day===i).length
  return `<div class="summary-row"><span>${text(s)}</span><i style="--n:${n/5*100}%"></i><b>${n}</b></div>`
 }).join('')+`<p class="local-note">${text(localOnly)}</p>`
 icons();modal.showModal()
}
function signOut(){
 modal.close();modal.innerHTML='';Studio.dispose();view=null;teacherGroup=''
 draw();window.scrollTo(0,0)
}
function pullSchedule(){
 if(view){view.today=localDay();draw()}
 return Promise.resolve()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!b)return
 const [k,id]=b.dataset.action.split(':')
 if(k==='preview'){preview(id);return}
 if(k==='close'){modal.close();return}
 if(!view)return
 if(k==='logout'){signOut();return}
 if(k==='overview'){overview();return}
 if(k==='phoneProfile'){mobileProfile();return}
 if(k==='studio'){modal.close();Studio.open();return}
 if(k==='phoneDay'||k==='phoneWeek'){
  const today=k==='phoneDay'
  if(today){weekDate='';teacherGroup=''}
  teacherMode=today?'day':'week';day=today?dayIndex(view.today):'all'
  draw();window.scrollTo(0,0);return
 }
 if(k==='calendarDay'){weekDate=id;day=dayIndex(id);teacherMode='day';draw();return}
 if(k==='jumpClass'&&view.role==='student'){
  const next=currentClass()
  if(next){weekDate=next.stamp;day=dayIndex(weekDate);draw()}
  return
 }
 if(teacherEvents(k,id))return
 if(k==='week'){weekDate=id==='today'?'':KesteAI.shift(teacherWeek(),id==='prev'?-7:7);day='all';draw()}
 if(k==='day'){day=id;draw()}
})
document.addEventListener('change',e=>{
 const {name,value}=e.target
 if(name==='lang'){lang=Number(value);try{localStorage.setItem('keste.pages.lang',value)}catch{}draw()}
 if(!view)return
 if(name==='person')preview(view.role,value)
 if(name==='teacherGroup'){teacherGroup=value;draw()}
 if(name==='teacherDate'&&value){weekDate=value;day=dayIndex(value);teacherMode='day';draw()}
})
function reloadDemo(){
 refreshRows()
 if(!view)return
 view.lessons=college.publicData.filter(l=>l[view.role==='teacher'?'teacherId':'groupId']===view.key)
 draw()
}
window.addEventListener('storage',e=>{if(e.key===changesKey||e.key===null)reloadDemo()})
window.addEventListener('pageshow',e=>{if(e.persisted)reloadDemo()})
phone.addEventListener('change',mobileNav)
draw()
const entryParams=new URLSearchParams(location.search)
if(entryParams.has('role')){
 preview(entryParams.get('role'),entryParams.get('id'))
 if(view){day='all';teacherMode='week';draw()}
 history.replaceState(null,'',location.pathname)
}
