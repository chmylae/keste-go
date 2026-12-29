
'use strict'
if(!portalMode){
const host=document.getElementById('campus-sk')
const q=s=>host.querySelector(s)
let lang=Number(localStorage.getItem('sk.locale')||0),db=null,key=null,record=null,page='home',parent='',busy=false
const t=s=>s.split('|')[lang]||s.split('|')[0]
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const uid=()=>crypto.randomUUID()
const icon=n=>n?`<i data-lucide="${n}" aria-hidden="true"></i>`:''
const icons=()=>window.lucide?.createIcons({attrs:{width:18,height:18}})
const btn=(id,label,c='',i='')=>`<button type="button" class="${c}" data-do="${esc(id)}">${icon(i)}${label}</button>`
const mark=`<svg width="34" height="32" viewBox="0 0 36 34" fill="none" aria-hidden="true"><path fill="#a8e6ff" d="M2 15 12 3h23L28 11H15l-4 4z"/><path fill="#fff" d="M34 19 24 31H1l7-8h13l4-4zM8 20l7-7h13l-7 7z"/></svg>`
const brand=`<div class="brand">${mark}SmartKeste</div>`
const create='Оқу орнын қосу|Добавить учебное заведение|Add an institution'
const login='Әкімші кіруі|Вход для администратора|Admin sign in'
const roles=['Әкімшілік|Администрация|Administration','Студент|Студент|Student','Оқытушы|Преподаватель|Teacher']
const desc=['Топтарды, пәндерді және жүктемені енгізіңіз. SmartKeste сабақ уақытын және кабинеттерді таңдайды.|Укажите группы, предметы и нагрузку. SmartKeste подберёт время и кабинеты для всей недели.|Add your groups, subjects and workload. SmartKeste finds times and rooms for the whole week.']
const orgName='Оқу орны|Учебное заведение|Institution'
const labels={
home:'Шолу|Обзор|Overview',buildings:'Корпустар|Корпуса|Buildings',rooms:'Кабинеттер|Кабинеты|Rooms',faculties:'Факультеттер|Факультеты|Faculties',programs:'Мамандықтар|Специальности|Programs',groups:'Топтар|Группы|Groups',teachers:'Оқытушылар|Преподаватели|Teachers',subjects:'Пәндер|Дисциплины|Subjects',slots:'Қоңыраулар|Время занятий|Class times',lessons:'Кесте|Расписание|Schedule',settings:'Баптаулар|Настройки|Settings'}
const symbols=['layout-dashboard','building-2','door-open','landmark','graduation-cap','users','contact','book-open','clock','calendar-days','settings']
labels.requests='Өтінімдер|Заявки|Requests'
symbols.push('inbox')
if(linked){labels.access='Қолжетімділік|Доступ|Access';symbols.push('shield-check')}
if(linked){labels.planner='Автокесте|Авторасписание|Auto-schedule';symbols.push('calendar-range')}
const types=['Колледж|Колледж|College','Университет|Университет|University','Институт|Институт|Institute','Басқа|Другое|Other']
const days=['Дүйсенбі|Понедельник|Monday','Сейсенбі|Вторник|Tuesday','Сәрсенбі|Среда|Wednesday','Бейсенбі|Четверг|Thursday','Жұма|Пятница|Friday','Сенбі|Суббота|Saturday','Жексенбі|Воскресенье|Sunday']
const addNames={buildings:'Корпус|Корпус|Building',rooms:'Кабинет|Кабинет|Room',faculties:'Факультет / бөлім|Факультет / отделение|Faculty / department',programs:'Мамандық|Специальность|Program',groups:'Топ|Группа|Group',teachers:roles[2],subjects:'Пән|Дисциплина|Subject',slots:'Сабақ уақыты|Время пары|Period',lessons:'Сабақ|Занятие|Class'}
const rel={rooms:['buildings'],programs:['faculties'],groups:['programs'],lessons:['groups','teachers','subjects','slots','rooms']}
const areaKeys=Object.keys(addNames)
const empty=()=>Object.fromEntries(areaKeys.map(k=>[k,[]]))
const all=()=>directory
const norm=x=>x.trim().toLowerCase().replace(/\s+/g,' ')
const idOf=(table,id)=>db[table].find(x=>x.id===id)
const labelOf=(k,id)=>idOf(k,id)?.name||''
const locationOf=r=>`${labelOf('buildings',r.buildings)} · ${r.name}`
const language=()=>btn('lang',['ҚАЗ','РУС','ENG'][lang],'locale','globe')
const local=linked?'Жергілікті сервер · SQLite|Локальный сервер · SQLite|Local server · SQLite':'Жергілікті демо · Деректер осы браузерде сақталады.|Локальное демо · Данные сохраняются в этом браузере.|Local demo · Data is stored in this browser.'
const edit='Өзгерту|Изменить|Edit',remove='Жою|Удалить|Delete',nameLabel='Атауы|Название|Name',saveLabel='Сақтау|Сохранить|Save'
const facultyLabel='Факультет / бөлім|Факультет / отделение|Faculty / department'
const encoder=new TextEncoder()
async function derive(password,salt){
 const base=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:new Uint8Array(salt),iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
function encode(buf){
 const bytes=new Uint8Array(buf)
 let s=''
 for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(s)
}
let dispatchFilter='all'
const dispatchTitle='Автодиспетчер|Автодиспетчер|Auto-dispatch'
const dispatchEnable='Автодиспетчерді қосу|Включить автодиспетчер|Enable auto-dispatch'
const dispatchDisable='Қолмен тексеру|Проверять вручную|Switch to manual review'
function dispatchConfig(next){
 const {days,limit}=next.weekPlan?.load?(record.dispatch||{}):(next.weekPlan||{})
 return {
  enabled:next.autoDispatch===true,
  days:days||[...new Set(['0','1','2','3','4',...next.lessons.map(x=>String(x.day))])],
  limit:Math.min(limit||next.slots.length,next.slots.length),
  sizes:Object.fromEntries(next.groups.map(g=>[g.id,Number(g.size)])),
  rooms:Object.fromEntries(next.rooms.map(r=>[r.id,{capacity:Number(r.capacity),type:r.type,building:r.buildings}]))
 }
}
function dispatchStatus(){
 const enabled=record.dispatch?.enabled===true
 const active=enabled&&autoMode()&&!!record.publicData?.length
 const status=t(!enabled?'Қолмен тексеру|Ручная проверка|Manual review':active?'Қосулы|Включён|Active':'Кестені күтуде|Ждёт публикации|Awaiting schedule')
 return {active,enabled,status}
}
function dispatchDialog(){
 const on=record.dispatch?.enabled===true
 const label=on?dispatchDisable:dispatchEnable
 const body=on?'Жаңа өтінімдерді өзіңіз қарайсыз. Бұрынғы шешімдер өзгермейді.|Новые заявки будут ждать вашего решения. Уже принятые решения останутся в силе.|You will review new requests. Existing decisions stay in place.':
 'Жаңа өтінімдер жарияланған апталық кестеге бірден қолданылады. Алмастыруға тек осы пәнді жүргізетін, келісім берген оқытушы тағайындалады. Бұрынғы өтінімдерді өзіңіз қараңыз.|Одобренные изменения сразу попадут в расписание на каждую неделю. На замену может выйти только согласившийся преподаватель того же предмета. Заявки, полученные до включения, останутся на ручной проверке.|Approved changes go live on the weekly timetable. Only consenting teachers of the same subject can cover classes. Earlier requests stay in manual review.'
 modal(t(label),note(body),'dispatch:'+(on?'disable':'enable'),label)
}
// The server cannot decrypt the admin draft. Merge only the approved fields
// from the current revision, then fold them into the next encrypted save.
function withDispatchEdits(next,r){
 if(!r.dispatchEdits||!Object.keys(r.dispatchEdits).length)return next
 const lessons=new Map(next.lessons.map(l=>[l.id,l]))
 for(const [id,e] of Object.entries(r.dispatchEdits)){
  const l=lessons.get(id)
  if(!l||!/^[0-6]$/.test(e.day)||!next.teachers.some(x=>x.id===e.teacherId)||
     !next.rooms.some(x=>x.id===e.rooms)||!next.slots.some(x=>x.id===e.slots))fail(messages.stale)
  l.day=e.day
  l.slots=e.slots
  l.rooms=e.rooms
  l.teachers=e.teacherId
 }
 if(!sameSchedule(publicRows(next),r.publicData))fail(messages.stale)
 const positions=new Map(next.slots.map((s,i)=>[s.id,i]))
 next.lessons.sort((a,b)=>a.day-b.day||positions.get(a.slots)-positions.get(b.slots))
 return next
}

async function persist(next,publicData=record.publicData,decision=null,password=null,autoPublish=autoMode(),transfers=null){
 if(linked&&db&&db!==next){
  const was=ScheduleAudit.audit(db)
  const gaps=ScheduleAudit.audit(next).gaps
  const gap=gaps.find(g=>g.slots.length>(was.gaps.find(v=>v.id===g.id&&v.day===g.day&&v.kind===g.kind)?.slots.length||0))
  if(gap){
   const target=next[gap.kind].find(x=>x.id===gap.id)
   throw Error(t('Терезе пайда болады|Появится окно|This creates a gap')+' · '+target.name+' · '+t(days[gap.day])+' · '+next.slots.find(x=>x.id===gap.slots[0]).name+'. '+t('Автокестені қолданыңыз.|Используйте «Авторасписание».|Use Auto-schedule.'))
  }
 }
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(next)))
 const catalog=publicData===record.publicData?(record.catalog||null):publicData?accessCatalog(next):null
 const roster={teachers:Object.fromEntries(next.teachers.map(o=>[o.id,o.name])),
  groups:next.groups.map(g=>{
    const p=next.programs.find(o=>o.id===g.programs)
    return {id:g.id,name:g.name,program:p.name,faculty:next.faculties.find(o=>o.id===p.faculties).name}
  })}
 const current={...record,roster,autoPublish,revision:uid(),name:next.name,type:next.type,city:next.city,iv:[...iv],data:encode(data),publicData,catalog}
 delete current.staff
 if(linked)current.dispatch=dispatchConfig(next)
 delete current.dispatchEdits
 const staff={}
 for(const teacher of next.teachers)if(teacher.code)staff[teacher.id]=await digestCode(teacher.code)
 const result=await rpc(password?'create':'save',{record:current,password,previous:record.revision,dispatchBase:record.revision,decision,staff,transfers})
 if(result.token)adminToken=result.token
 if(result.dateMoves)current.dateMoves=result.dateMoves
 record=current;db=next
 if(result.inbox)inbox=result.inbox
 else if(decision)inbox=inbox.map(x=>x.id===decision.id?{...x,status:decision.status}:x)
}
// Decorative illustration, shared by the entrance and the planner shortcut.
function calendarArt(){
 const gradient=(id,colors)=>`<linearGradient id="sk-${id}" x2=".6" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 return `<svg class="sk-art" viewBox="0 0 620 510" aria-hidden="true" fill="none">
 <defs>
 ${gradient('spine',['#938cff','#5456fc','#3533d7'])}
 ${gradient('rim',['#5863f7','#2a29b7','#151686','#5552d4'])}
 ${gradient('paper',['#fff','#fcfdff','#e2e6ff'])}
 ${gradient('edge',['#dcdefe','#adb6eb','#939fde'])}
 ${gradient('mint',['#91ffdc','#39d7b4','#11ae9c'])}
 ${gradient('ring',['#fffcff','#d9dcff','#fff','#b9bcf9'])}
 ${gradient('peach',['#ffdf9a','#ffae69','#f78156'])}
 <filter id="sk-soft" x="-60%" y="-60%" width="230%" height="240%"><feGaussianBlur stdDeviation="14"/></filter>
 <filter id="sk-shadow" x="-50%" y="-50%" width="220%" height="230%"><feDropShadow dx="3" dy="12" stdDeviation="11" flood-color="#27368f" flood-opacity=".22"/></filter>
 <path id="sk-shine" d="M0 -24 Q2 -2 21 0 Q2 2 0 24 Q-3 2 -21 0 Q-3 -2 0 -24"/>
 </defs>
 <ellipse cx="329" cy="455" rx="215" ry="20" fill="#3d3cc8" opacity=".17" filter="url(#sk-soft)"/>
 <g class="sk-book"><g transform="matrix(.99 -.15 .09 .99 83 106)">
 <rect x="8" y="12" width="400" height="332" rx="41" fill="url(#sk-rim)" filter="url(#sk-shadow)"/>
 <rect width="400" height="333" rx="40" fill="url(#sk-spine)" stroke="#ffffff66" stroke-width="2"/>
 <rect x="7" y="76" width="388" height="249" rx="36" fill="url(#sk-edge)"/>
 ${repeat(3,i=>`<path d="M9 ${276+4*i}q0 34 36 34h309q37 0 37 -36" transform="translate(0 ${4*i})" stroke="#f3f4ff" opacity=".65"/>`)}
 <path d="M0 84h400v179q0 41 -41 41H41Q0 304 0 263Z" fill="url(#sk-paper)"/>
 <path d="M2 84H398" stroke="#fff" stroke-width="3"/>
 ${repeat(4,i=>`<g transform="translate(${61+i*92} 35)">
 <circle r="16" fill="#26259d" stroke="#9699ff" stroke-width="2"/>
 <rect x="-10" y="-65" width="24" height="77" rx="12" fill="#242299" opacity=".7"/>
 <rect x="-13" y="-69" width="24" height="78" rx="12" fill="url(#sk-ring)"/>
 <path d="M-9 -53v43" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></g>`)}
 ${repeat(15,i=>`<rect x="${33+70*(i%5)}" y="${113+62*Math.floor(i/5)}" width="52" height="43" rx="11" fill="${i===6?'url(#sk-spine)':i===2?'url(#sk-peach)':i===8?'url(#sk-mint)':'#dfe5fb'}" stroke="#fff" stroke-width="2"/>`)}
 <path d="m119 196 7 7 14 -15" stroke="white" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
 </g></g>
 <g class="sk-tick"><g transform="translate(84 259) rotate(-16)" filter="url(#sk-shadow)">
 <rect x="-44" y="-38" width="90" height="90" rx="26" fill="#0f968d"/>
 <rect x="-46" y="-46" width="90" height="90" rx="26" fill="url(#sk-mint)" stroke="#9affe4" stroke-width="2"/>
 <path d="m-20 -1 14 15 27 -29" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g></g>
 <g transform="translate(463 349) rotate(12)" filter="url(#sk-shadow)">
 <circle cx="9" cy="6" r="110" fill="#db623e"/><circle r="110" fill="url(#sk-peach)" stroke="#ffdfac" stroke-width="2"/>
 <circle r="93" fill="#dc7453"/><circle cy="3" r="91" fill="url(#sk-paper)"/>
 ${repeat(12,i=>`<path transform="rotate(${i*30})" d="M0 -77v${i%3?5:10}" stroke="${i%3?'#bec4e4':'#545692'}" stroke-linecap="round" stroke-width="6"/>`)}
 <path d="M-36 -22 0 0 24 -51" stroke="#232460" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
 <circle r="11" fill="#ff9762" stroke="#fff" stroke-width="3"/></g>
 <use href="#sk-shine" x="541" y="132" fill="#605aff"/><use href="#sk-shine" x="78" y="394" fill="#ffab5c"/>
 <circle cx="580" cy="195" r="9" fill="url(#sk-mint)"/><circle cx="49" cy="102" r="12" fill="url(#sk-peach)"/>
 </svg>`
}
function render(){
 document.documentElement.lang=['kk','ru','en'][lang]
 document.title='SmartKeste · '+(db?db.name:t(roles[0]))
 if(db){workspace();return}
 const features=[
  ['calendar-range',labels.planner||labels.lessons,'Топтар мен оқытушыларға ортақ кесте|Единый план для групп и преподавателей|One timetable for groups and teachers'],
  ['door-open','Бос кабинеттер|Свободные кабинеты|Available rooms','Барлық корпустағы бос уақыт|Бронирование во всех корпусах|Room booking across all buildings'],
  ['arrow-left-right','Сабақты ауыстыру|Замены и переносы|Schedule changes','Уақыт пен кабинетті тексеру|Проверка времени и кабинетов|Time and room availability checks']
 ]
 host.innerHTML=`<div class="entrance">
 <div class="mast">${brand}<div>${language()}<span>${icon('graduation-cap')}${t('Студенттер мен оқытушыларға|Студентам и преподавателям|For students and teachers')}</span>${portalLink()}</div></div>
 <main class="welcome">
 <div class="intro"><div class="eyebrow">${icon('landmark')}${t('Әкімшілік порталы|Портал администрации|Administration portal')}</div>
 <h1>${t('Сабақ кестесі|Расписание|Timetables')}<br><em>${t('терезесіз|без окон|without gaps')}</em></h1>
 <p>${t(desc[0])}</p>
 <div class="start">${btn('login',t('Кабинетке кіру|Войти в кабинет|Sign in')+icon('arrow-right'),'sign-in')}
 ${btn('create',t(create),'enroll','plus')}</div></div>
 <div class="artwork">${calendarArt()}</div>
 </main>
 ${linked?`<div class="highlights">${features.map(([i,title,hint])=>`<div><span class="tile">${icon(i)}</span><div><strong>${t(title)}</strong><p>${t(hint)}</p></div></div>`).join('')}</div>`:''}
 </div>`
 icons()
}
const dlg=document.querySelector('dialog')
dlg.addEventListener('close',()=>{if(!dlg.open)dlg.replaceChildren()})
function close(){dlg.close();dlg.innerHTML=''}
function modal(title,body,form='',submit=saveLabel){
 dlg.innerHTML=`<div class="bar"><h2 id="modal-title">${esc(title)}</h2>${btn('close',icon('x'),'quiet')}</div>${form?`<form data-kind="${form}">${body}<div class="error" role="alert"></div><button type="submit" class="primary">${t(submit)} ${icon('arrow-right')}</button></form>`:`<div class="stack">${body}</div>`}`
 dlg.querySelector('.quiet').ariaLabel=t('Жабу|Закрыть|Close')
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0;icons()
}
const inp=(k,l,v='',type='text',extra='')=>`<label>${t(l)}<input name="${k}" value="${esc(v)}" type="${type}" required maxlength="120" ${extra}></label>`
const select=(k,l,arr,v)=>`<label>${t(l)}<select name="${k}" required>${arr.map(([id,s])=>`<option value="${esc(id)}" ${String(id)===String(v)?'selected':''}>${esc(s)}</option>`).join('')}</select></label>`
const options=arr=>arr.map((x,i)=>[i,t(x)])
const listOptions=arr=>arr.map(o=>[o.id,o.name])
const note=s=>`<p class="note">${t(s)}</p>`
const info=(o={})=>select('type','Түрі|Тип учреждения|Type',options(types),o.type)+inp('name',orgName,o.name,'text','placeholder="Astana Polytechnic College"')+inp('city','Қала|Город|City',o.city)
async function enter(createNew){
 directory=await rpc('list')
 const items=all()
 if(!createNew&&!items.length)return modal(t(login),note('Алдымен оқу орнын қосыңыз.|В этом браузере ещё нет учебных заведений.|Create an institution in this browser first.')+btn('create',t(create),'primary','plus'))
 modal(t(createNew?create:login),note(createNew?'Оқу орнының ресми өкілі үшін.|Для представителя колледжа или университета.|For an institution representative.':'Оқу орнын таңдап, құпиясөзді енгізіңіз.|Выберите своё учреждение и введите пароль администратора.|Choose your institution and enter the administrator password.')+(createNew?info():select('id',orgName,items.map(o=>[o.id,o.name+' · '+o.city])))+inp('password','Әкімші құпиясөзі|Пароль администратора|Admin password','','password',`minlength="8" autocomplete="${createNew?'new-password':'current-password'}"`)+(createNew?note('Кемінде 8 таңбадан тұратын бөлек құпиясөзді қолданыңыз. Оны қалпына келтіру мүмкін емес.|Используйте отдельный пароль от 8 символов. Восстановить его нельзя.|Use a unique password of at least 8 characters. There is no password recovery.'):btn('create',t(create),'link','plus')),createNew?'create':'login',createNew?'Кабинет ашу|Создать кабинет|Create workspace':'Кіру|Войти|Sign in')
}
let directory=[],adminToken='',inbox=[]
async function rpc(action,args={}){
 const token=adminToken
 try{return await exchange(action,{org:record?.id,token,...args},lang)}
 catch(e){if(e.code==='session'&&token===adminToken&&db)signOut();throw e}
}
const joinUrl=()=>campusUrl
const portalLink=()=>`<a class="campus-link" target="_blank" rel="noopener" href="${joinUrl()}">${linked?'Keste Go':'Campus'} ${icon('arrow-up-right')}</a>`
const accessTitle='Қолжетімділікті басқару|Управление доступом|Manage access'
const give='Шақыру жасау|Создать приглашение|Create invitation'
const cancelInvite='Шақыруды жою|Отозвать приглашение|Cancel invitation'
const disableAccount='Кіруді тоқтату|Отключить доступ|Disable access'
const inviteHint='Әр адамға жеке код беріңіз. Код 48 сағат ішінде бір рет қолданылады.|Выдайте отдельный код каждому человеку. Он действует 48 часов и подходит для одной регистрации.|Give each person a different code. It works once and expires in 48 hours.'
const roleText=r=>t(roles[r==='teacher'?2:1])
const inviteRef=x=>'№ '+x.id.slice(0,7).toUpperCase()
const fmtExpiry=x=>new Date(x.expires*1000).toLocaleString(['kk-KZ','ru-RU','en-GB'][lang],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
let accessList=null,accessTab='accounts',lastActive=Date.now()
async function loadAccess(){
 const token=adminToken
 const result=await rpc('access')
 if(token!==adminToken||!db)return
 accessList=result
 if(page==='access'){
   const filter=q('.lookup input')?.value
   workspace()
   const input=q('.lookup input')
   if(input&&filter){input.value=filter;input.dispatchEvent(new Event('input',{bubbles:true}))}
 }
}
function accessPage(){
 if(!accessList)return `<p role="status">${t('Жүктелуде…|Загрузка…|Loading…')}</p>`
 const people=accessTab==='accounts'
 const entries=accessList[accessTab]
 const list=entries.map(x=>{
  const active=x.status==='active'
  const status=people?(active?'Белсенді|Активен|Active':'Өшірілген|Отключён|Disabled'):'Күтілуде|Ожидает|Pending'
  return `<article class="entry person"><div class="lead-icon ${x.role}">${icon(x.role==='student'?'graduation-cap':'book-open')}</div><div class="data"><b>${esc(people?x.username:x.name)}</b><small>${roleText(x.role)} · ${people?esc(x.name):inviteRef(x)+' · '+t('Мерзімі|До|Until')+' '+esc(fmtExpiry(x))}</small></div>
  ${people&&active&&x.role==='teacher'&&x.available?'<span class="dp-tag approved">'+icon('user-round-check')+t('Алмастыруға дайын|Готов к замене|Available for cover')+'</span>':''}
  <span class="status ${people?x.status:'waiting'}">${t(status)}</span>
  ${!people||active?btn('revoke:'+x.id,t(people?'Өшіру|Отключить|Disable':'Жою|Отозвать|Revoke'),'secondary danger'):''}</article>`
 }).join('')
 return `<section class="access-head"><div><h1>${t(accessTitle)}</h1>${note(inviteHint)}</div>${btn('invite',t(give),'primary','user-plus')}</section>
 <div class="panel people"><div class="bar tabline">${['accounts','invites'].map((key,i)=>btn('tab:'+key,t(i?'Шақырулар|Приглашения|Invitations':'Аккаунттар|Аккаунты|Accounts')+' <span>'+accessList[key].length+'</span>',key===accessTab?'selected':'')).join('')}
 ${btn('reload',icon('refresh-cw')+`<span>${t('Жаңарту|Обновить|Refresh')}</span>`,'quiet')}</div>
 ${list?`<div class="lookup">${icon('search')}<input type="search" autocomplete="off" aria-label="${t('Іздеу|Поиск|Search')}" placeholder="${t(people?'Логин, топ немесе оқытушы|Логин, группа или преподаватель|Username, group or teacher':'Топ, оқытушы немесе шақыру нөмірі|Группа, преподаватель или номер приглашения|Group, teacher or invitation number')}"></div><p hidden class="nothing" role="status">${t('Ештеңе табылмады|Нет совпадений|No matches')}</p>`:''}
 ${list||`<div class="empty">${icon(people?'users':'mail-open')}<h2>${t(people?'Әзірше аккаунт жоқ|Пока нет аккаунтов|No accounts yet':'Белсенді шақыру жоқ|Нет активных приглашений|No active invitations')}</h2>${note(people?'Тіркелгендер осында көрсетіледі.|После регистрации пользователи появятся здесь.|Registered users appear here.':'Қолданылған кодтар тізімнен жойылады.|После регистрации код исчезает из списка.|Codes disappear once used.')}</div>`}</div>`
}
document.addEventListener('input',e=>{
 if(!e.target.matches('.lookup input'))return
 const query=norm(e.target.value)
 const entries=host.querySelectorAll('.person')
 for(const entry of entries)entry.hidden=!norm([...entry.querySelectorAll('b,small,.status')].map(el=>el.textContent).join(' ')).includes(query)
 q('.nothing').hidden=!!q('.person:not([hidden])')
})
function inviteForm(role='student',id=''){
 const choices=role==='teacher'?db.teachers:db.groups
 const picker=select('role','Кімді шақырасыз?|Кого приглашаем?|Who will join?',['student','teacher'].map(r=>[r,roleText(r)]),role)
 const targets=choices.map(o=>[role==='teacher'?o.id:o.name,role==='teacher'?o.name:o.name+' · '+labelOf('programs',o.programs)])
 const chosen=role==='teacher'?id:idOf('groups',id)?.name
 const prompt=role==='teacher'?'Оқытушыны таңдаңыз|Выберите преподавателя|Choose a teacher':'Топты таңдаңыз|Выберите группу|Choose a group'
 const noItems=role==='teacher'?'Алдымен оқытушыны қосыңыз.|Сначала добавьте преподавателя.|Add a teacher first.':'Алдымен топты қосыңыз.|Сначала добавьте группу.|Add a group first.'
 modal(t(give),picker+(choices.length?select('target',role==='teacher'?roles[2]:addNames.groups,[['',t(prompt)],...targets],chosen)+note(inviteHint):note(noItems)+btn('page:'+(role==='teacher'?'teachers':'groups'),t(role==='teacher'?labels.teachers:labels.groups),'secondary','plus')),'invite','Код жасау|Создать код|Generate code')
 if(!choices.length)dlg.querySelector('button[type=submit]').hidden=true
}
function showCode(item){
 const expires=esc(fmtExpiry(item))
 modal(t('Жеке шақыру|Личное приглашение|Personal invitation'),
 `<b>${roleText(item.role)} · ${esc(item.name)} · ${inviteRef(item)}</b><input readonly class="secret" aria-label="Keste Go" value="${esc(item.code)}">
 ${btn('copyCode',t('Кодты көшіру|Скопировать код|Copy code'),'primary','copy')}
 <small>${t('Бір рет қолданылады · Дейін|Одна регистрация · До|Single use · Until')} ${expires}</small>`+
 note('Код тек осы терезеде көрінеді. Оны алушыға жеке жіберіңіз. Ол Keste Go сайтында «Тіркелу» бөлімін таңдауы керек.|Код виден только сейчас. Передайте его лично получателю. Ему нужно открыть Keste Go и выбрать «Регистрация».|You will only see this code once. Give it privately to the intended recipient. They should choose Register on Keste Go.')+portalLink())
}
function confirmRevoke(id){
 const item=accessList[accessTab].find(x=>x.id===id)
 if(!item)return
 const person=accessTab==='accounts'
 modal(t(person?disableAccount:cancelInvite),`<b>${esc(person?item.username:item.name+' · '+inviteRef(item))} · ${roleText(item.role)}</b>`+
 note(person?'Барлық сеанстар аяқталады. Қайта тіркелуге жаңа код пен логин қажет.|Все сеансы пользователя завершатся. Для повторной регистрации понадобятся новый код и новый логин.|All sessions will end. To register again, the user will need a new code and username.':'Бұл кодты қолдану мүмкін болмайды.|Зарегистрироваться с этим кодом больше не получится.|This code will no longer work.'),'revoke:'+(person?'account':'invite')+':'+id,person?disableAccount:cancelInvite)
}
function signOut(){
 if(linked)RoomBoard.close()
 if(linked)KesteAI.dispose()
 planner?.reset()
 live?.stop();live=null;deferred=false;linkState='waiting';lessonQuery='';scheduleDay=scheduleGroup=''
 if(adminToken)rpc('logout').catch(()=>{})
 adminToken='';inbox=[];directory=[];accessList=null;accessTab='accounts'
 dispatchFilter='all'
 key=record=db=null;page='home';parent='';previewGroup='';previewDay=null
 close();render();window.scrollTo(0,0)
}
function checkIdle(e){
 if(!db||busy)return
 if(Date.now()-lastActive>15*60*1000){signOut();return}
 if(e)lastActive=Date.now()
}
for(const k of ['keydown','pointerdown','wheel'])document.addEventListener(k,checkIdle,{passive:true,capture:true})
setInterval(checkIdle,5000)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('focus',()=>{checkIdle();if(db&&page==='access'&&!dlg.open)loadAccess().catch(()=>{})})

let live=null,linkState='waiting',deferred=false,flashTimer
let lessonQuery=''
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function sameLesson(a,b){
 if(!a||!b)return false
 return ['id','day','groups','subjects','teacherId','teachers','rooms','roomId','slots','slotId','faculty','program'].every(k=>a[k]===b[k])
  &&(!a.groupId||!b.groupId||a.groupId===b.groupId)
}
function sameSchedule(a,b){
 if(!a||!b||a.length!==b.length)return false
 const current=new Map(b.map(l=>[l.id,l]))
 return a.every(l=>sameLesson(l,current.get(l.id)))
}
// Preserve old unpublished changes on migration. Fresh institutions start live.
function autoMode(){
 if(!linked)return false
 if(record.autoPublish!==undefined)return record.autoPublish
 if(!db||!db.lessons.length&&!record.publicData?.length)return true
 return sameSchedule(publicRows(db),record.publicData)
}
function publication(){
 const on=autoMode()
 const draft=record.publicData!==null&& !on
 const title=on?'Автожариялау қосулы|Автопубликация включена|Auto-publish is on':draft?'Жарияланбаған өзгерістер|Есть неопубликованные правки|Unpublished changes':'Кесте жасырылған|Расписание скрыто|Schedule hidden'
 const detail=on?'Сақталған өзгерістер Keste Go сайтында бірден көрінеді.|После сохранения изменения сразу видны в Keste Go.|Saved changes go live on Keste Go automatically.':draft?'Бұрынғы кесте көрсетіледі. Өзгерістерді жариялап, автожариялауды қосыңыз.|В Keste Go видна предыдущая версия. Опубликуйте правки, чтобы включить автообновление.|Keste Go still shows the previous version. Publish to enable automatic updates.':'Өзгерістер жоба ретінде сақталады.|Правки сохраняются в черновике. В Keste Go расписание скрыто.|Edits stay in your draft. The schedule is hidden in Keste Go.'
 return `<div class="publish-state ${on?'on':'paused'}"><span>${icon(on?'radio':'eye-off')}</span><div><b>${t(title)}</b>${note(detail)}</div>
 ${on||draft?btn('withdraw',t('Жасыру|Скрыть|Hide'),'secondary','eye-off'):''}
 ${on?'':btn('publish',t('Жариялау|Опубликовать|Publish'),'primary','send')}</div>`
}
function flash(msg){
 let toast=q('.saved')
 if(!toast){toast=document.createElement('div');toast.className='saved';toast.setAttribute('role','status');host.append(toast)}
 toast.textContent=msg
 clearTimeout(flashTimer);flashTimer=setTimeout(()=>toast.remove(),4200)
}
function setLink(value){
 if(linkState===value)return
 linkState=value
 const status=q('.sync-badge')
 if(status)status.outerHTML=syncBadge(lang,value)
}
async function decodeRecord(r,secret){
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(r.iv)},secret,Uint8Array.from(atob(r.data),c=>c.charCodeAt(0)))
 return withDispatchEdits(JSON.parse(new TextDecoder().decode(raw)),r)
}
async function syncAdmin(){
 if(!db)return
 RoomBoard.refresh()
 if(busy||dlg.open){deferred=true;return}
 const previous=record
 const latest=await rpc('sync',{revision:previous.revision})
 if(!db||record!==previous)return
 const next=latest.record?await decodeRecord(latest.record,key):null
 if(!db||record!==previous)return
 if(busy||dlg.open){deferred=true;return}
 const more=latest.inbox.some(x=>x.status==='pending'&&!inbox.some(y=>y.id===x.id))
 const autoDecision=latest.inbox.find(x=>x.auto&&x.status!=='pending'&&!inbox.some(y=>y.id===x.id))
 const requestsChanged=!equal(inbox,latest.inbox)
 const peopleChanged=!equal(accessList,latest.access)
 inbox=latest.inbox
 if(page==='access')accessList=latest.access
 if(next){
  record=latest.record;db=next
  if(parent&&!db[rel[page]?.[0]]?.some(x=>x.id===parent))parent=''
 }
 if(next||page==='requests'&&requestsChanged||page==='access'&&peopleChanged){
  const input=q('.lookup input'),focused=input===document.activeElement,search=input?.value
  const pos=input?.selectionStart
  render()
  if(input&&q('.lookup input')){
   const current=q('.lookup input')
   current.value=search
   current.dispatchEvent(new Event('input',{bubbles:true}))
   if(focused){current.focus({preventScroll:true});current.setSelectionRange(pos,pos)}
  }
 }else if(requestsChanged)updateCount()
 if(autoDecision)flash(t(dispatchTitle)+' · '+t(decisionLabels[autoDecision.status])+' · '+autoDecision.before.groups)
 else if(more)flash(t('Ауыстыру туралы жаңа өтінім|Новая заявка на перенос занятия|New class change request'))
 else if(next)flash(t('Деректер басқа терезеде жаңартылды|Изменения из другого окна загружены|Changes from another window loaded'))
}
function startLive(){
 live?.stop()
 if(!linked)return
 deferred=false
 live=followChanges({org:record.id,token:adminToken},syncAdmin,()=>{if(db)signOut()},setLink)
}
function catchUp(){
 if(!busy&&!dlg.open&&deferred){
  deferred=false;live?.refresh()
 }
}
dlg.addEventListener('close',catchUp)
let scheduleDay='',scheduleGroup=''
function lessonSearch(){
 const caption=t('Топ, пән, оқытушы немесе кабинет|Группа, предмет, преподаватель или кабинет|Group, subject, teacher or room')
 if(!idOf('groups',scheduleGroup))scheduleGroup=''
 const options=(items,selected)=>items.map(([id,label])=>`<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(label)}</option>`).join('')
 const dayItems=[['',t('Барлық күндер|Все дни|All days')],...days.map((d,i)=>[String(i),t(d)])]
 const groupItems=[['',t('Барлық топтар|Все группы|All groups')],...db.groups.map(g=>[g.id,g.name])]
 return `<div class="lesson-filters">
 <div class="lookup schedule-search">${icon('search')}<input type="search" aria-label="${caption}" value="${esc(lessonQuery)}" placeholder="${caption}"><small></small></div>
 <select aria-label="${t('Күн|День|Day')}" name="scheduleDay">${options(dayItems,scheduleDay)}</select>
 <select aria-label="${t(addNames.groups)}" name="scheduleGroup">${options(groupItems,scheduleGroup)}</select>
 </div><p class="nothing" hidden>${t('Ештеңе табылмады|Нет совпадений|No matches')}</p>`
}
function lessonRow(o){
 return `<div><b>${esc(labelOf('slots',o.slots))}</b> <small>${t(days[o.day])}</small></div>
 <div><b>${esc(labelOf('subjects',o.subjects))}</b> <small>${esc(labelOf('teachers',o.teachers))}</small></div>
 <span>${esc(labelOf('groups',o.groups))}</span>
 <div class="lesson-room">${icon('map-pin')} ${esc(locationOf(idOf('rooms',o.rooms)))}</div>`
}
function filterLessons(){
 const field=q('.schedule-search input')
 if(!field)return
 lessonQuery=field.value
 const words=norm(lessonQuery).split(' ')
 let matches=0
 for(const row of host.querySelectorAll('.entry')){
  const cell=row.querySelector('.lesson-row')
  const content=norm(cell.textContent)
  row.hidden=!!((scheduleDay&&cell.dataset.day!==scheduleDay)||(scheduleGroup&&cell.dataset.group!==scheduleGroup)||!words.every(w=>content.includes(w)))
  if(!row.hidden)matches++
 }
 q('.schedule-search small').textContent=matches+' / '+db.lessons.length
 q('.nothing').hidden=matches>0
}
document.addEventListener('input',e=>{if(e.target.matches('.schedule-search input'))filterLessons()})

function publicRows(source){
 const get=(k,id)=>source[k].find(o=>o.id===id)
 const name=(k,id)=>get(k,id).name
 return source.lessons.map(o=>{
  const program=get('programs',get('groups',o.groups).programs)
  const room=get('rooms',o.rooms)
  return {id:o.id,groupId:o.groups,teacherId:o.teachers,roomId:o.rooms,slotId:o.slots,
   faculty:name('faculties',program.faculties),program:program.name,day:o.day,
   groups:name('groups',o.groups),subjects:name('subjects',o.subjects),
   teachers:name('teachers',o.teachers),rooms:name('buildings',room.buildings)+' · '+room.name,slots:name('slots',o.slots)}
 })
}
function accessCatalog(source){
 return {rooms:source.rooms.map(o=>({id:o.id,name:source.buildings.find(b=>b.id===o.buildings).name+' · '+o.name})),slots:source.slots.map(o=>({id:o.id,name:o.name}))}
}
async function refreshInbox(){
 if(!record||!db)return
 const r=record
 const items=await rpc('inbox')
 if(r!==record||JSON.stringify(inbox)===JSON.stringify(items))return
 inbox=items
 if(page==='requests'&&!dlg.open)workspace()
 updateCount()
}
function updateCount(){
 const count=inbox.filter(x=>x.status==='pending').length
 host.querySelectorAll('[data-do="page:requests"]').forEach(b=>{
  b.querySelector('sup')?.remove()
  if(count)b.insertAdjacentHTML('beforeend',`<sup>${count}</sup>`)
 })
}
function requestsPage(){
 const catalog=accessCatalog(db)
 const when=x=>x.created?new Date(x.created*1000).toLocaleString(['kk-KZ','ru-RU','en-GB'][lang],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''
 const place=(v,labels)=>esc(DispatchUI.place(v,catalog,lang,labels))
 const byAuto=x=>x.auto&&x.code!=='metadata'&&['approved','rejected'].includes(x.status)
 const filters={
  all:[t('Барлығы|Все|All'),inbox],
  auto:[t('Автоматты|Автоматически|Automatic'),inbox.filter(byAuto)],
  pending:[t('Тексеру керек|На проверке|Pending'),inbox.filter(x=>x.status==='pending')],
  rejected:[t('Қабылданбады|Отказы|Declined'),inbox.filter(x=>x.status==='rejected')],
  cover:[t('Алмастыру|Замены|Cover'),inbox.filter(x=>x.substitute)]
 }
 const rows=filters[dispatchFilter][1]
 const entry=x=>{
  const pending=x.status==='pending'
  const result=x.applied||x.changes
  const before=(x.targetDate?esc(x.date)+' · ':'')+place(x.before,x.before)
  const decision=byAuto(x)?t(dispatchTitle):pending?'':t('Әкімші шешімі|Решение администратора|Administrator decision')
  const desc=byAuto(x)||pending?DispatchUI.reason(x.code,lang):''
  const sub=x.substitute
  const suggest=x.status==='rejected'&&x.alternatives?.length
  const actions=pending?(sub?'':btn('approve:'+x.id,t('Бекіту|Одобрить|Approve'),'primary','check'))+btn('reject:'+x.id,t('Қабылдамау|Отклонить|Decline'),'secondary'):''
  return `<article class="dp-entry">
    <div class="dp-line"><b>${esc(x.before.subjects)} · ${esc(x.before.groups)}</b><span class="dp-tag ${esc(x.status)}">${icon(pending?'clock-3':x.status==='approved'?'check':'minus')}${t(decisionLabels[x.status])}</span></div>
    <div class="dp-meta">${esc(x.before.teachers)}${x.date?' · '+esc(x.date):''}${sub?' · '+t('Алмастыру|Замена|Cover'):''}${when(x)?' · '+esc(when(x)):''}</div>
    <div class="dp-path">${sub?`<span>${before}</span>${x.substituteName?icon('user-round-check')+'<strong>'+esc(x.substituteName)+'</strong>':''}`:`<span>${before}</span>${icon('arrow-right')}<strong>${x.targetDate?esc(x.targetDate)+' · ':''}${place(result,x.appliedLabels||x.changeLabels)}</strong>`}</div>
    ${x.code==='adjusted'?`<div class="dp-meta">${t('Бастапқы өтініш|Запрошено|Requested')} · ${place(x.changes,x.changeLabels)}</div>`:''}
    ${x.swapBefore?`<div class="dp-path"><span>${esc(x.swapBefore.subjects)} · ${x.targetDate?esc(x.targetDate)+' · ':''}${esc(x.swapBefore.slots)}</span>${icon('arrow-right')}<strong>${x.targetDate?esc(x.date)+' · ':''}${esc(x.swapLabels.slots)} · ${esc(x.swapLabels.rooms)}</strong></div>`:''}
    <p>${esc(x.reason)}</p>
    ${desc||decision?`<div class="dp-explain">${icon(byAuto(x)?'workflow':'user-round')}<div>${decision?`<b>${decision}</b>`:''}${desc?' '+esc(desc):''}</div></div>`:''}
    ${suggest?`<details><summary>${t('Ұсынылған нұсқалар|Предложенные варианты|Suggested options')} · ${suggest}</summary>${x.alternatives.map(o=>`<div>${place(o)}</div>`).join('')}</details>`:''}
    ${actions?`<div class="ops">${actions}</div>`:''}</article>`
 }
 const {active,enabled,status}=dispatchStatus()
 const audit=linked?ScheduleAudit.audit(db):null
 const gaps=audit?.teacherGaps+audit?.groupGaps
 const intro=active?'Жүйе кестені, бос уақыт пен аудитория сыйымдылығын тексереді. Жаңа терезе болмаса, өзгеріс Keste Go сайтында бірден көрінеді.|Система проверяет занятость, вместимость аудиторий и окна у групп и преподавателей. Одобренные изменения сразу видны в Keste Go.|The system checks availability, capacity and gaps for groups and teachers. Approved changes go live in Keste Go.':
  enabled?'Кестені жариялаған соң өтінімдер автоматты түрде тексеріледі.|Опубликуйте расписание, чтобы запустить автоматическую проверку заявок.|Publish a timetable to start automatic checks.':
  'Өтінімдерді өзіңіз қарайсыз. Автодиспетчер бос уақыт пен кабинеттерді тексеріп, алмастыратын оқытушыны таңдай алады.|Заявки ждут вашего решения. Автодиспетчер может проверять переносы, подбирать кабинеты и искать преподавателей на замену.|You review requests. Enable auto-dispatch to check changes, find rooms and assign cover teachers.'
 const counts=[
  ['circle-check',t('Бекітілді|Одобрено|Approved'),inbox.filter(x=>x.status==='approved').length],
  ['circle-x',t('Қабылданбады|Отклонено|Declined'),filters.rejected[1].length],
  ['clock',t('Тексеру керек|На проверке|Pending'),filters.pending[1].length]
 ]
 const head=linked?`<section class="dp-hero ${active?'on':''}">
   <div class="dp-line"><span class="dp-state">${icon('workflow')}${status}</span>${btn('dispatch',t(enabled?dispatchDisable:dispatchEnable),'dp-switch',enabled?'pause':'play')}</div>
   <h1>${t(dispatchTitle)}</h1><p>${t(intro)}</p>
   <div class="dp-counts">${counts.map(([i,label,n])=>`<div><strong>${n}</strong><span>${icon(i)}${label}</span></div>`).join('')}</div>
  </section>
  <div class="ai-tools">${KesteAI.shortcut(t,icon,'risk')}${active?KesteAI.shortcut(t,icon,'balance'):''}</div>
  ${db.lessons.length?`<div class="dp-audit ${gaps?'warn':''}"><span>${icon(gaps?'circle-alert':'shield-check')}${gaps?t('Қазіргі кестедегі терезелер|Окна в текущем расписании|Gaps in current timetable')+' · '+t(labels.groups)+' '+audit.groupGaps+' · '+t(labels.teachers)+' '+audit.teacherGaps:t('Топтар мен оқытушыларда терезе жоқ|У групп и преподавателей нет окон|No gaps for groups or teachers')}</span>${gaps?btn('dpRepair',t('Терезесіз есептеу|Рассчитать без окон|Solve without gaps'),'','wand-sparkles'):btn('page:planner',t(labels.planner),'','arrow-up-right')}</div>`:''}`:''
 const empty=inbox.length?t('Бұл сүзгі бойынша өтінім жоқ|Нет заявок по этому фильтру|No requests match this filter'):t('Оқытушылардың өтінімдері осында көрсетіледі|Здесь появятся заявки преподавателей из Keste Go|Teacher requests from Keste Go will appear here')
 return `<div class="dp">${head}<section class="panel dp-log">
  <div class="bar"><h2>${t('Өтінімдер журналы|Журнал заявок|Request history')}</h2>${btn('refresh',t('Жаңарту|Обновить|Refresh'),'secondary','refresh-cw')}</div>
  <div class="dp-filters">${Object.entries(filters).map(([id,[title,items]])=>`<button type="button" data-do="dpFilter:${id}" aria-pressed="${dispatchFilter===id}">${title}<span>${items.length}</span></button>`).join('')}</div>
  ${rows.map(entry).join('')||`<div class="dp-none">${icon('inbox')}${empty}</div>`}</section></div>`
}
async function decide(id,approve){
 const x=inbox.find(o=>o.id===id&&o.status==='pending')
 if(!x||approve&&x.substitute)fail(messages.stale)
 const decision={id,status:approve?'approved':'rejected'}
 if(!approve||x.targetDate)return persist(db,record.publicData,decision)
 const item=record.publicData?.find(o=>o.id===x.lesson)
 if(!record.publicData)fail('Кестені алдымен жариялаңыз|Расписание скрыто. Сначала опубликуйте его.|Publish the hidden schedule first.')
 if(!sameLesson(item,x.before))fail(messages.stale)
 if(!sameSchedule(publicRows(db),record.publicData))
  fail('Жобаны алдымен жариялаңыз|Сначала опубликуйте текущий черновик расписания|Publish the current draft first')
 const next=structuredClone(db)
 const lesson=next.lessons.find(o=>o.id===x.lesson)
 const room=idOf('rooms',x.changes.rooms)
 if(!room||!idOf('slots',x.changes.slots))fail(messages.stale)
 Object.assign(lesson,x.changes)
 if(x.swapBefore){
  const partner=next.lessons.find(o=>o.id===x.swapBefore.id)
  if(!partner||!sameLesson(record.publicData.find(o=>o.id===partner.id),x.swapBefore))fail(messages.stale)
  Object.assign(partner,x.swapChanges)
  validate(next,'lessons',partner)
  if(+idOf('groups',partner.groups).size>+idOf('rooms',partner.rooms).capacity)fail(messages.stale)
 }
 validate(next,'lessons',lesson)
 if(+idOf('groups',lesson.groups).size>+room.capacity)fail('Орын жеткіліксіз|Не хватает мест в аудитории|Room capacity exceeded')
 next.lessons.sort((a,b)=>a.day-b.day||labelOf('slots',a.slots).localeCompare(labelOf('slots',b.slots)))
 await persist(next,publicRows(next),decision)
}

if(!linked)setInterval(()=>{if(db&&!busy&&!document.hidden)refreshInbox().catch(()=>{})},4500)
const addButton=k=>btn('new:'+k,t(addNames[k]),'primary','plus')
const roomTypes=['Аудитория|Аудитория|Classroom','Компьютерлік сынып|Компьютерный класс|Computer lab','Зертхана|Лаборатория|Lab','Спортзал|Спортзал|Gym','Басқа|Другое|Other']
const dayShort=['Дс|Пн|Mon','Сс|Вт|Tue','Ср|Ср|Wed','Бс|Чт|Thu','Жм|Пт|Fri','Сб|Сб|Sat','Жс|Вс|Sun']
let previewGroup='',previewDay=null
let boardDate='',boardWeekly=false,boardSelection='',dropPlan=null,fetchingDrop=false
const boardToday=()=>new Date(Date.now()+5*3600000).toISOString().slice(0,10)
const boardStamp=i=>KesteAI.shift(KesteAI.monday(boardDate||boardToday()),+i)
const weeklyTitle='Әр апта|Каждую неделю|Every week'
const datedTitle='Тек осы күндер|Только эти даты|These dates only'
const moveHint='Сабақты бос орынға сүйреңіз немесе екі ұяшықты кезекпен басыңыз. Екінші сабақ болса, олар орын ауыстырады.|Перетащите пару или нажмите сначала на неё, затем на нужное время. Если ячейка занята, проверим обмен.|Drag a class or select it and then its destination. An occupied slot starts a swap check.'
function boardRows(weekly){
 if(weekly)return publicRows(db)
 const moves=record.dateMoves||[]
 return days.flatMap((_,i)=>{
  const stamp=boardStamp(i)
  const removed=new Set(moves.filter(m=>m.source===stamp).map(m=>m.base.id))
  const rows=record.publicData.filter(l=>+l.day===i&&!removed.has(l.id)).map(l=>{
   const cover=record.dateCovers?.[stamp]?.[l.id]
   return cover?{...l,teachers:record.roster.teachers[cover.teacherId],coverDate:stamp}:l
  })
  return rows.concat(moves.filter(m=>m.target===stamp).map(m=>({...m.base,...m.destination,id:m.id,moveDate:stamp})))
 })
}
function refreshBoard(){
 workspace()
 q('.sk-scroll')?.scrollIntoView({block:'center',behavior:'instant'})
}
function moveBoard(){
 boardSelection=''
 if(!idOf('groups',previewGroup))previewGroup=db.lessons[0].groups
 const dated=linked&&record.publicData?.length&&record.dispatch?.sizes&&autoMode()
 const weekly=boardWeekly||!dated
 const rows=boardRows(weekly).filter(l=>l.groupId===previewGroup)
 const cols=days.map((_,i)=>i).filter(i=>i<5||rows.some(l=>+l.day===i)||record.dispatch?.days?.includes(String(i)))
 const date=boardDate||boardToday()
 const cell=(i,s)=>{
  const l=rows.find(l=>+l.day===i&&l.slotId===s.id)
  const blocked=!!l?.coverDate||(!weekly&&boardStamp(i)<boardToday())
  const card=l?`<b>${esc(l.subjects)}</b><small>${esc(l.teachers)}</small><small>${esc(l.rooms)}</small>${l.moveDate?`<em>${t('Бір рет|Разово|One-time')}</em>`:l.coverDate?`<em>${t('Алмастыру|Замена|Cover')}</em>`:''}`:'＋'
  return `<td data-drop-day="${i}" data-drop-slot="${esc(s.id)}"><button type="button" data-do="boardCell" ${blocked?'disabled':''} ${l?`draggable="${!blocked}" data-grab="${esc(l.id)}"`:`aria-label="${t(days[i])} ${esc(s.name)}"`}>${card}</button></td>`
 }
 return `<section class="sk-board" data-weekly="${weekly}">
 <div class="sk-tools">${select('boardGroup',addNames.groups,listOptions(db.groups),previewGroup)}
 ${dated?select('boardMode','Өзгерту|Изменить|Change',[['date',t(datedTitle)],['week',t(weeklyTitle)]],weekly?'week':'date'):`<b>${t(weeklyTitle)}</b>`}
 ${weekly?'':`<div>${btn('boardPrev','‹','secondary')}<input type="date" aria-label="${t('Күн|Дата|Date')}" name="boardDate" value="${date}" min="${boardToday()}" max="${KesteAI.shift(boardToday(),90)}">${btn('boardNext','›','secondary')}</div>`}</div>
 <p class="note" role="status">${t(moveHint)}</p>
 <div class="sk-scroll"><table><thead><tr><th>${t('Уақыт|Время|Time')}</th>${cols.map(i=>`<th>${t(dayShort[i])} ${weekly?'':boardStamp(i).slice(5).split('-').reverse().join('.')}</th>`).join('')}</tr></thead>
 <tbody>${db.slots.map(s=>`<tr><th>${esc(s.begin)}<br>${esc(s.end)}</th>${cols.map(i=>cell(i,s)).join('')}</tr>`).join('')}</tbody></table></div></section>`
}
function templateOptions(rows,lesson,d,slot){
 const peer=rows.find(l=>l.day===d&&l.slotId===slot&&l.groupId===lesson.groupId)
 const rest=rows.filter(l=>l!==lesson&&l!==peer)
 function free(l,day,sid){
  const other=rest.filter(o=>o.day===day&&o.slotId===sid)
  if(other.some(o=>o.teacherId===l.teacherId))throw Error(t('Оқытушы бос емес|Преподаватель занят|Teacher is busy')+' · '+l.teachers)
  const size=+idOf('groups',l.groupId).size
  const rooms=db.rooms.filter(o=>+o.capacity>=size&&!other.some(x=>x.roomId===o.id)).map(o=>o.id)
  if(!rooms.length)throw Error(DispatchUI.reason('no_rooms',lang))
  return rooms
 }
 const rooms=free(lesson,d,slot)
 if(!peer)return {rooms}
 const back=free(peer,lesson.day,lesson.slotId)
 return {rooms,swap:{id:peer.id,subject:peer.subjects,group:peer.groups,returnRoom:back.includes(peer.roomId)?peer.roomId:back[0]}}
}
async function dropAdmin(id,d,slot,cell){
 if(fetchingDrop||busy||dlg.open||!db)return
 const board=cell.closest('.sk-board')
 const weekly=!board||board.dataset.weekly==='true'
 const rows=boardRows(weekly),l=rows.find(x=>x.id===id)
 if(!l)return
 slot=slot||l.slotId
 if(l.day===d&&l.slotId===slot)return
 fetchingDrop=true;cell.classList.add('checking-drop')
 try{
  const args={revision:record.revision,lesson:id,sourceDate:boardStamp(l.day),targetDate:boardStamp(d)}
  if(!weekly&&[args.sourceDate,args.targetDate].some(s=>s<boardToday()))throw Error(DispatchUI.reason('elapsed',lang))
  const p=weekly?templateOptions(rows,l,d,slot):(await rpc('moveOptions',args)).periods.find(o=>o.slot===slot)
  if(!cell.isConnected||dlg.open)return
  if(!p?.rooms.length)throw Error(DispatchUI.reason(p?.code||'no_rooms',lang)||t('Басқа уақытты таңдаңыз|Выберите другое время|Choose another time'))
  const {rooms,swap}=p
  dropPlan={args,l,d,slot,swap}
  const when=(day,s)=>[t(days[day]),weekly?'':boardStamp(day).split('-').reverse().join('.'),labelOf('slots',s)].filter(Boolean).join(' · ')
  const from=when(l.day,l.slotId),to=when(d,slot)
  const title=swap?'Сабақтарды алмастыру|Обменять пары|Swap classes':'Сабақты көшіру|Перенести пару|Move class'
  const options=rooms.map(r=>[r,locationOf(idOf('rooms',r))])
  modal(t(title),`<strong>${t(weekly?weeklyTitle:datedTitle)}</strong><div class="sk-route"><b>${esc(l.subjects)} · ${esc(l.groups)}</b><br>${esc(from)} → <b>${esc(to)}</b></div>`+
   select('room','Жаңа уақыттағы кабинет|Кабинет на новое время|Room at new time',options,l.roomId)+
   (swap?`<div class="sk-route"><b>${esc(swap.subject)} · ${esc(swap.group)}</b><br>${esc(to)} → <b>${esc(from)}</b><br>${esc(locationOf(idOf('rooms',swap.returnRoom)))}</div>`:''),
   weekly?'dropWeek':'dropDate',title)
 }catch(err){if(cell.isConnected)flash(err.message)}
 finally{fetchingDrop=false;cell.classList.remove('checking-drop')}
}
DispatchUI.drag(host,dropAdmin)
function selectBoardCell(button){
 const board=button.closest('.sk-board'),cell=button.closest('td')
 const id=boardSelection
 board.querySelector('.picked')?.classList.remove('picked')
 boardSelection=''
 board.querySelector('.note').textContent=t(moveHint)
 if(id){
  if(button.dataset.grab!==id)dropAdmin(id,cell.dataset.dropDay,cell.dataset.dropSlot,cell)
 }else if(button.dataset.grab){
  boardSelection=button.dataset.grab
  button.classList.add('picked')
  board.querySelector('.note').textContent=t('Жаңа уақытты таңдаңыз|Теперь выберите новое время|Now select a new time')+' · '+button.querySelector('b').textContent
 }
}
const menuIcon=k=>symbols[Object.keys(labels).indexOf(k)]
function dayAgenda(){
 if(!idOf('groups',previewGroup))previewGroup=db.lessons[0]?.groups||db.groups[0]?.id
 const week=db.lessons.filter(o=>o.groups===previewGroup)
 const today=(new Date().getDay()+6)%7
 if(previewDay===null){
  previewDay=days.map((_,i)=>(today+i)%7).find(d=>week.some(o=>+o.day===d))??today
 }
 const entries=week.filter(o=>+o.day===previewDay).sort((a,b)=>idOf('slots',a.slots).begin.localeCompare(idOf('slots',b.slots).begin))
 const tabs=days.map((d,i)=>`<button type="button" data-do="weekday:${i}" data-drop-day="${i}" aria-label="${t(d)}" aria-pressed="${previewDay===i}" class="${week.some(o=>+o.day===i)?'has-class':''}">${t(dayShort[i])}</button>`).join('')
 return `<div class="agenda-head"><h2>${t('Топ кестесі|Расписание группы|Group timetable')}</h2>
 <select aria-label="${t(addNames.groups)}" name="previewGroup">${db.groups.map(g=>`<option value="${esc(g.id)}" ${g.id===previewGroup?'selected':''}>${esc(g.name)}</option>`).join('')}</select></div>
 <div class="week-strip">${tabs}</div>
 <p class="note">${t('Апталық үлгі. Нақты күн үшін толық кестені ашыңыз.|Шаблон на каждую неделю. Для переноса на одну дату откройте «Всё расписание».|Weekly template. Open Full timetable to change a single date.')}</p>
 <div aria-live="polite"><div class="day-name">${t(days[previewDay])}<span>${entries.length}</span></div>
 ${entries.map(o=>{
  const slot=idOf('slots',o.slots)
  const room=idOf('rooms',o.rooms)
  return `<article class="period" draggable="true" data-grab="${esc(o.id)}" data-drop-day="${o.day}" data-drop-slot="${esc(o.slots)}"><div><b>${esc(slot.begin)}</b><small>${esc(slot.end)}</small></div>
  <div><b>${esc(labelOf('subjects',o.subjects))}</b><small>${esc(labelOf('teachers',o.teachers))}</small></div>
  <div>${icon('map-pin')}<span>${esc(locationOf(room))}</span></div></article>`
 }).join('')||`<p class="day-free">${icon('coffee')}${t('Бұл күні сабақ жоқ|На этот день занятий нет|No classes on this day')}</p>`}</div>
 ${btn('week',t('Толық кесте|Всё расписание|Full timetable')+icon('arrow-right'),'week-link')}`
}
function changeAgenda(focus){
 q('.agenda').innerHTML=dayAgenda()
 icons()
 q(focus)?.focus({preventScroll:true})
}
function plannerCard(){
 const report=ScheduleAudit.audit(db)
 const gaps=report.groupGaps+report.teacherGaps
 return `<div class="planning">${calendarArt()}<h2>${t(labels.planner)}</h2>
 <p>${db.lessons.length?t('Аптадағы бос аралықтар|Окон на неделе|Gaps this week')+' · '+gaps:t('Апталық кесте құрыңыз|Составьте план на неделю|Plan the week')}</p>
 ${btn('page:planner',t('Жоспарлау|Составить расписание|Plan timetable'),'','wand-sparkles')}</div>`
}
function summary(){
 const completed=areaKeys.filter(k=>db[k].length).length
 const ready=completed===areaKeys.length
 const setup=`<details class="setup panel" ${ready?'':'open'}><summary>${t('Оқу орнын баптау|Настройка учреждения|Institution setup')}<span>${completed} / ${areaKeys.length}</span>${icon('chevron-down')}</summary>
 ${areaKeys.map((k,i)=>btn('page:'+k,`<span class="badge ${db[k].length?'ok':''}">${db[k].length?icon('check'):i+1}</span><b>${t(labels[k])}</b><span>${db[k].length}</span>${icon('chevron-right')}`,'step')).join('')}</details>`
 const stats=['groups','teachers','rooms','lessons'].map(k=>btn('page:'+k,
  `<span class="tile">${icon(menuIcon(k))}</span><span><strong>${db[k].length}</strong><small>${k==='lessons'?t('Аптадағы сабақтар|Занятий в неделю|Classes per week'):t(labels[k])}</small></span>${icon('arrow-up-right')}`,'metric')).join('')
 const shortcut=(k,text)=>btn('page:'+k,`${icon(menuIcon(k))}<span><b>${t(labels[k])}</b><small>${text}</small></span>${icon('chevron-right')}`,'shortcut')
 return `<div class="metrics">${stats}</div>
 <div class="overview ${linked?'':'standalone'}">
 <div>${db.lessons.length?`<section class="agenda panel">${dayAgenda()}</section>`:''}${setup}</div>
 ${linked?`<div class="quick">${plannerCard()}<section class="panel">
 <h2>${t('Басқару|Управление|Manage')}</h2>
 ${shortcut('requests',t(dispatchTitle)+' · '+dispatchStatus().status)}
 ${shortcut('access',t('Keste Go шақырулары|Приглашения в Keste Go|Keste Go invitations'))}
 ${shortcut('buildings',t(labels.buildings)+' · '+db.buildings.length+'  /  '+t(labels.faculties)+' · '+db.faculties.length)}
 </section></div>`:''}
 </div>`
}
function rowLabel(k,o){
 switch(k){
 case 'buildings':return `${o.floors} ${t('қабат|эт. |floors')} · ${t(labels.rooms)}: ${db.rooms.filter(r=>r.buildings===o.id).length}`
 case 'rooms':return `${labelOf('buildings',o.buildings)} · ${t('Қабат|Этаж|Floor')} ${o.floor} · ${t(roomTypes[o.type])} · ${o.capacity} ${t('орын|мест|seats')}`
 case 'faculties':return t(labels.programs)+' · '+db.programs.filter(p=>p.faculties===o.id).length
 case 'programs':return labelOf('faculties',o.faculties)
 case 'groups':return `${labelOf('faculties',idOf('programs',o.programs).faculties)} / ${labelOf('programs',o.programs)} · ${o.year} ${t('курс|курс|year')} · ${o.size} ${t('студент|студ. |students')}`
 case 'lessons':return [labelOf('subjects',o.subjects),labelOf('teachers',o.teachers),locationOf(idOf('rooms',o.rooms))].join(' · ')
 default:return ''
 }
}
function section(k){
 if(k==='planner')return planner.render()
 if(k==='home')return summary()
 if(k==='access')return accessPage()
 if(k==='requests')return requestsPage()
 if(k==='settings')return `<div class="panel"><h2>${esc(db.name)}</h2>${note(local)}${btn('settings',t(edit),'primary','pencil')}</div>`
 let rows=db[k]
 const deps=rel[k]||[]
 const missing=deps.filter(n=>!db[n].length)
 if(missing.length)return (k==='lessons'&&linked?publication():'')+`<div class="panel"><h2>${t('Алдымен қосыңыз|Сначала добавьте|Add these first')}</h2>${missing.map(n=>btn('page:'+n,t(labels[n])+icon('arrow-right'),'secondary')).join(' ')}</div>`
 const filterKey=['rooms','programs','groups'].includes(k)?deps[0]:null
 const filter=filterKey?select('filter',addNames[filterKey],[['',t('Барлығы|Все|All')],...listOptions(db[filterKey])],parent):''
 if(filterKey&&parent)rows=rows.filter(o=>o[filterKey]===parent)
 const pub=k==='lessons'&&linked?publication():k==='lessons'?`<div class="bar notice">${note(record.publicData?'Жарияланған нұсқа бар. Өзгерістерді қайта жариялаңыз.|Уже есть опубликованная версия. После правок опубликуйте расписание заново.|A published version exists. Publish again after editing.':'Жоба · Тек әкімші көреді|Черновик · Виден только администратору|Draft · Only visible to admin')}<div>${rows.length?btn('publish',t('Жариялау|Опубликовать|Publish'),'primary','send'):''} ${record.publicData?btn('withdraw',t('Жариялауды тоқтату|Снять с публикации|Unpublish'),'secondary'):''}</div></div>`:''
 const cards=rows.map(o=>{
 const entry=k==='lessons'?`<div class="data lesson-row" data-day="${esc(o.day)}" data-group="${esc(o.groups)}">${lessonRow(o)}</div>`:`<div class="data"><b>${esc(o.name)}</b><small>${esc(rowLabel(k,o))}</small></div>`
 return `<article class="entry">${entry}<div class="ops">${linked&&['teachers','groups'].includes(k)?btn('invite:'+o.id,t('Шақыру|Пригласить|Invite'),'link','user-plus'):''}${k==='buildings'?btn('inside:'+o.id,t(labels.rooms)+icon('arrow-right'),'link'):''}<button class="quiet" data-do="edit:${o.id}" aria-label="${t(edit)}">${icon('pencil')}</button><button class="quiet danger" data-do="delete:${o.id}" aria-label="${t(remove)}">${icon('trash-2')}</button></div></article>`
 }).join('')
 return (k==='lessons'&&linked?planner.shortcut():'')+pub+`<div class="panel"><div class="bar tools">${filter||`<b>${t(labels[k])} · ${rows.length}</b>`}<div class="ops">${k==='rooms'?btn('batch',t('Тізіммен қосу|Добавить списком|Add multiple'),'secondary','list-plus'):''}${addButton(k)}</div></div>${k==='lessons'&&rows.length?lessonSearch():''}${cards||`<div class="empty">${icon(symbols[Object.keys(labels).indexOf(k)])}<h2>${t('Әзірге бос|Пока нет записей|No records yet')}</h2>${note(k==='buildings'?'Әр корпусты жеке қосыңыз. Кабинеттерді келесі қадамда енгізіңіз.|Добавьте каждый корпус отдельно. Затем откройте его кабинеты и внесите номера.|Add each building separately, then open it to add room numbers.':'Жаңа жазба қосу үшін + басыңыз.|Нажмите «+», чтобы добавить первую запись.|Use + to add the first record.')}</div>`}</div>`
}
const planner=linked?createWeekPlanner({host,getDB:()=>db,getRev:()=>record?.revision,t,esc,icon,icons,btn,labels,days,modal,rpc,autoMode}):null
const menuOrder=['home',...(linked?['planner']:[]),'lessons','requests',...(linked?['access']:[]),'buildings','rooms','faculties','programs','groups','teachers','subjects','slots','settings']
function navigation(){
 const groups={home:'Жұмыс кеңістігі|Рабочая область|Workspace',buildings:'Оқу орны|Учебное заведение|Institution',settings:'Жүйе|Система|System'}
 return `<nav class="sk-menu">${menuOrder.map(k=>(groups[k]?`<small>${t(groups[k])}</small>`:'')+btn('page:'+k,t(labels[k]),page===k?'active':'',menuIcon(k))).join('')}</nav>`
}
function workspace(){
 const home=page==='home'
 const heading=home?`<div><small>${icon('landmark')}${esc(t(types[db.type]))} · ${esc(db.city)}</small><h1>${esc(db.name)}</h1></div>`:`<div class="org-line">${icon('landmark')}${esc(db.name)}</div>`
 host.innerHTML=`<div class="office"><aside>${brand}${navigation()}${portalLink()}</aside>
 <section class="body"><div class="office-top">
 <div>${btn('nav',icon('menu'),'quiet compact')}<b>${t(labels[page])}</b>${linked?syncBadge(lang,linkState):''}</div>
 <div>${linked?KesteAI.launch(t,icon):''}${language()}${btn('logout',`<span>${t('Шығу|Выйти|Log out')}</span>`,'secondary','log-out')}</div></div>
 <main class="body-content"><div class="context ${home?'overview-title':''}">${heading}${linked?RoomBoard.trigger(t,icon):''}</div>
 ${section(page)}<p class="note bottom">SmartKeste · ${t(roles[0])}</p></main></section></div>`
 q('[data-do="logout"]').ariaLabel=t('Шығу|Выйти|Log out')
 if(page==='lessons'&&db.lessons.length)q('.body-content .context').insertAdjacentHTML('afterend',moveBoard())
 icons();updateCount();if(page==='lessons')filterLessons()
 const refresher=q('[data-do="reload"]')
 if(refresher)refresher.ariaLabel=t('Жаңарту|Обновить|Refresh')
 const opener=q('[data-do="nav"]')
 if(opener)opener.ariaLabel=t('Мәзір|Меню|Menu')
}
const capacity='Сыйымдылық|Вместимость|Capacity'
const floorLabel='Қабат|Этаж|Floor'
const number=(k,l,v,min=1,max=9999)=>inp(k,l,v,'number',`min="${min}" max="${max}"`)
const roomDetail=o=>number('floor',floorLabel,o.floor||1,0)+number('capacity',capacity,o.capacity||25)+select('type','Кабинет түрі|Тип аудитории|Room type',options(roomTypes),o.type)
const related=(k,v)=>select(k,addNames[k],db[k].map(o=>[o.id,k==='rooms'?locationOf(o):k==='programs'?`${labelOf('faculties',o.faculties)} / ${o.name}`:o.name]),v)
function openForm(k,id){
 const o=id?idOf(k,id):{}
 let fields=(rel[k]||[]).map(dep=>related(dep,o[dep]||parent)).join('')
 if(k==='slots')fields=inp('begin','Басталуы|Начало|Start',o.begin||'08:00','time')+inp('end','Аяқталуы|Окончание|End',o.end||'09:20','time')
 else if(k==='lessons')fields=select('day','Апта күні|День недели|Weekday',options(days),o.day)+fields
 else fields+=inp('name',k==='rooms'?'Нөмір немесе атау|Номер или название|Number or name':k==='teachers'?'Аты-жөні|ФИО|Full name':nameLabel,o.name,'text',`placeholder="${({rooms:'305, А-305, LAB-01…',buildings:t('Бас корпус|Главный корпус|Main building'),groups:'ПО-24-1'})[k]||''}"`)
 if(k==='buildings')fields+=number('floors','Қабат саны|Количество этажей|Floors',o.floors||1)
 if(k==='rooms')fields+=roomDetail(o)
 if(k==='groups')fields+=number('year','Курс|Курс|Year',o.year||1)+number('size','Студент саны|Студентов|Students',o.size||25)
 modal(t(addNames[k]),fields,'row:'+k+':'+(id||''))
 if(linked&&k==='lessons')setupLessonPicker(dlg.querySelector('form'),db,id,lang)
}
function batch(){
 modal(t('Кабинеттер тізімі|Добавить кабинеты списком|Add rooms in bulk'),related('buildings',parent)+roomDetail({})+`<label>${t('Кабинет нөмірлері|Номера кабинетов|Room numbers')}<textarea name="numbers" rows="4" required placeholder="101, 102, 105, LAB-01"></textarea></label>`+note('Үтір немесе жаңа жол. 101-115 аралығын да енгізуге болады.|Разделяйте запятыми или переносом строки. Можно указать диапазон 101-115.|Separate by commas or newlines. Ranges like 101-115 are supported.'),'batch')
}
const fail=s=>{throw Error(t(s))}
const duplicate='Атау қайталанды|Такое название уже существует|Duplicate name'
function validate(next,k,o){
 const rest=next[k].filter(r=>o.id!==r.id)
 if('name' in o&&!o.name.trim())fail(nameLabel)
 if(k==='rooms'&&+o.floor>+idOf('buildings',o.buildings).floors)fail('Қабат жоқ|Такого этажа нет в выбранном корпусе|Floor does not exist')
 if(k==='buildings'&&db.rooms.some(r=>r.buildings===o.id&&+r.floor>+o.floors))fail('Жоғарғы қабаттарда кабинеттер бар|Сначала перенесите кабинеты с верхних этажей|Move rooms on higher floors first')
 if(k==='slots'){
 if(o.end<=o.begin||rest.some(r=>o.begin<r.end&&r.begin<o.end))fail('Уақыт қате немесе қабаттасады|Проверьте время. Пары не должны пересекаться|Invalid or overlapping time')
 o.name=o.begin+' – '+o.end
 }
 if(o.name&&rest.some(r=>norm(r.name)===norm(o.name)&&(k!=='rooms'||r.buildings===o.buildings)&&(k!=='programs'||r.faculties===o.faculties)))fail(duplicate)
 if(k==='lessons'){
 for(const f of ['groups','teachers','rooms'])if(rest.some(r=>r.day===o.day&&r.slots===o.slots&&r[f]===o[f]))throw Error(t(addNames[f])+' · '+t('Осы уақытта бос емес|Уже занято на это время|Already booked at this time'))
 }
}
function parseRooms(s){
 const out=[]
 for(const token of s.split(/[,;\n]/).map(x=>x.trim()).filter(Boolean)){
 const m=token.match(/^(\d{1,5})\s*[-–]\s*(\d{1,5})$/)
 if(m&&+m[2]>+m[1]){
 if(+m[2]-+m[1]>499)fail('Ең көбі 500|За раз можно добавить до 500 кабинетов|Maximum 500 at once')
 for(let i=+m[1];i<=+m[2];i++)out.push(String(i).padStart(m[1].length,'0'))
 }else out.push(token)
 if(out.length>500)fail('Ең көбі 500|За раз можно добавить до 500 кабинетов|Maximum 500 at once')
 }
 if(!out.length)fail('Нөмірлерді енгізіңіз|Введите номера|Enter room numbers')
 return out
}


async function commit(action,data){
 const [cmd,k,id]=action.split(':')
 if(cmd==='login'||cmd==='create'){
 const {password,...org}=data
 if(cmd==='login'){
 const res=await rpc('login',{org:data.id,password})
 const r=res.record;adminToken=res.token||''
 const secret=await derive(password,r.salt)
 try{
 db=await decodeRecord(r,secret);record=r;key=secret
 }catch(err){if(err.name!=='OperationError')throw err;fail('Құпиясөз қате|Неверный пароль|Wrong password')}
 }else{
 if(!org.name||!org.city)fail('Деректерді толтырыңыз|Заполните все поля|Fill all fields')
 if(all().some(r=>norm(r.name)===norm(org.name)&&norm(r.city)===norm(org.city)))fail(duplicate)
 record={id:uid(),salt:[...crypto.getRandomValues(new Uint8Array(16))]}
 key=await derive(password,record.salt)
 await persist({...org,...empty(),autoDispatch:linked},null,null,password)
 }
 if(linked&&cmd==='login'&&!record.roster)await persist(db)
 lastActive=Date.now();page='home';parent='';inbox=await rpc('inbox');startLive();return
 }
 if(cmd==='dispatch'&&linked){
  const next={...db,autoDispatch:k==='enable'}
  const refresh=autoMode()&&record.publicData&&sameSchedule(publicRows(next),record.publicData)&&record.publicData.some(l=>!l.groupId)
  return persist(next,refresh?publicRows(next):record.publicData)
 }
 if(cmd.startsWith('plan')){
  const planned=planner.commit(cmd,data)
  if(!planned)return
  const apply=cmd==='planApply'
  await persist(planned,apply&&autoMode()?publicRows(planned):record.publicData,null,null,autoMode(),apply?planner.transfers():null)
  planner.reset()
  if(apply){page='lessons';lessonQuery=scheduleDay=scheduleGroup='';window.scrollTo(0,0)}
  return
 }
 const next=structuredClone(db)
 if(cmd==='approve'||cmd==='reject')return decide(id,cmd==='approve')
 if(cmd==='dropWeek'||cmd==='dropDate'){
  const {args,l,d,slot,swap}=dropPlan
  if(args.revision!==record.revision)throw Error(t(messages.stale))
  const changes={day:d,slots:slot,rooms:data.room}
  if(cmd==='dropDate'){
   const result=await rpc('moveClass',{...args,dateRevision:args.revision,changes,...(swap?{swapId:swap.id,returnRoom:swap.returnRoom}:{})})
   record={...record,revision:result.revision,dateMoves:result.dateMoves}
   inbox=result.inbox
   return
  }
  const moved=next.lessons.find(o=>o.id===l.id)
  Object.assign(moved,changes)
  if(swap){
   const other=next.lessons.find(o=>o.id===swap.id)
   Object.assign(other,{day:l.day,slots:l.slotId,rooms:swap.returnRoom})
   validate(next,'lessons',other)
  }
  validate(next,'lessons',moved)
 }
 if(cmd==='settings'){
 if(!data.name||!data.city)fail(nameLabel)
 if(all().some(r=>r.id!==record.id&&norm(r.name)===norm(data.name)&&norm(r.city)===norm(data.city)))fail(duplicate)
 Object.assign(next,data)
 }else if(cmd==='remove'){
 if(areaKeys.some(a=>rel[a]?.includes(k)&&db[a].some(o=>o[k]===id)))fail('Байланысты жазбалар бар|Сначала измените или удалите связанные записи|Update dependent records first')
 next[k]=next[k].filter(o=>o.id!==id)
 }else if(cmd==='batch'){
 const {numbers,...details}=data
 for(const name of parseRooms(numbers)){
 const room={...details,id:uid(),name}
 validate(next,'rooms',room);next.rooms.push(room)
 }
 parent=data.buildings
 }else if(cmd==='row'){
 const o={...(id?idOf(k,id):{}),...data,id:id||uid()}
 
 validate(next,k,o)
 if(id)next[k][next[k].findIndex(r=>r.id===id)]=o
 else next[k].push(o)
 if(['rooms','programs','groups'].includes(k)&&parent)parent=o[rel[k][0]]
 }else if(cmd==='publish'){
 return persist(next,publicRows(next),null,null,true)
 }else if(cmd==='withdraw')return persist(next,null,null,null,false)
 for(const l of next.lessons){
 const room=next.rooms.find(r=>r.id===l.rooms),g=next.groups.find(r=>r.id===l.groups)
 if(+g.size>+room.capacity)fail('Кабинетте орын жеткіліксіз|В аудитории не хватает мест для группы|Room is too small for the group')
 }
 next.slots.sort((a,b)=>a.begin.localeCompare(b.begin))
 next.lessons.sort((a,b)=>a.day-b.day||next.slots.findIndex(s=>s.id===a.slots)-next.slots.findIndex(s=>s.id===b.slots))
 const liveMode=autoMode()
 await persist(next,liveMode?publicRows(next):record.publicData,null,null,liveMode)
}
dlg.addEventListener('submit',async e=>{
 e.preventDefault()
 if(busy)return
 const f=e.target
 const data=Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,k==='password'?v:v.trim()]))
 const mode=f.dataset.kind
 busy=true;f.querySelector('button[type=submit]').disabled=true
 try{
 if(mode==='invite'){
   const info=await rpc('invite',data)
   accessTab='invites';showCode(info)
   if(page==='access')loadAccess().catch(()=>{})
   return
 }
 const before=record?.publicData
 if(mode.startsWith('revoke:')){
   const [,kind,id]=mode.split(':')
   await rpc('revoke',{kind,id});await loadAccess()
 }else await commit(mode,data)
 if(mode==='row:lessons:')lessonQuery=scheduleDay=scheduleGroup=''
 if(mode==='dropWeek'&&page==='home')previewDay=+dropPlan.d
 close();render()
 if((mode==='dropWeek'||mode==='dropDate')&&page==='lessons'){
  const cell=Array.from(host.querySelectorAll('.sk-board td')).find(el=>el.dataset.dropDay===dropPlan.d&&el.dataset.dropSlot===dropPlan.slot)
  cell?.querySelector('button')?.focus({preventScroll:true})
  cell?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})
 }
 if(mode==='planSave')flash(t('Жүктеме сақталды|Нагрузка сохранена|Workload saved'))
 else if(mode==='planApply'&&!record.autoPublish)flash(t('Жоба сақталды|Неделя сохранена в черновике|Timetable saved as draft'))
 else if(['create','login'].includes(mode))scrollTo(0,0)
 else if(mode==='withdraw')flash(t('Кесте жасырылды|Расписание скрыто|Schedule hidden'))
 else if(mode==='dropDate'||mode==='dropWeek')flash(t(record.autoPublish?'Кесте жаңартылды|Расписание обновлено|Timetable updated':'Жоба сақталды|Черновик сохранён|Draft saved'))
 else if(linked&&record.autoPublish&&!equal(before,record.publicData))
  flash(t('Кесте Keste Go сайтында жаңартылды|Расписание обновлено в Keste Go|Schedule updated on Keste Go'))
 else if(mode.includes(':lessons:')&&!record.autoPublish)flash(t('Жоба сақталды|Черновик сохранён|Draft saved'))
 else if(mode.startsWith('row:')||mode.startsWith('remove:')||mode==='batch')flash(t('Өзгерістер сақталды|Изменения сохранены|Changes saved'))
 }catch(err){
 if(err.code==='stale')deferred=true
 f.querySelector('.error').textContent=err.name==='QuotaExceededError'?t('Жад толды|Хранилище браузера заполнено|Browser storage is full'):err.message
 }finally{busy=false;f.querySelector('button[type=submit]').disabled=false;catchUp()}
})
dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.name==='role'&&el.closest('[data-kind=invite]'))inviteForm(el.value)
 if(el.name==='filter'){parent=el.value;workspace()}
 if(el.name==='scheduleDay'){scheduleDay=el.value;filterLessons()}
 if(el.name==='boardGroup'){previewGroup=el.value;refreshBoard()}
 if(el.name==='boardMode'){boardWeekly=el.value==='week';refreshBoard()}
 if(el.name==='boardDate'&&el.validity.valid&&el.value){boardDate=el.value;refreshBoard()}
 if(el.name==='scheduleGroup'){scheduleGroup=el.value;filterLessons()}
 if(el.name==='previewGroup'&&el.closest('.agenda')){previewGroup=el.value;changeAgenda('[name=previewGroup]')}

})
document.addEventListener('click',async e=>{
 const ai=e.target.closest('[data-ai]')
 if(ai&&linked&&db&&!busy){
  KesteAI.mount({initial:ai.dataset.ai,t,lang,esc,icon,icons,api:rpc,role:'admin',db,inbox,run:async(step,proposal)=>{
   if(!db)return
   if(step==='requests'){page='requests';workspace();window.scrollTo(0,0);return}
   page='planner';parent='';workspace();window.scrollTo(0,0)
   if(step==='balance'){
    if(!proposal||proposal.revision!==record.revision)return flash(t(messages.stale))
    return planner.balance(proposal)
   }
   await planner.repair()
  }})
  return
 }
 if(linked&&db&&e.target.closest('[data-open-rooms]')){
  RoomBoard.open({role:'admin',api:rpc,icons,icon,t,esc})
  return
 }
 const button=e.target.closest('[data-do]')
 if(!button||busy)return
 const [cmd,id]=button.dataset.do.split(':')
 try{switch(cmd){
 case 'nav':modal(db.name,navigation()+portalLink());break
 case 'boardCell':selectBoardCell(button);break
 case 'boardNext':case 'boardPrev':{
  const date=boardStamp(cmd==='boardNext'?7:-7)
  boardDate=date<boardToday()?boardToday():date>KesteAI.shift(boardToday(),90)?KesteAI.shift(boardToday(),90):date
  refreshBoard();break
 }
 case 'weekday':previewDay=+id;changeAgenda('.week-strip [aria-pressed=true]');break
 case 'week':lessonQuery=scheduleDay=scheduleGroup='';page='lessons';workspace();window.scrollTo({top:0,behavior:'instant'});break
 case 'lang':modal(t('Тіл|Язык|Language'),['Қазақша','Русский','English'].map((s,i)=>btn('locale:'+i,s,'secondary',lang===i?'check':'globe')).join(''));break
 case 'locale':lang=+id;localStorage.setItem('sk.locale',lang);close();render();break
 case 'invite':inviteForm(page==='teachers'?'teacher':'student',id);break
 case 'tab':accessTab=id;workspace();await loadAccess();break
 case 'reload':await loadAccess();break
 case 'revoke':confirmRevoke(id);break
 case 'copyCode':{
  const input=dlg.querySelector('.secret')
  try{
   await navigator.clipboard.writeText(input.value)
   button.textContent=t('Көшірілді|Скопировано|Copied')
  }catch{input.select()}
  break
 }
 case 'dispatch':dispatchDialog();break
 case 'dpRepair':page='planner';parent='';workspace();window.scrollTo(0,0);await planner.repair();break
 case 'dpFilter':dispatchFilter=id;workspace();break
 case 'refresh':await refreshInbox();break
 case 'approve':case 'reject':{
  const req=inbox.find(x=>x.id===id)
  const prompt=cmd==='reject'?'Өтінімді қабылдамайсыз ба?|Отклонить заявку?|Decline request?':req?.targetDate?
   'Тек көрсетілген күндердегі сабақтарды өзгерту керек пе?|Изменить занятия только в указанные даты?|Change only the dates shown?':req?.swapBefore?
   'Екі сабақтың орнын апта сайын ауыстыру керек пе?|Поменять две пары местами в еженедельном расписании?|Swap both classes in the weekly schedule?':
   'Кесте бірден жаңартылады.|Перенести занятие и сразу обновить расписание в Keste Go?|Move the class and update Keste Go immediately?'
  const summary=req?.targetDate&&cmd==='approve'?[ [req.before,req.changeLabels,req.date,req.targetDate],...(req.swapBefore?[[req.swapBefore,req.swapLabels,req.targetDate,req.date]]:[]) ].map(([src,dst,from,to])=>
   '<p><b>'+esc(src.subjects)+'</b><br>'+esc(from)+' · '+esc(src.slots)+' → '+esc(to)+' · '+esc(dst.slots)+' · '+esc(dst.rooms)+'</p>').join(''):req?.swapBefore&&cmd==='approve'?[ [req.before,req.changeLabels],[req.swapBefore,req.swapLabels] ].map(([src,dst])=>
   '<p><b>'+esc(src.subjects)+'</b><br>'+esc(src.slots)+' → '+esc(dst.slots)+' · '+esc(dst.rooms)+'</p>').join(''):''
  modal(t(labels.requests),note(prompt)+summary,cmd+':request:'+id,'Растау|Подтвердить|Confirm')
  break
 }
 case 'close':close();break
 case 'create':case 'login':await enter(cmd==='create');break
 case 'logout':signOut();break
 case 'page':case 'inside':close();page=cmd==='inside'?'rooms':id;parent=cmd==='inside'?id:'';if(page==='requests')await refreshInbox();if(page==='access'){accessList=null;workspace();await loadAccess()}else if(db)workspace();window.scrollTo(0,0);break
 case 'new':openForm(id);break
 case 'edit':openForm(page,id);break
 case 'batch':batch();break
 case 'settings':modal(t(labels.settings),info(db),'settings');break
 case 'delete':modal(t(remove)+'?',note('Бұл әрекетті қайтару мүмкін емес.|Удалённую запись нельзя восстановить.|This action cannot be undone.')+`<b>${esc(idOf(page,id).name||t(addNames[page]))}</b>`,'remove:'+page+':'+id,remove);break
 case 'publish':modal(t('Кестені жариялау|Публикация расписания|Publish schedule'),note('Кесте жарияланады. Келесі өзгерістер сақталғаннан кейін бірден көрінеді.|Расписание появится в Keste Go. Следующие изменения будут публиковаться при сохранении.|The schedule will appear on Keste Go. Future edits will be published on save.'),'publish','Жариялау|Опубликовать|Publish');break
 case 'withdraw':modal(t('Кестені жасыру|Снять с публикации|Unpublish'),note('Кесте Keste Go сайтында жасырылып, автожариялау тоқтайды. Жоба сақталады.|В Keste Go расписание скроется. Правки останутся в черновике до следующей публикации.|Keste Go will hide the schedule. Edits will stay in your draft until you publish again.'),'withdraw');break
 }}catch(err){modal('SmartKeste',esc(err.message))}
})
render()
}

