'use strict'
const $=s=>document.querySelector(s)
const main=$('main'), modal=$('dialog')
let lang=Number(localStorage.getItem('go.language')||0)
const text=s=>s.split('|')[lang]||s.split('|')[0]
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const ic=s=>`<i data-lucide="${s}" aria-hidden="true"></i>`
const icons=()=>lucide.createIcons({attrs:{width:20,height:20}})
const button=(action,content,cls='')=>`<button data-action="${esc(action)}" type="button" class="${cls}">${content}</button>`
const options=(arr,val)=>arr.map(([k,label])=>`<option value="${esc(k)}" ${String(k)===String(val)?'selected':''}>${esc(label)}</option>`).join('')
const select=(name,txt,arr,val)=>`<label>${text(txt)}<select name="${name}" required>${options(arr,val)}</select></label>`
const userLabels={student:'Студент|Студент|Student',teacher:'Оқытушы|Преподаватель|Teacher'}
const days=['Дүйсенбі|Понедельник|Monday','Сейсенбі|Вторник|Tuesday','Сәрсенбі|Среда|Wednesday','Бейсенбі|Четверг|Thursday','Жұма|Пятница|Friday','Сенбі|Суббота|Saturday','Жексенбі|Воскресенье|Sunday']
const abbr=['Дс|Пн|Mon','Сс|Вт|Tue','Ср|Ср|Wed','Бс|Чт|Thu','Жм|Пт|Fri','Сб|Сб|Sat','Жс|Вс|Sun']
const statuses={superseded:'Сабақ өзгерді|Занятие изменено|Class changed',pending:'Қаралуда|На рассмотрении|Pending',approved:'Бекітілді|Одобрена|Approved',rejected:'Қабылданбады|Отклонена|Declined'}
const messages={
 elapsed:'Сабақ басталып кетті. Келесі күнді таңдаңыз.|Пара уже началась. Выберите следующее занятие.|Class already started. Choose a future occurrence.',
 metadata:'Топ пен кабинет деректерін әкімші толтыруы керек.|Попросите администратора заполнить данные групп и кабинетов.|Ask the administrator to complete group and room details.',
 signin:'Логин немесе құпиясөз қате.|Неверный логин или пароль.|Incorrect username or password.',
 username:'Логинге 3–64 әріп немесе сан енгізіңіз.|Логин от 3 до 64 символов без пробелов. Можно использовать . _ - @|Use 3–64 characters without spaces. Allowed symbols are . _ - @',
 weak:'Кемінде 8 таңба енгізіңіз.|Пароль должен содержать минимум 8 символов.|Use at least 8 characters.',
 taken:'Бұл логин бос емес.|Логин занят. Выберите другой или войдите.|Username taken. Choose another or sign in.',
 code:'Код жарамсыз немесе мерзімі өткен. Жаңа код сұраңыз.|Код неверный, использован или истёк. Запросите новый у администратора.|This code is invalid, used or expired. Ask your administrator for a new one.',
 limited:'Кейін қайталап көріңіз.|Слишком много попыток. Повторите позже.|Too many attempts. Try again later.',
 idle:'Әрекет болмағандықтан сеанс аяқталды.|Сеанс завершён после 15 минут бездействия.|You were signed out after 15 minutes of inactivity.',
 session:'Қайта кіріңіз.|Войдите заново.|Please sign in again.',
 revoked:'Әкімшіден жаңа код алыңыз.|Прежний доступ отключён. Уточните новый код у администратора.|Access revoked. Ask your administrator for a new code.',
 group:'Әкімшіге хабарласыңыз.|Группа недоступна. Обратитесь к администратору.|Group unavailable. Contact your administrator.',
 busy:'Бұл уақытта топ, кабинет немесе оқытушы бос емес.|Группа, преподаватель или кабинет заняты в это время.|Group, teacher or room is busy.',
 stale:'Кесте өзгерді. Форманы қайта ашыңыз.|Расписание изменилось. Закройте форму и выберите занятие снова.|The schedule changed. Close the form and choose the class again.',
 denied:'Өтінім беру мүмкін емес. Кестені жаңартыңыз.|Действие недоступно. Обновите расписание.|Action unavailable. Refresh your schedule.',
 same:'Жаңа уақытты немесе кабинетті таңдаңыз.|Измените день, время или кабинет.|Change the day, time or room.',
 pending:'Бұл өтінім қаралуда.|Заявка уже рассматривается.|Request already pending.',
 network:'Серверге қосылу мүмкін емес.|Нет связи с сервером. Проверьте запуск START.cmd.|Server unavailable. Check START.cmd.',
 invalid:'Деректерді тексеріңіз.|Проверьте введённые данные.|Check your input.'
}
const logo=`<div class="brand"><svg width="41" height="41" viewBox="0 0 44 44" fill="none" aria-hidden="true"><rect width="44" height="44" rx="14" fill="#2a55eb"/><path d="M11 10h7v24h-7zm8 12 9-12h8L24 26z" fill="white"/><path d="m19 22 5-6 4 6 8 12h-9z" fill="#95f2d5"/></svg>Keste<span>Go</span></div>`
const login='Кіру|Войти|Sign in'
const register='Тіркелу|Регистрация|Register'
const change='Ауыстыруды сұрау|Предложить перенос|Request change'
const accessHelp='Кодты қайдан аламын?|Где получить код?|Where do I get a code?'
const closeLabel='Жабу|Закрыть|Close'
const language=()=>`<div class="language">${ic('globe')}<span>${['Қазақша','Русский','English'][lang]}</span>${ic('chevron-down')}<select name="lang" aria-label="Қазақша / Русский / English">${options([[0,'Қазақша'],[1,'Русский'],[2,'English']],lang)}</select></div>`
let mode='signin',view=null,entry=null,day='all',version=0,slide=0
let token=sessionStorage.getItem('go.token')||''
const idleLimit=15*60*1000
let lastActivity=Number(sessionStorage.getItem('go.last'))||0
function activity(){
 if((token||entry)&&Date.now()-lastActivity>idleLimit){signOut('idle');return}
 if(!(token||entry)||Date.now()-lastActivity<1000)return
 lastActivity=Date.now()
 sessionStorage.setItem('go.last',String(lastActivity))
}
async function action(name,data={}){
 let response
 try{
  const req=await fetch('/api/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,...data})})
  response=await req.json()
 }catch{throw Error('network')}
 if(response.error)throw Error(response.error)
 return response
}
function header(){
 document.documentElement.lang=['kk','ru','en'][lang]
 document.title='Keste Go · '+(view?text(userLabels[view.role]):text(mode==='signin'?login:register))
 document.body.className=view?(view.role==='teacher'?'inside faculty-view':'inside'):'outside'
 if(view?.role==='teacher'){$('header').innerHTML=teacherHeader();return}
 $('header').innerHTML=`<div class="top">${logo}<div class="row">${language()}
 ${view?Studio.trigger()+button('logout',ic('log-out')+text('Шығу|Выйти|Log out'),'plain exit'):''}</div></div>`
}
const scenes=[
 ['Сабақ кестеңіз<br>әрдайым қолда|Расписание всегда<br>под рукой|Your schedule,<br>always with you','Сабақ уақыты, кабинет және оқытушы бір жерде.|Время, аудитория и преподаватель в одном месте.|See the time, room and teacher at a glance.'],
 ['Өзгерістерден<br>хабардар болыңыз|Изменения<br>в расписании|Stay up to date','Бекітілген өзгерістер кестеде бірден көрінеді.|После одобрения переноса новое время появится в вашем кабинете.|Approved changes appear directly in your schedule.']
]
function scene(){
 return `<aside class="scene s${slide}" aria-label="Keste Go">
 <div class="image student"></div><div class="image campus"></div>
 <div class="caption"><div aria-live="polite"><h2>${text(scenes[slide][0])}</h2><p>${text(scenes[slide][1])}</p></div>
 <div class="between"><div class="pips">${scenes.map((s,i)=>`<button type="button" aria-label="${i+1}" data-action="slide:${i}" aria-pressed="${i===slide}"></button>`).join('')}</div>
 <div class="row">${['left','right'].map((d,i)=>`<button type="button" class="circle" data-action="slide:${1-slide}" aria-label="${text(i?'Келесі|Дальше|Next':'Артқа|Назад|Previous')}">${ic('arrow-'+d)}</button>`).join('')}</div></div></div></aside>`
}
function credentials(isNew){
 return `<div class="field"><label for="username">${text('Логин|Логин|Username')}</label><div class="control">${ic('user-round')}<input id="username" name="username" required minlength="3" maxlength="64" autocapitalize="none" autocomplete="username" spellcheck="false" placeholder="${text(isNew?'Логин ойлап табыңыз|Придумайте логин|Choose a username':'Логиніңізді енгізіңіз|Введите логин|Enter your username')}"></div></div>
 <div class="field"><label for="password">${text('Құпиясөз|Пароль|Password')}</label><div class="control">${ic('lock-keyhole')}<input id="password" name="password" type="password" autocomplete="${isNew?'new-password':'current-password'}" minlength="8" maxlength="120" required placeholder="${text(isNew?'Кемінде 8 таңба|Минимум 8 символов|At least 8 characters':'Құпиясөзді енгізіңіз|Введите пароль|Enter your password')}"><button type="button" data-action="eye" aria-pressed="false" aria-label="${text('Құпиясөзді көрсету|Показать пароль|Show password')}">${ic('eye')}</button></div></div>`
}
function account(){
 const sign=mode==='signin',confirm=mode==='signup'
 const title=sign?'Жеке кабинет|Личный кабинет|Your account':confirm?'Аккаунт жасаңыз|Создайте аккаунт|Create your account':'Шақыру коды|Код приглашения|Invitation code'
 const intro=sign?'Студенттер мен оқытушыларға арналған кіру беті|Вход для студентов и преподавателей|Sign in as a student or teacher':confirm?'Оқу орны мен профиліңізді тексеріңіз.|Проверьте учебное заведение и профиль.|Check your institution and profile.':'Оқу орныңыз берген жеке кодты енгізіңіз.|Введите личный код, который вам выдали в учебном заведении.|Enter the personal code issued by your institution.'
 const submit=sign?login:confirm?'Аккаунт жасау|Создать аккаунт|Create account':'Жалғастыру|Продолжить|Continue'
 const form=`<section class="auth">
 ${confirm?button('invite',ic('arrow-left')+text('Кодты өзгерту|Изменить код|Change code'),'plain back'):''}
 <h1>${text(title)}</h1><p class="intro">${text(intro)}</p>
 ${confirm?`<div class="verified">${ic('badge-check')}<div><strong>${esc(entry.organization)}</strong><small>${text(userLabels[entry.role])} · ${esc(entry.name)}</small></div></div>`:
 `<div class="tabs"><button type="button" data-action="signin" aria-pressed="${sign}">${text('Кіру|Вход|Sign in')}</button><button type="button" data-action="invite" aria-pressed="${!sign}">${text(register)}</button></div>`}
 <form id="account" method="post">
 ${sign||confirm?credentials(confirm):`<div class="field"><label for="code">${text('Жеке код|Личный код|Personal code')}</label><div class="control">${ic('ticket')}<input id="code" name="code" required autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="64" placeholder="XXXXX-XXXXX-XXXXX-XXXXX"></div></div>`}
 <div role="alert"></div>
 <button class="dark submit">${text(submit)} ${ic('arrow-right')}</button></form>
 ${!confirm?`<div class="hint">${sign?text('Алғаш рет кірдіңіз бе?|Впервые здесь?|New here?')+' '+button('invite',text('Кодпен тіркелу|Регистрация по коду|Register with a code'),'link'):button('help',ic('circle-help')+text(accessHelp),'link')}</div>`:''}
 </section>`
 if(!$('.scene'))main.innerHTML=`<div class="auth-side"></div>${scene()}`
 $('.auth-side').innerHTML=form+`<footer>${button('help',ic('circle-help')+text('Кіруге көмек|Помощь со входом|Sign-in help'),'plain')}</footer>`
}
function help(){
 modal.innerHTML=`<div class="between"><h2 id="dialog-title">${text('Кабинетке кіру|Как войти|How to sign in')}</h2>${button('close',ic('x'),'plain')}</div>
 <h3>${text(accessHelp)}</h3><p>${text('Оқу орнының әкімшісі сізге бір реттік код береді. Ол 48 сағатқа жарамды. Кодты ешкімге бермеңіз.|Обратитесь к администратору своего колледжа или вуза. Он выдаст личный код на 48 часов. Код работает один раз. Не пересылайте его другим людям.|Ask your institution’s administrator for a personal code. It works once and expires in 48 hours. Keep it private.')}</p>
 <h3>${text('Топты қалай таңдаймын?|Как выбрать группу?|How do I choose a group?')}</h3><p>${text('Код топқа немесе оқытушы профиліне бекітілген. Деректер қате болса, әкімшіден жаңа код сұраңыз.|Группа студента или профиль преподавателя уже привязаны к коду. Если данные неверны, попросите заменить код до регистрации.|Your invitation sets your group or teacher profile. If the details are incorrect, ask for a replacement before signing up.')}</p>
 <h3>${text('Тіркелдіңіз бе?|Уже зарегистрированы?|Already registered?')}</h3><p>${text('Логин мен құпиясөзді енгізіңіз. Құпиясөзді ұмытсаңыз, әкімшіге хабарласыңыз.|Войдите по логину и паролю. Если забыли пароль, обратитесь к администратору за новым приглашением.|Use your username and password. Ask your administrator for a new invitation if you forget your password.')}</p>`
 icons();modal.showModal()
}
let live=null, linkState='waiting', recent=null
function setLink(state){
 if(linkState===state)return
 linkState=state
 if($('.sync-badge'))$('.sync-badge').outerHTML=syncBadge(lang,state)
}
function changes(from,to){
 const before=new Map(from.lessons.map(l=>[l.id,l]))
 const modified=[],added=[]
 for(const row of to.lessons){
  const old=before.get(row.id)
  if(!old)added.push(row)
  else if(['day','slots','subjects','teachers','groups','rooms'].some(k=>old[k]!==row[k]))modified.push({old,row})
  before.delete(row.id)
 }
 const removed=[...before.values()]
 const previous=new Map(from.requests.map(r=>[r.id,r.status]))
 const decision=to.role==='teacher'&&to.requests.find(r=>previous.get(r.id)!==r.status)
 if(from.published!==to.published)return {type:to.published?'published':'hidden'}
 const total=modified.length+added.length+removed.length
 if(decision&&(decision.targetDate||total<=1))return {type:'decision',decision,row:to.lessons.find(l=>l.id===decision.lesson)}
 if(total>1)return {type:'many',total}
 if(modified.length)return {type:'edited',...modified[0]}
 if(added.length)return {type:'added',row:added[0]}
 if(removed.length)return {type:'removed',old:removed[0]}
 return null
}
function changeCard(){
 if(!recent)return ''
 const {type,row,old,decision,total}=recent
 const titles={
  published:'Кесте жарияланды|Расписание опубликовано|Schedule published',
  hidden:'Кесте уақытша жасырылды|Расписание временно скрыто|Schedule hidden temporarily',
  edited:'Сабақ өзгерді|Занятие изменено|Class updated',
  added:'Жаңа сабақ|Добавлено занятие|New class',
  removed:'Сабақ алынып тасталды|Занятие отменено|Class removed',
  many:'Кестедегі өзгерістер|Изменений в расписании|Schedule changes',
  decision:'Өтінім|Заявка|Request'
 }
 const describe=l=>[text(abbr[l.day]),l.slots,l.rooms].join(' · ')
 const details=row||old||decision?.before
 const parts=[]
 if(details)parts.push(details.subjects)
 if(old&&row){
  if(old.subjects!==row.subjects)parts[0]=old.subjects+' → '+row.subjects
  if(old.day===row.day&&old.slots===row.slots&&old.rooms!==row.rooms){
   parts.push(text(abbr[row.day])+' '+row.slots)
   parts.push(old.rooms+' → '+row.rooms)
  }else if(describe(old)!==describe(row))parts.push(describe(old)+' → '+describe(row))
  const who=view.role==='teacher'?'groups':'teachers'
  if(old[who]!==row[who])parts.push(old[who]+' → '+row[who])
 }else if(decision?.targetDate){
  const label=d=>tStamp(d,{day:'numeric',month:'short',year:'numeric'})
  parts.push(label(decision.date)+' · '+decision.before.slots+' · '+decision.before.rooms+' → '+label(decision.targetDate)+' · '+decision.changeLabels.slots+' · '+decision.changeLabels.rooms)
 }else if(details)parts.push(describe(details))

 return `<div class="changed" role="status">${ic('bell-ring')}<div><b>${text(titles[type])}${total?' · '+total:''}</b>
 ${decision?`<span class="pill ${esc(decision.status)}">${text(statuses[decision.status])}</span>`:''}
 ${parts.length?`<small>${esc(parts.join(' · '))}</small>`:''}
 ${decision?`<small>${requestResult(decision)}</small>${button('history',text(requestHistory),'link')}`:''}
 ${row&&day!==row.day?button('day:'+row.day,text(days[row.day])+ic('arrow-right'),'link'):''}
 ${view.automatic&&row&&decision?.status==='rejected'&&!decision.substitute&&decision.alternatives?.length?
  `<div class="retry"><small>${text('Басқа нұсқаны таңдаңыз|Попробуйте другой вариант|Try another option')}</small>
  ${decision.alternatives.map((choice,i)=>button('retry:'+i,describePlace(choice)+ic('arrow-right'),'link')).join('')}</div>`:''}</div>
 <button type="button" aria-label="${text(closeLabel)}" data-action="dismiss">${ic('x')}</button></div>`
}
function checkIdle(){
 if((view||entry)&&Date.now()-lastActivity>idleLimit)signOut('idle')
}
async function pullSchedule(){
 checkIdle()
 if(!view)return
 RoomBoard.refresh()
 const stamp=version
 const result=await action('me')
 if(stamp!==version||!view)return
 if(JSON.stringify(result)===JSON.stringify(view))return
 recent=changes({...view,lessons:KesteAI.week(view,weekDate||view.today)},{...result,lessons:KesteAI.week(result,weekDate||result.today)})||recent
 view=result
 draw()
}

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
  +item('phoneAI','sparkles',text('Көмекші|Помощник|Assistant'))
  +item('phoneProfile','user-round',text('Профиль|Профиль|Profile'))
}
function mobileProfile(){
 if(view.role==='teacher')teacherProfile()
 else{
  modal.innerHTML=dialogHeading(teacherLabels.profile)+`<div class="kt-identity"><b>${esc(view.name)}</b>
   <small>@${esc(view.username)}</small><p>${esc(view.organization)} · ${esc(view.city)}</p>
   <p>${esc(view.group.program)} · ${esc(view.group.faculty)}</p>${Studio.trigger(true)}</div>`
 }
 modal.insertAdjacentHTML('beforeend',button('logout',ic('log-out')+text('Шығу|Выйти|Log out'),'plain phone-logout'))
 icons()
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
phone.addEventListener('change',()=>{if(view){mobileNav();icons()}})
function teacherHeader(){
 const initials=view.name.trim().split(/\s+/).slice(0,2).map(s=>s.charAt(0)).join('')
 return `<div class="top">${logo}<div class="kt-school">${ic('landmark')}<span>${esc(view.organization)}</span></div>
  <div class="row kt-user">${language()}${Studio.trigger(true)}
   <button class="profile kt-profile" data-action="teacherProfile" aria-label="${kt('profile')}" title="${kt('profile')}">
   <span class="kt-avatar">${esc(initials)}</span><span class="kt-name"><b>${esc(view.name)}</b><small>${text(userLabels.teacher)}</small></span>${ic('chevron-down')}</button>
   <button type="button" class="kt-icon kt-exit" data-action="logout" aria-label="${text('Шығу|Выйти|Log out')}" title="${text('Шығу|Выйти|Log out')}">${ic('log-out')}<span>${text('Шығу|Выйти|Log out')}</span></button></div></div>`
}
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
   ${button('teacherPrint',ic('printer')+kt('print'),'kt-icon kt-print-label')}
  </div></div><div class="kt-dates${week?' phone-week-dates':''}">${days.map((d,i)=>teacherDayButton(anchor,i,false)).join('')}</div>`
}
function teacherDayButton(anchor,i,full){
 const stamp=tDate(anchor,i)
 const label=`${text(days[i])} · ${tStamp(stamp)}`
 return `<button type="button" data-drop-day="${i}" class="${stamp===view.today?'is-today':''}" data-action="day:${i}" aria-label="${label}" aria-pressed="${teacherMode==='day'&&day===String(i)}" ${stamp===view.today?'aria-current="date"':''}><span>${text(full?days[i]:abbr[i])}</span><b>${Number(stamp.slice(-2))}</b></button>`
}
function lessonAction(l,ix,live){
 const pending=view.requests.find(r=>r.lesson===l.id&&(!r.date||r.date===tDate(teacherWeek(),l.day))&&r.status==='pending')
 const flags=[live&&kt('now'),l.coverDate&&kt('cover'),l.moveDate&&text('Ауыстырылды|Перенесено|Moved'),pending&&text(statuses.pending)].filter(Boolean)
 return `<button type="button" draggable="${!l.coverDate&&!pending}" data-grab="${esc(l.id)}" data-action="lessonInfo:${esc(l.id)}" class="kt-lesson kt-c${ix%6}${live?' ongoing':''}${l.id===recent?.row?.id?' updated':''}" aria-label="${esc([l.subjects,l.groups,l.rooms,l.slots,...flags].join(' · '))}">
  <span class="kt-course" data-course="${esc(l.subjects)}">${esc(l.subjects)}</span>
  <span class="kt-meta"><b>${esc(l.groups)}</b><span>${ic('map-pin')}${esc(l.rooms)}</span></span>
  ${flags.length?`<span class="kt-flags">${flags.join(' · ')}</span>`:''}
 </button>`
}
function teacherInfo(id){
 const l=KesteAI.week(view,teacherWeek()).find(o=>o.id===id)
 if(!l)return
 const stamp=tDate(teacherWeek(),l.day)
 const request=view.requests.find(r=>(r.lesson===id&&(!r.date||r.date===stamp))||r.lesson===l.originalId&&l.originalId&&r.targetDate===stamp)
 const pending=request?.status==='pending'
 const choice=(action,icon,title,hint)=>button(action+':'+l.id,ic(icon)+`<span><b>${text(title)}</b><small>${text(hint)}</small></span>`+ic('chevron-right'),'kt-choice')
 const line=(i,s)=>`<p>${ic(i)}<b>${esc(s)}</b></p>`
 modal.innerHTML=dialogHeading('Сабақ|Занятие|Class')+`<div class="kt-detail" data-lesson="${esc(l.id)}">
  <small>${text(days[l.day])} · ${tStamp(stamp,{day:'numeric',month:'long'})}</small>
  <h3>${esc(l.subjects)}</h3>${line('clock-3',l.slots)}${line('users',l.groups)}${line('map-pin',l.rooms)}
  ${l.moveDate?line('calendar-check',text('Бастапқы күні|Перенесено с|Moved from')+' '+tStamp(l.movedFrom)):l.coverDate?line('calendar-check',kt('cover')+' · '+tStamp(stamp)):pending?line('clock',text(statuses.pending)):''}
  <div class="kt-detail-actions">${l.coverDate||pending?'':`
   <b>${text('Не істегіңіз келеді?|Что вы хотите сделать?|What would you like to do?')}</b>
   ${choice('move','calendar-clock','Сабақты ауыстыру|Перенести пару|Move class','Басқа күнді немесе бос уақытты таңдаңыз|Выбрать другую дату или свободное время|Choose a new date or time')}
   ${choice('swap','arrow-left-right','Екі сабақтың орнын ауыстыру|Поменять две пары местами|Swap two classes','Мысалы, 2-сабақты 4-сабақпен алмастыру|Например, вторую пару с четвёртой|For example, switch periods 2 and 4')}
   ${choice('roomOnly','door-open','Кабинетті ауыстыру|Сменить кабинет|Change room','Сабақ уақыты өзгермейді|Дата и время останутся прежними|Keep the date and time')}
   ${!l.moveDate&&view.automatic&&stamp>=view.today&&stamp<=KesteAI.shift(view.today,90)?choice('dateCover','user-round-plus','Бір сабаққа мұғалім табу|Найти замену на эту пару|Find one-time cover','Уақыт пен кабинет өзгермейді|Коллега проведёт эту пару вместо вас|A colleague teaches this class in your place'):''}
   ${!l.moveDate&&view.automatic?choice('weeklyCover','users','Оқытушыны апта сайын ауыстыру|Передать пару другому преподавателю|Reassign weekly class','Барлық аптаға|Изменится каждая неделя|Applies every week'):''}`}
   ${request||pending||l.moveDate?button('history',ic('history')+text(requestHistory),'link'):''}</div></div>`
 icons()
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function teacherDropError(code){
 const reason=DispatchUI.reason(code,lang)||text(messages[code]||messages.invalid)
 const box=modal.open?modal.querySelector('.kt-detail'):main.querySelector('.kt-how')
 if(box){
  const warn=document.createElement('div')
  warn.className='kt-drop-error';warn.setAttribute('role','alert')
  warn.textContent=reason
  box.querySelector('.kt-drop-error')?.remove()
  box.append(warn);warn.scrollIntoView({block:'nearest'})
 }
}
let checkingDrop=false
DispatchUI.drag(main,async(id,d,slot,cell)=>{
 if(view?.role!=='teacher'||checkingDrop||modal.open)return
 const current=view,anchor=teacherWeek()
 const l=KesteAI.week(view,anchor).find(o=>o.id===id)
 if(!l||l.coverDate)return
 slot=slot||l.slotId
 if(d===l.day&&slot===l.slotId)return
 const from=tDate(anchor,l.day),to=tDate(anchor,d)
 if(from<view.today||to<view.today)return teacherDropError('elapsed')
 if(from>KesteAI.shift(view.today,90)||to>KesteAI.shift(view.today,90))return teacherDropError('invalid')
 checkingDrop=true;cell.classList.add('checking-drop')
 try{
  const result=await action('freeOptions',{lesson:id,before:l,day:d,sourceDate:from,targetDate:to})
  if(view!==current||modal.open||!cell.isConnected)return
  const period=result.periods.find(p=>p.slot===slot)
  if(!period?.rooms.length)return teacherDropError(period?.code||'no_rooms')
  propose(l,null,period.swap?'swap':'move',{from,to,d,slot,once:true,comment:'',drag:true,result})
 }catch(e){
  if(view===current)teacherDropError(e.message)
 }finally{checkingDrop=false;cell.classList.remove('checking-drop')}
})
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
   return `<td data-drop-day="${i}" data-drop-slot="${esc(s.id)}" class="${tDate(anchor,i)===view.today?'kt-today-col':''}">${shown?card(l):isGap(i,j)?gapLabel:l?`<span class="kt-dash kt-other">${ic('users')}${esc(l.groups)}</span>`:'<span class="kt-dash">—</span>'}</td>`
  }).join('')}</tr>`).join('')}</tbody></table></div>`
 const daily=i=>{
  const rows=list.filter(l=>Number(l.day)===i)
  if(!rows.length&&week)return ''
  return `<section class="kt-agenda"><h2>${text(days[i])}, ${tStamp(tDate(anchor,i),{day:'numeric',month:'long'})}<small>${countText(rows.length)}</small></h2>
   ${rows.length?slots.map((s,j)=>{
    const l=weekdayRows[i].get(s.id)
    const show=l&&(!teacherGroup||tGroup(l)===teacherGroup)
    if(!show&&!isGap(i,j)&&week)return ''
    return `<div data-drop-day="${i}" data-drop-slot="${esc(s.id)}" class="kt-period${show&&active(l)?' current':''}">${slotTime(s.name)}${show?card(l):isGap(i,j)?gapLabel:`<span class="kt-dash">${l?esc(l.groups):text('Бос уақыт|Свободно|Free')}</span>`}</div>`
   }).join(''):noLessons}</section>`
 }
 const pending=view.requests.filter(r=>r.status==='pending').length
 const tool=(icon,title,hint)=>ic(icon)+`<span><b>${text(title)}</b><small>${text(hint)}</small></span>`
 main.innerHTML=`<section class="schedule kt">
  <div class="kt-head"><div><h1>${text('Менің кестем|Моё расписание|My schedule')}</h1>${syncBadge(lang,linkState)}</div></div>
  <div class="kt-tools">
   <button type="button" data-open-rooms>${tool('door-open','Кабинетті броньдау|Забронировать кабинет|Book a room','Бос уақыт пен кабинеттер|Найти свободное время и кабинет|Find a free room and time')}</button>
   <button type="button" data-action="history">${tool('history',requestHistory,'Шешім мен себебін көру|Статусы и причины решений|Check decisions and reasons')}${pending?`<b>${pending}</b>`:''}</button>
   ${view.automatic?`<button type="button" class="sick-day" data-ai="absence">${tool('heart-pulse','Ауырып қалдым|Я заболел|I’m sick','Бір күнге мұғалім табу|Найти замену на день|Find cover for a day')}</button>`:''}
   <button type="button" data-ai="ask">${tool('sparkles','ЖИ көмекшісі|Спросить ИИ|Ask AI','Кесте туралы сұрақтар|Помощь по расписанию|Get timetable help')}</button>
  </div>
  ${changeCard()}<div role="alert"></div>
  ${Studio.widgets(next,all)}
  ${teacherToolbar(anchor,groups)}
  <p class="kt-how" role="status">${ic('mouse-pointer-click')}${text('Сабақты басқа уақытқа сүйреңіз немесе басыңыз. Бос емес ұяшыққа сүйресеңіз, алмасуды тексереміз.|Перетащите пару на нужное время или нажмите на неё. Если ячейка занята, проверим возможность обмена.|Drag a class to a time or tap it. If the cell is taken, we’ll check for a swap.')}</p>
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
 if(k==='dateCover'){
  const l=KesteAI.week(view,teacherWeek()).find(x=>x.id===id)
  modal.close()
  if(l)openAssistant('absence',{id,date:tDate(teacherWeek(),l.day)})
  return true
 }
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
 if(view?.role!=='teacher'||document.hidden||modal.open||checkingDrop||main.classList.contains('drag-active')||document.querySelector('.k-ai[open]'))return
 if(teacherDate!==new Date().toDateString()){
  pullSchedule().catch(()=>{})
  return
 }
 if(teacherMinute!==tClock()&&!document.activeElement?.matches('input,select')){
  const focused=main.contains(document.activeElement)?document.activeElement.dataset.action:null
  renderTeacher()
  Studio.paint()
  icons()
  if(focused)Array.from(main.querySelectorAll('[data-action]')).find(b=>b.dataset.action===focused&&b.getClientRects().length)?.focus({preventScroll:true})
 }
},15000)

const noticeTitle='Хабарламалар|Уведомления|Notifications'
const unreadNotices=()=>view.notices.filter(n=>!n.seen)
const deviceKey='go.push.device'
let pushInfo=null,pushBusy=false,pushMessage='',pushRegistration=null,subscription=null
function deviceId(){
 let id=localStorage.getItem(deviceKey)
 if(!id){
  id=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
  localStorage.setItem(deviceKey,id)
 }
 return id
}
function pushSupport(){
 if(!window.isSecureContext)return 'Сайтты HTTPS арқылы ашыңыз.|Откройте сайт по защищённому адресу HTTPS.|Open the site over HTTPS.'
 if((/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)&&
    !navigator.standalone&&!matchMedia('(display-mode: standalone)').matches)
  return 'Safari → Бөлісу → Басты экранға қосу. Keste Go белгішесін ашыңыз.|В Safari нажмите «Поделиться» → «На экран Домой». Откройте Keste Go с новой иконки.|In Safari, tap Share → Add to Home Screen. Open Keste Go from its icon.'
 if(!navigator.serviceWorker||!window.PushManager||!window.Notification||!Notification.requestPermission)
  return 'Бұл браузер push хабарламаларын қолдамайды.|Браузер не поддерживает push-уведомления.|This browser does not support push notifications.'
 if(Notification.permission==='denied')return 'Құрылғы баптауларында хабарламаларға рұқсат беріңіз.|Разрешите уведомления для Keste Go в настройках устройства или браузера.|Allow notifications in your browser or device settings.'
 return ''
}
function browserAlerts(){
 const help=pushSupport()
 if(help)return text(help)
 if(pushBusy)return text('Күте тұрыңыз…|Подождите…|Please wait…')
 if(!pushInfo)return text(pushMessage||'Тексерудеміз…|Проверяем подключение…|Checking…')
 const enabled=subscription&&pushInfo.state!=='off'&&Notification.permission==='granted'
 const hint=enabled?'Сайтты жапсаңыз да, хабарламалар келеді. Аккаунттан шықсаңыз, олар өшеді.|Можно закрыть сайт. Кнопка «Выйти» отключит уведомления на этом устройстве.|You can close the site. Signing out turns alerts off on this device.':
 'Сайт жабық болса да, өзгерістер туралы біліңіз.|Узнавайте об изменениях, даже когда сайт закрыт.|Get alerts even when the site is closed.'
 const error=pushInfo.state==='failed'?'Хабарлама жіберілмеді. Қайта қосып көріңіз.|Не удалось отправить. Отключите уведомления и включите снова.|Sending failed. Turn alerts off and on again.':
  pushInfo.state==='retry'?'Жеткізуді қайталаймыз.|Повторяем отправку.|Retrying delivery.':''
 return button('alertToggle',ic(enabled?'bell-off':'bell')+text(enabled?'Хабарламаларды өшіру|Отключить на устройстве|Disable on this device':'Хабарламаларды қосу|Включить на устройстве|Enable on this device'))+
  (enabled?button('pushTest',text('10 секундтан кейін тексеру|Проверить через 10 секунд|Test in 10 seconds')):'')+
  `<small>${text(hint)}</small>`+(pushMessage||error?`<small role="status"><b>${text(pushMessage||error)}</b></small>`:'')
}
function paintPush(){
 const box=modal.querySelector('.kg-browser')
 if(box){box.innerHTML=browserAlerts();icons()}
}
async function pushAction(kind){
 if(pushBusy||pushSupport()||view?.role!=='student')return
 const stamp=version,device=deviceId()
 pushBusy=true;pushMessage='';paintPush()
 try{
  if(kind==='status'){
   const [info,reg]=await Promise.all([action('pushStatus',{device}),navigator.serviceWorker.register('/go-push.js')])
   await navigator.serviceWorker.ready
   const current=await reg.pushManager.getSubscription()
   if(stamp!==version)return
   pushRegistration=reg;subscription=current;pushInfo=info
  }else if(kind==='pushTest'){
   const info=await action('pushTest',{device})
   if(stamp!==version)return
   pushInfo=info
   pushMessage='Сайтты жабыңыз. Тексеру 10 секундтан кейін басталады.|Закройте сайт. Отправим проверочное уведомление через 10 секунд.|Close the site. We’ll send a test in 10 seconds.'
  }else if(subscription&&pushInfo.state!=='off'&&Notification.permission==='granted'){
   const current=subscription
   await action('pushRemove',{device})
   if(stamp!==version)return
   pushInfo.state='off';subscription=null
   await current.unsubscribe()
  }else{
   const permission=await Notification.requestPermission()
   if(stamp!==version||permission!=='granted')return
   const key=Uint8Array.from(atob(pushInfo.public.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0))
   const current=await pushRegistration.pushManager.getSubscription()
   if(stamp!==version)return
   if(current&&String(new Uint8Array(current.options.applicationServerKey))!==String(key))await current.unsubscribe()
   if(stamp!==version)return
   const sub=await pushRegistration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
   if(stamp!==version)return
   const info=await action('pushSubscribe',{device,subscription:sub.toJSON(),lang,public:pushInfo.public})
   if(stamp!==version)return
   subscription=sub;pushInfo=info
  }
 }catch(e){
  if(stamp!==version)return
  pushMessage=({
   pushProvider:'Басқа браузерді қолданыңыз.|Эта служба уведомлений не поддерживается. Попробуйте другой браузер.|Unsupported notification provider. Try another browser.',
   pushBusy:'Бір минут күтіңіз.|Уже есть отправка. Повторите проверку через минуту.|A delivery is pending. Try again in a minute.',
   pushOffline:'Серверде push өшірілген.|На сервере не установлена служба Web Push.|Web Push is unavailable on this server.',
   pushLimit:'Құрылғылар саны шектелген.|Достигнут лимит в 10 устройств.|The 10-device limit has been reached.'
  })[e.message]||'Қосылмады. Интернет пен рұқсатты тексеріңіз.|Не удалось подключиться. Проверьте интернет и разрешение на уведомления.|Could not connect. Check your network and notification permissions.'
 }finally{
  if(stamp===version){pushBusy=false;paintPush()}
 }
}
if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('message',e=>{
 if(e.data!=='open-notices')return
 checkIdle()
 if(view?.role==='student'){
  if(modal.open)modal.close()
  showNotices();pullSchedule().catch(()=>{})
 }else if(!view)location.hash='notices'
})
function changeHeading({before:a,after:b}){
 if(!a)return text('Сабақ қосылды|Добавлено занятие|Class added')
 if(!b)return text('Сабақ алынып тасталды|Занятие отменено|Class removed')
 if(a.date!==b.date||a.day!==b.day||a.slots!==b.slots)return text('Сабақ уақыты өзгерді|Занятие перенесено|Class rescheduled')
 if(a.subjects!==b.subjects)return text('Пән өзгерді|Изменился предмет|Subject changed')
 if(a.teachers!==b.teachers)return text('Оқытушы ауысты|Замена преподавателя|Teacher changed')
 return text('Кабинет өзгерді|Смена кабинета|Room changed')
}
function noticeCard(n,brief=false){
 const ended=n.kind==='hidden'
 const title=ended?text('Кесте жарияланымнан алынды|Расписание снято с публикации|Schedule unpublished'):
  n.kind==='published'?text('Кесте жарияланды|Расписание опубликовано|Schedule published'):
  n.total>1?text('Кестедегі өзгерістер|Изменений в расписании|Schedule changes')+' · '+n.total:changeHeading(n.changes[0])
 const created=new Date(n.created*1000).toLocaleString(['kk-KZ','ru-RU','en-GB'][lang],{dateStyle:'medium',timeStyle:'short'})
 const details=n.changes.slice(0,brief?1:n.changes.length).map(({before,after},i)=>{
  const lesson=after||before
  const line=(l,label)=>{
   if(!l)return ''
   const when=l.date?tStamp(l.date,{day:'numeric',month:'long',year:'numeric'}):text(days[l.day])
   return `<div class="kg-line"><strong>${text(label)}</strong><div>${esc(when)} · ${esc(l.slots)}<br>${esc([l.rooms,l.teachers].filter(Boolean).join(' · '))}</div></div>`
  }
  const name=before&&after&&before.subjects!==after.subjects?before.subjects+' → '+after.subjects:lesson.subjects
  const jump=after&&view.published?button('noticeDay:'+n.id+'-'+i,text('Кестеден көру|Открыть в расписании|Show in schedule')+ic('arrow-right')):''
  return `<div class="kg-lesson"><b>${esc(name)}</b>${lesson.date?'':`<small>${text('Апта сайын|Каждую неделю|Every week')}</small>`}
    ${line(before,'Бұрын|Было|Before')}${line(after,'Қазір|Стало|Now')}${jump}</div>`
 }).join('')
 return `<div class="kg-notice ${n.seen?'':'kg-new'}">
 <div class="kg-head">${ic(n.seen?'bell':'bell-ring')}<b>${title}</b><time>${esc(created)}</time></div>
 ${details}
 ${!brief&&n.total>n.changes.length?`<small>${text('Алғашқы 20 өзгеріс көрсетілген.|Показаны первые 20 изменений. Остальные видны в расписании.|Showing the first 20 changes. See your schedule for the rest.')}</small>`:''}
 ${!n.seen?`<div class="kg-buttons">
 ${brief&&(n.total>1||unreadNotices().length>1)?button('notices',text('Барлығын көру|Показать все|Show all')):''}
 ${!brief||n.total<=1?button('noticeRead:'+n.id,ic('check')+text('Оқылды|Прочитано|Mark as read')):''}</div>`:''}</div>`
}
function noticeBell(){
 const count=unreadNotices().length
 return button('notices',ic('bell')+text(noticeTitle)+(count?`<b>${count}</b>`:''),'kg-bell')
}
function showNotices(){
 if(view?.role!=='student')return
 if(!modal.open)pushAction('status')
 const scroll=modal.open?modal.scrollTop:0
 modal.innerHTML=dialogHeading(noticeTitle)+`<div class="kg-inbox">
 <div class="kg-browser">${browserAlerts()}</div>
 ${unreadNotices().length?button('noticeRead:all',ic('check-check')+text('Барлығын оқылды деп белгілеу|Отметить все как прочитанные|Mark all as read')):''}
 <div role="alert"></div>
 ${view.notices.map(n=>noticeCard(n)).join('')||`<p>${text('Тобыңыздың кестесі өзгерсе, осы жерден көресіз.|Здесь появятся изменения в расписании вашей группы.|Changes to your group’s schedule will appear here.')}</p>`}</div>`
 icons()
 if(!modal.open)modal.showModal()
 modal.scrollTop=scroll
}
async function readNotices(id){
 const ids=unreadNotices().filter(n=>id==='all'||id===n.id).map(n=>n.id)
 if(!ids.length)return
 const stamp=version
 try{
  await action('readNotices',{ids})
  if(version!==stamp)return
  for(const n of view.notices)if(ids.includes(n.id))n.seen=true
  draw()
 }catch(e){if(stamp===version)displayError(e,modal.open?modal:main)}
}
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
  <div class="room">${ic('map-pin')}${esc(l.rooms)}${l.moveDate?' · '+text('Ауыстырылды|Перенесено|Moved'):l.coverDate?' · '+text('Алмастыру|Замена|Cover'):''}</div></article>`
 }
 main.innerHTML=`<div class="board"><aside class="profile">
 <div class="profile-top"><div class="symbol">${ic('graduation-cap')}</div><span>${text(userLabels[view.role])}</span></div>
 <h2>${esc(view.name)}</h2><p>@${esc(view.username)}</p>
 <div class="info">${ic('landmark')}<div><b>${esc(view.organization)}</b><small>${esc(view.city)}</small></div></div>
 <div class="ai-tools">${KesteAI.launch(text,ic)}${Studio.trigger(true)}</div>
 <div class="info">${ic('book-open')}<div><b>${esc(view.group.program)}</b><small>${esc(view.group.faculty)}</small></div></div></aside>
 <section class="schedule"><div class="between kg-heading"><h1>${text('Менің кестем|Моё расписание|My schedule')}</h1>${syncBadge(lang,linkState)}${view.notices?noticeBell():''}</div>
 <div class="phone-group">${ic('graduation-cap')}<b>${esc(view.name)}</b><span>${esc(view.organization)}</span></div>
 ${view.notices?`<div class="kg-summary" role="status">${unreadNotices().length?noticeCard(unreadNotices()[0],true):''}</div>`:changeCard()}
 ${RoomBoard.trigger(text,ic,true)}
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
 if(view){Studio.sync();timetable();Studio.paint()}
 else account()
 if(modal.open&&modal.querySelector('.request-history'))showHistory()
 if(modal.open&&modal.querySelector('.kg-inbox'))showNotices()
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
function displayError(e,container=main){
 const out=container.querySelector('[role=alert]')
 if(out)out.textContent=text(messages[e.message]||messages.invalid)
}
function signOut(reason){
 RoomBoard.close()
 Studio.dispose()
 KesteAI.dispose();weekDate='';teacherGroup=''
 live?.stop();live=null;recent=null;linkState='waiting'
 const device=!reason&&view?.role==='student'?localStorage.getItem(deviceKey):null
 const closing=token?action('logout',{device}).catch(()=>{}):null
 pushInfo=pushRegistration=subscription=null;pushBusy=false;pushMessage=''
 sessionStorage.removeItem('go.token');sessionStorage.removeItem('go.last')
 token='';view=entry=null;mode='signin';version++
 modal.close();modal.innerHTML='';main.innerHTML=''
 draw();window.scrollTo(0,0)
 if(reason)displayError(Error(reason))
 return closing
}
function openView(result,restore=false){
 weekDate=''
 token=result.token
 sessionStorage.setItem('go.token',token)
 if(!restore)lastActivity=Date.now()
 sessionStorage.setItem('go.last',String(lastActivity))
 view=result.view;entry=null;mode='schedule';version++;day='all'
 teacherGroup=''
 if(view.role==='teacher'){
  teacherMode=matchMedia('(max-width: 900px)').matches?'day':'week'
  day=dayIndex(view.today)
 }else if(phone.matches)day=dayIndex(view.today)
 Studio.start()
 draw();window.scrollTo(0,0)
 live?.stop()
 live=followChanges({token},pullSchedule,signOut,setLink)
 if(location.hash==='#notices'){
  history.replaceState(null,'',location.pathname)
  if(view.role==='student')showNotices()
 }
}
const requestTitle='Сабақты өзгерту|Изменить занятие|Change class'
const requestHistory='Менің өтінімдерім|Мои заявки|My requests'
const weekly='Апталық кесте өзгереді.|Изменение будет повторяться каждую неделю.|This changes the recurring weekly schedule.'
const describePlace=(entry,labels)=>esc(DispatchUI.place(entry,view.catalog,lang,labels))
const describeLesson=l=>esc([text(days[l.day]),l.slots,l.rooms].join(' · '))
function teacherPanel(){
 const info=view.automatic
  ?'Уақытты ауыстыруды немесе басқа оқытушыны сұраңыз. Жүйе екі жақтың да кестесіндегі бос аралықтарды тексереді.|Попросите перенос или замену. Система проверит окна у групп и преподавателей.|Request a move or a substitute. The system checks for gaps for groups and teachers.'
  :'Сабақты ауыстыру үшін өтінім беріңіз. Өзгерісті әкімші бекітеді.|Вы можете предложить перенос своего занятия. Изменение появится после одобрения администратора.|You can request a change to one of your classes. Changes appear after admin approval.'
 return `<div class="teacher-panel guide">
 <div><b class="review-label">${ic(view.automatic?'scan-line':'clock')}${text(view.automatic?'Автоматты тексеру|Автопроверка|Automatic review':'Әкімші тексереді|Проверяет администратор|Admin review')}</b>
 <p>${text(info)}</p>
 ${button('history',ic('history')+text(requestHistory)+`<span>${view.requests.length}</span>`,'link')}</div>
 ${view.automatic||view.available?`<div class="availability">
 <label>${text('Басқа оқытушыны алмастыра аламын|Готовность к заменам|Available to cover')}
 <input type="checkbox" role="switch" name="available" aria-describedby="cover-info" ${view.available?'checked':''}></label>
 <p id="cover-info">${text('Келіссеңіз, жүйе осы оқу орнындағы кез келген топқа өз пәндеріңіз бойынша апта сайын сабақ беруді автоматты түрде тағайындай алады.|Если включить, система сможет автоматически добавить в ваше еженедельное расписание занятия по вашим предметам у любой группы этого учебного заведения.|If enabled, the system can automatically add weekly classes in your subjects for any group at this institution.')}</p>
 <div role="alert"></div></div>`:''}</div>`
}
async function setAvailability(input){
 if(view?.role!=='teacher')return
 const stamp=version
 input.disabled=true
 try{
  const result=await action('availability',{available:input.checked})
  if(stamp!==version)return
  version++
  recent=changes(view,result)||recent
  view=result
  draw()
  $('.availability input')?.focus({preventScroll:true})
  live?.refresh()
 }catch(err){
  if(stamp!==version)return
  if(['session','revoked'].includes(err.message))return signOut(err.message)
  input.checked=!!view.available
  input.disabled=false
  displayError(err,$('.availability')||main)
 }
}
function decisionReason(item){
 if(!item.code||item.status==='superseded')return ''
 if(['metadata','manual'].includes(item.code)&&item.status!=='pending')return ''
 return esc(DispatchUI.reason(item.code,lang))
}
function requestResult(item){
 const lines=[]
 const reason=decisionReason(item)
 if(reason)lines.push(reason)
 if(item.substituteName)lines.push(esc(item.substituteName))
 return lines.join(' · ')
}
function dialogHeading(title){
 return `<div class="between"><h2 id="dialog-title">${text(title)}</h2><button type="button" data-action="close" aria-label="${text(closeLabel)}" class="plain">${ic('x')}</button></div>`
}
function showHistory(){
 if(view?.role!=='teacher')return
 const date=new Intl.DateTimeFormat(['kk-KZ','ru-RU','en-GB'][lang],{dateStyle:'medium',timeStyle:'short'})
 const row=item=>{
  const l=item.before
  const approved=item.status==='approved'
  const target=item.substitute?text('Басқа оқытушы|Другой преподаватель|Another teacher'):(item.targetDate?esc(item.targetDate)+' · ':'')+describePlace(item.changes,item.changeLabels)+
   (item.swapBefore?'<br>↔ '+esc(item.swapBefore.subjects)+' · '+(item.targetDate?esc(item.date)+' · ':'')+describePlace(item.swapChanges,item.swapLabels):'')
  const explanation=decisionReason(item)
  const line=(label,value)=>`<div><dt>${text(label)}</dt><dd>${value}</dd></div>`
  return `<li>
   <div class="between"><span class="pill ${esc(item.status)}">${text(statuses[item.status])}</span>${item.created?`<small>${esc(date.format(item.created*1000))}</small>`:''}</div>
   <b>${esc(l.subjects)} · ${esc(l.groups)}${item.date?' · '+esc(item.date):''}</b>
   <dl>${line('Бұрын|Было|Before',describeLesson(l))}
    ${line('Сұраныс|Запрос|Requested',target)}
    ${approved?line('Бекітілді|Результат|Result',item.substitute?esc(item.substituteName)||target:(item.targetDate?esc(item.targetDate)+' · ':'')+describePlace(item.applied||item.changes,item.appliedLabels||item.changeLabels)):''}
    ${item.reason?line('Себеп|Причина|Reason',esc(item.reason)):''}</dl>
   ${explanation?`<p>${explanation}</p>`:''}
  </li>`
 }
 const contents=view.requests.map(row).join('')
 if(modal.open&&modal.querySelector('.request-history')){
  modal.querySelector('.request-history').innerHTML=contents
  modal.querySelector('.history-empty').hidden=view.requests.length>0
  return
 }
 modal.innerHTML=`${dialogHeading(requestHistory)}<ol class="request-history" aria-live="polite">${contents}</ol>
 <p class="history-empty" ${view.requests.length?'hidden':''}>${text('Сіз әлі өтінім жібермедіңіз.|Вы пока не отправляли заявок.|You haven’t submitted any requests yet.')}</p>`
 icons()
 modal.showModal()
 modal.scrollTop=0
}
function propose(l,retry,kind='move',previous=null){
 if(!l||view?.role!=='teacher')return
 const auto=!!view.automatic
 const items=k=>view.catalog[k].map(o=>[o.id,o.name])
 const original={day:String(l.day),slots:l.slotId,rooms:l.roomId}
 const unchanged=choice=>Object.keys(original).every(key=>original[key]===choice[key])
 const ask='Жіберу|Отправить заявку|Submit request'
 const periodNum=id=>view.catalog.slots.findIndex(s=>s.id===id)+1
 const periodName=id=>text(`${periodNum(id)}-сабақ|${periodNum(id)}-я пара|Class ${periodNum(id)}`)
 const roomName=id=>view.catalog.rooms.find(r=>r.id===id)?.name||'—'
 const sourceNumber=periodNum(l.slotId)
 const swapOnly=kind==='swap',roomOnly=kind==='roomOnly',substitute=kind==='weeklyCover'
 const title={move:'Сабақты ауыстыру|Перенести пару|Move class',swap:'Сабақтардың орнын ауыстыру|Обменять пары|Swap classes',roomOnly:'Кабинетті ауыстыру|Сменить кабинет|Change room',weeklyCover:'Басқа оқытушыны табу|Найти преподавателя на все недели|Find weekly cover'}[kind]
 const last=KesteAI.shift(view.today,90)
 const stamp=tDate(teacherWeek(),l.day)
 const occurrences=Array.from({length:14},(_,i)=>KesteAI.shift(KesteAI.monday(view.today),Number(l.day)+7*i))
  .filter(s=>s>=view.today&&s<=last&&(s!==view.today||tTimes(l.slots)[0]>tClock())&&(!view.dateRows?.[s]||view.dateRows[s].some(o=>o.id===l.id&&!o.coverDate)))
 if(l.moveDate){
  if(!occurrences.includes(l.moveDate))return teacherDropError('elapsed')
  occurrences.splice(0,occurrences.length,l.moveDate)
 }
 const source=occurrences.includes(stamp)?stamp:occurrences[0]
 let once=!!source&&!retry&&!substitute,swap=null,dateRevision
 const dateTitle=s=>text(abbr[dayIndex(s)])+', '+tStamp(s,{day:'numeric',month:'short',year:'numeric'})
 const sourceLabel='Бастапқы сабақтың күні|Исходная дата пары|Original class date'
 modal.innerHTML=`<form class="proposal">
 ${dialogHeading(title)}
 <div class="class-summary"><b>${esc(l.subjects)} · ${esc(l.groups)}</b><small>${periodName(l.slotId)} · ${describeLesson(l)}</small></div>
 <div class="target" ${substitute?'hidden':''}>
 <div class="scope-switch" ${source&&!l.moveDate?'':'hidden'}>
 <button type="button" name="once" aria-pressed="${once}">${text('Бір рет|Только один раз|Just once')}</button>
 <button type="button" name="repeat" aria-pressed="${!once}">${text('Әр аптада|Каждую неделю|Every week')}</button></div>
 <small class="scope-help"></small>
 <div class="date-fields">
 ${select('sourceDate',sourceLabel,occurrences.map(s=>[s,dateTitle(s)]),source)}
 <label ${roomOnly?'hidden':''}>${text(swapOnly?'Екінші сабақтың күні|Дата второй пары|Other class date':'Жаңа күн|На какую дату?|New date')}<input type="date" name="targetDate" min="${view.today}" max="${last}" required value="${source||view.today}"></label></div>
 ${select('day','Жаңа апта күні|Новый день недели|New weekday',days.map((x,i)=>[i,text(x)]),l.day)}
 <input type="hidden" name="slots" value="${esc(l.slotId)}">
 <section class="free-grid" aria-live="polite"></section>
 <label class="free-room"><span></span><select name="rooms" required>${options(items('rooms'),l.roomId)}</select></label>
 ${auto?`<label class="flexible"><input name="flex" type="checkbox">${text('Қажет болса, сол күнгі ең жақын қолайлы уақытты немесе басқа кабинетті автоматты түрде таңдауға келісемін|Разрешаю автоматически подобрать ближайшее время или другой кабинет в тот же день|Allow the nearest available time or another room on the same day')}</label>`:''}
 </div>
 ${auto?`<p class="cover-details" ${substitute?'':'hidden'}>${text('Уақыт пен кабинет өзгермейді. Жүйе осы пәнді оқытатын және келісім берген әріптесті іздейді. Мақұлданса, сабақ оның апталық кестесіне ауысады.|Время и кабинет сохранятся. Система найдёт свободного коллегу, который ведёт этот предмет и согласился на замены. При одобрении пара перейдёт в его еженедельное расписание.|Time and room stay the same. The system looks for an available colleague who teaches this subject and opted in. If approved, this weekly class moves to their schedule.')}</p>
 `:''}
 <div class="move-review">
 <div class="move-path" hidden aria-live="polite"></div>
 <div class="assessment" role="status" aria-live="polite"></div>
 <label class="reason-field"><span></span><textarea name="reason" maxlength="350" rows="2"></textarea></label>
 <div role="alert"></div>
 <button type="submit" class="dark">${text(ask)}</button></div></form>`
 const form=modal.querySelector('form')
 const fields=form.elements
 const alert=form.querySelector('[role=alert]')
 const submit=form.querySelector('.dark')
 const assessment=form.querySelector('.assessment')
 const grid=form.querySelector('.free-grid'),roomLabel=form.querySelector('.free-room')
 const path=form.querySelector('.move-path')
 let sequence=0,timer,sending=false
 let loading=0
 const freeLabel='Бос кабинеттер|Свободные кабинеты|Available rooms'
 const noTimes='Бұл күні қолайлы уақыт жоқ. Басқа күнді таңдаңыз.|На этот день нет подходящих вариантов. Выберите другой день.|No suitable times on this day. Choose another day.'
 const reasons={
  elapsed:'Уақыт өтті|Уже началась|Already started',identical:'Дәл осы сабақ|Та же пара|Same class',peer_busy:'Әріптес бос емес|Коллега занят|Colleague busy',
  booked:'Бронь бар|Есть бронь|Reserved',
  group_busy:'Топ бос емес|Группа занята|Group busy',teacher_busy:'Сізде басқа сабақ бар|У вас другая пара|You teach another class',
  group_gap:'Топта үзіліс пайда болады|У группы появится окно|Creates a group gap',teacher_gap:'Оқытушыда үзіліс пайда болады|У преподавателя появится окно|Creates a teacher gap',
  limit:'Сабақ шегі|Лимит пар|Daily limit',day:'Демалыс|Выходной|Day off',
  dated:'Алмастыру бар|Уже есть замена|Cover scheduled',no_rooms:'Кабинет жоқ|Нет кабинетов|No rooms'
 }
 async function findFree(preferred=fields.slots.value,room=fields.rooms.value){
  if(substitute){updateChoice();return}
  const serial=++loading
  if(once)fields.day.value=dayIndex(fields.targetDate.value)
  const selectedDay=fields.day.value
  const valid=()=>serial===loading&&form.isConnected&&modal.open&&!substitute
  sequence++;clearTimeout(timer)
  submit.disabled=true
  if(assessment)assessment.hidden=true
  roomLabel.hidden=true;fields.rooms.disabled=true
  form.querySelector('.reason-field').hidden=true
  if(fields.flex)fields.flex.closest('label').hidden=true
  path.hidden=true;swap=null
  alert.textContent=''
  submit.textContent=text('Уақытты таңдаңыз|Выберите время|Select a time')
  if(once&&(!fields.targetDate.validity.valid||!fields.sourceDate.value)){
   grid.textContent=text('Алдағы 90 күннен күнді таңдаңыз.|Выберите дату в ближайшие 90 дней.|Choose a date within 90 days.');return
  }
  grid.textContent=text('Бос уақытты іздеу…|Ищем свободное время…|Finding free times…')
  try{
   const result=(serial===1&&previous?.result)||await action('freeOptions',{lesson:l.id,before:l,day:selectedDay,...dateFields()})
   if(!valid())return
   dateRevision=result.revision
   const sameDay=once?fields.sourceDate.value===fields.targetDate.value:selectedDay===String(l.day)
   const periods=result.periods.map((p,i)=>({...p,number:i+1})).filter(p=>roomOnly?p.slot===l.slotId:!sameDay||p.slot!==l.slotId)
   const times=new Map(items('slots'))
   const usable=p=>!!p.rooms.length&&!!p.swap===swapOnly
   const free=periods.filter(usable)
   const prompt=swapOnly?'Қай сабақпен ауыстырасыз?|С какой парой поменяться?|Which class to swap with?':'Жаңа уақытты таңдаңыз|Выберите новое время|Choose a new time'
   const label=p=>!p.rooms.length?text(reasons[p.code]||reasons.no_rooms):p.swap&&!swapOnly?text('Алмасуды көру|Посмотреть обмен|Preview swap'):p.swap?text('Алмасу|Обмен|Swap')+' '+sourceNumber+' ↔ '+p.number:swapOnly?text('Сабақ жоқ|Нет пары для обмена|No class to swap'):text('Бос уақыт|Свободно|Available')
   grid.innerHTML=roomOnly?'':`<strong>${text(prompt)}</strong>
    <div>${periods.map((p,i)=>`<button type="button" data-period="${i}" class="${p.swap?'swap-choice':''}" aria-pressed="false" ${usable(p)?'':!swapOnly&&p.swap?'data-exchange':'disabled'}>
    <span>${periodName(p.slot)}</span><b>${esc(times.get(p.slot))}</b>
    <small>${label(p)}</small>
    ${p.swap?`<small>${esc(p.swap.subject)}</small>`:''}
    ${usable(p)?`<small>${text('Бос кабинет|Свободных кабинетов|Free rooms')} · ${p.rooms.length}</small>`:''}</button>`).join('')}</div>`
   if(!roomOnly&&periods.some(p=>p.rooms.length&&!!p.swap!==swapOnly)){
    const switcher=document.createElement('button')
    switcher.type='button';switcher.className='switch-kind'
    switcher.textContent=text(swapOnly?'Бос уақытқа ауыстыру|Перейти к переносу на свободное время|Move to a free period':'Екі сабақтың орнын ауыстыру|Перейти к обмену двух пар|Swap two classes instead')
    const switchTo=slot=>{
     const from=fields.sourceDate.value,to=fields.targetDate.value,d=fields.day.value,comment=fields.reason.value
     propose(l,null,swapOnly?'move':'swap',{from,to,d,once,comment,slot})
    }
    switcher.onclick=()=>switchTo()
    grid.querySelectorAll('[data-exchange]').forEach(btn=>btn.onclick=()=>switchTo(periods[btn.dataset.period].slot))
    grid.append(switcher)
   }
   if(!free.length){
    fields.slots.value=''
    const help=roomOnly?text('Басқа бос кабинет жоқ.|Других свободных кабинетов нет.|No other rooms available.'):!swapOnly&&periods.some(p=>p.swap)?text('Бос уақыт жоқ. Күлгін батырманы басып, екі сабақты алмастырыңыз.|Свободного времени нет. Выберите фиолетовую пару, чтобы посмотреть обмен.|No free periods. Select a purple class to preview a swap.'):swapOnly&&!once?text('Осы күні алмасу мүмкін емес. Бір реттік алмасу үшін басқа күнді таңдаңыз.|Обмен в этот день невозможен. Для другой даты выберите «Только один раз».|No swaps this day. Choose Just once to switch dates.'):text(noTimes)
    grid.insertAdjacentHTML('beforeend',`<p class="no-period">${help}</p>`)
    submit.textContent=text('Қолайлы нұсқа жоқ|Нет доступных вариантов|No options available')
    return
   }
   const pick=(p,preferredRoom)=>{
    if(!valid()||sending||!p||!usable(p))return
    grid.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',String(periods[b.dataset.period]===p)))
    fields.slots.value=p.slot
    swap=p.swap||null
    if(fields.flex){
     fields.flex.closest('label').hidden=once||!!swap||roomOnly
     if(swap||roomOnly||once)fields.flex.checked=false
    }
    const ids=new Set(p.rooms)
    const rooms=items('rooms').filter(([id])=>ids.has(id))
    roomLabel.hidden=false;fields.rooms.disabled=false
    roomLabel.querySelector('span').textContent=(swap?text('Алмасудан кейінгі бос кабинеттер|Свободны после обмена|Free after swap'):text(freeLabel))+' · '+rooms.length
    if(!ids.has(preferredRoom))preferredRoom=ids.has(original.rooms)?original.rooms:rooms[0][0]
    fields.rooms.innerHTML=options(rooms,preferredRoom)
    updateChoice()
   }
   grid.onclick=e=>{
    const btn=e.target.closest('[data-period]')
    if(btn)pick(periods[btn.dataset.period],fields.rooms.value||original.rooms)
   }
   const desired=free.find(p=>p.slot===preferred)
   if(!desired&&previous?.drag&&preferred===previous.slot){
    fields.slots.value=''
    alert.textContent=text('Бұл уақыт қолжетімсіз. Басқа уақытты таңдаңыз.|Выбранное время недоступно. Выберите другое время.|This time is unavailable. Choose another period.')
   }else pick(desired||free[0],room)
  }catch(err){
   if(!valid())return
   if(['session','revoked'].includes(err.message))return signOut(err.message)
   grid.innerHTML=button('recheck',text('Қайталау|Повторить поиск|Retry search'),'link')
   grid.querySelector('button').onclick=()=>findFree()
   displayError(err,form)
  }
 }
 function updateChoice(){
  const ready=substitute||(!fields.rooms.disabled&&!!fields.rooms.value&&!!fields.slots.value)
  form.querySelector('.reason-field').hidden=!ready
  path.hidden=substitute||!ready
  fields.reason.required=!once&&!swap
  form.querySelector('.reason-field span').textContent=text(fields.reason.required?'Себеп (міндетті)|Причина (обязательно)|Reason (required)':'Түсініктеме (міндетті емес)|Комментарий (необязательно)|Comment (optional)')
  submit.textContent=text(ask)
  if(!path.hidden){
   const from=once?dateTitle(fields.sourceDate.value):text(days[l.day])
   const to=once?dateTitle(fields.targetDate.value):text(days[fields.day.value])
   const line=(subject,stamp,sid,rid)=>`<div><strong>${esc(subject)}</strong><span>${stamp} · ${periodName(sid)} · ${esc(view.catalog.slots.find(o=>o.id===sid)?.name)}<small>${esc(roomName(rid))}</small></span></div>`
   path.innerHTML=`<b>${text('Өзгерістен кейін|Как будет после изменения|After the change')}</b>`+
    line(l.subjects,to,fields.slots.value,fields.rooms.value)+(swap?line([swap.subject,swap.group].filter(Boolean).join(' · '),from,l.slotId,swap.returnRoom):'')
  }
  assessment.hidden=!ready
  submit.disabled=true
  if(!ready)return
  preview()
 }
 function dateFields(){
  return once?{sourceDate:fields.sourceDate.value,targetDate:fields.targetDate.value,dateRevision}:{}
 }
 function scope(value){
  once=value
  fields.once.setAttribute('aria-pressed',String(once))
  fields.repeat.setAttribute('aria-pressed',String(!once))
  fields.sourceDate.disabled=fields.targetDate.disabled=!once
  form.querySelector('.date-fields').hidden=!once
  fields.day.closest('label').hidden=once||roomOnly||swapOnly
  if(!once||roomOnly)fields.day.value=l.day
  if(roomOnly)fields.targetDate.value=fields.sourceDate.value
  const originalPassed=once&&!occurrences.includes(stamp)
  form.querySelector('.scope-help').textContent=once?text(originalPassed?
    'Таңдалған сабақ басталды немесе қолжетімсіз. Келесі сабақтың күнін тексеріңіз.|Выбранная пара уже началась или недоступна. Проверьте дату следующей пары.|This class already started or is unavailable. Check the next occurrence below.':
    'Басқа апталар өзгермейді.|Остальные недели останутся без изменений.|Other weeks stay unchanged.'):
    text(weekly)+(swapOnly?' '+text('Бір күн ішіндегі сабақтар ғана.|Обмен возможен в пределах одного дня.|Swap within the same weekday only.'):'')
  if(fields.flex){fields.flex.checked=false;fields.flex.closest('label').hidden=true}
 }
 fields.once.onclick=()=>{scope(true);findFree()}
 fields.repeat.onclick=()=>{scope(false);findFree()}
 fields.sourceDate.onchange=()=>{scope(true);findFree()}
 fields.targetDate.onchange=()=>findFree()
 fields.day.onchange=()=>findFree()
 fields.rooms.onchange=updateChoice
 if(fields.flex)fields.flex.onchange=updateChoice
 function payload(){
  const {day,slots,rooms}=fields
  return {...dateFields(),lesson:l.id,before:l,changes:substitute?original:{day:day.value,slots:slots.value,rooms:rooms.value},flex:!once&&!roomOnly&&!substitute&&!swap&&!!fields.flex?.checked,substitute,
   ...(!substitute&&swap?{swapId:swap.id,swapRevision:swap.revision,returnRoom:swap.returnRoom}:{})}
 }
 function preview(){
  const data=payload()
  const current=++sequence
  clearTimeout(timer)
  submit.disabled=true
  alert.textContent=''
  assessment.dataset.status=''
  if(!once&&!substitute&&unchanged(data.changes)){
   assessment.textContent=text(messages.same)
   return
  }
  assessment.textContent=text('Кестелер тексерілуде…|Проверяем расписание…|Checking schedules…')
  timer=setTimeout(async()=>{
   const valid=()=>current===sequence&&form.isConnected&&modal.open
   try{
    const result=await action('assess',data)
    if(!valid())return
    const titles={
     approved:'Алдын ала тексеруден өтті|Предварительная проверка пройдена|Preliminary check passed',
     rejected:'Өтінім қабылданбайды|Заявка будет отклонена|The request would be declined',
     pending:'Әкімші тексереді|Проверит администратор|Admin review needed'
    }
    const options=substitute||roomOnly||result.status!=='rejected'?[]:result.alternatives||[]
    const adjusted=result.applied&&['day','slots','rooms'].some(key=>result.applied[key]!==data.changes[key])
    assessment.dataset.status=result.status
    assessment.innerHTML=`<b>${ic(result.status==='approved'?'circle-check':result.status==='rejected'?'circle-alert':'clock')}${text(titles[result.status])}</b>
    <div>${requestResult(result)}</div>
    ${adjusted?`<strong>${describePlace(result.applied)}</strong>`:''}
    ${options.length?`<span>${text('Басқа уақытты таңдаңыз|Выберите свободный вариант|Choose an available option')}</span>
    ${options.map((choice,i)=>`<button type="button" data-alternative="${i}">${describePlace(choice)}${ic('arrow-right')}</button>`).join('')}`:''}`
    assessment.querySelectorAll('[data-alternative]').forEach(btn=>{
     btn.onclick=()=>{
      const choice=options[btn.dataset.alternative]
      fields.day.value=choice.day
      fields.flex.checked=false
      findFree(choice.slots,choice.rooms)
     }
    })
    icons()
    submit.disabled=result.status==='rejected'
    submit.textContent=text(submit.disabled?'Басқа нұсқаны таңдаңыз|Выберите другой вариант|Choose another option':
     result.status==='pending'?'Әкімшіге жіберу|Отправить администратору|Send to administrator':
     substitute?'Оқытушыны ауыстыру|Передать пару преподавателю|Reassign weekly class':
     swap?'Сабақтардың орнын ауыстыру|Подтвердить обмен|Confirm swap':
     roomOnly?'Кабинетті ауыстыру|Сменить кабинет|Change room':'Сабақты ауыстыру|Подтвердить перенос|Confirm move')
   }catch(err){
    if(!valid())return
    if(['session','revoked'].includes(err.message))return signOut(err.message)
    assessment.textContent=''
    displayError(err,form)
    if(err.message==='network'){
     assessment.innerHTML=button('recheck',text('Қайта тексеру|Повторить проверку|Check again'),'link')
     assessment.querySelector('button').onclick=preview
    }
   }
  },180)
 }
 if(previous){
  fields.sourceDate.value=previous.from;fields.targetDate.value=previous.to;fields.reason.value=previous.comment
  once=previous.once
 }
 scope(once)
 if(previous&&!once&&!swapOnly)fields.day.value=previous.d
 if(previous?.slot)fields.slots.value=previous.slot
 if(retry){
  for(const key of ['day','slots','rooms'])fields[key].value=retry[key]
  fields.reason.value=recent.decision.reason||''
 }
 if(substitute)fields.rooms.disabled=true
 form.onsubmit=async e=>{
  e.preventDefault()
  if(sending||submit.disabled)return
  const reason=fields.reason.value.trim()||(!substitute&&swap?text('Сабақтарды алмастыру|Обмен пар|Class swap')+' '+sourceNumber+' ↔ '+periodNum(fields.slots.value):'')
   if(!reason&&fields.reason.required){
   displayError(Error('invalid'),form)
   fields.reason.focus()
   return
  }
  const data=payload()
  const session=token
  sending=submit.disabled=true
  form.inert=true
  try{
   const result=await action('request',{...data,reason})
   if(session!==token)return
   const decision=result.requests.find(r=>r.lesson===l.id)
   if(decision?.targetDate&&decision.status==='approved'){
    weekDate=decision.targetDate;day=dayIndex(weekDate);teacherGroup=''
   }
   const row=decision?.targetDate?null:result.lessons.find(r=>r.id===l.id)
   version++
   recent=decision?{type:'decision',decision,row}:changes(view,result)
   view=result
   if(form.isConnected)modal.close()
   draw()
   const moved=previous?.drag&&decision?.status==='approved'&&Array.from(main.querySelectorAll('[data-drop-slot]')).find(el=>
    el.dataset.dropSlot===data.changes.slots&&el.dataset.dropDay===data.changes.day&&el.getClientRects().length)?.querySelector('[data-grab]')
   if(moved){
    moved.focus({preventScroll:true})
    const grid=moved.closest('.kt-grid')
    const focusArea=grid&&grid.offsetHeight<innerHeight-90?grid:moved
    focusArea.scrollIntoView({block:'center',behavior:'instant'})
    moved.classList.add('kt-just-moved')
   }else $('.changed')?.scrollIntoView({block:'nearest'})
   live?.refresh()
  }catch(err){
   if(session!==token)return
   if(['revoked','session'].includes(err.message))return signOut(err.message)
   displayError(err,form)
  }finally{
   sending=submit.disabled=form.inert=false
  }
 }
 icons()
 modal.showModal()
 modal.scrollTop=0
 findFree()
}
function openAssistant(initial,preselect){
  KesteAI.mount({initial,preselect,t:text,lang,esc,icon:ic,icons,api:action,role:view.role,view,run:async command=>{
   if(!view)return
   const [kind,id]=command.split(':')
   if(kind==='requests')return showHistory()
   if(kind==='move')return propose(view.lessons.find(l=>l.id===id))
   if(kind==='week'){
    weekDate=id;day='all'
    if(view.role==='teacher'){day=dayIndex(id);teacherMode='day';teacherGroup=''}
    try{await pullSchedule()}catch{}
    draw();$('.schedule')?.scrollIntoView()
   }
  }})
}
document.addEventListener('click',e=>{
 if(view&&e.target.closest('[data-open-rooms]')){
  const stamp=day==='all'?view.today:tDate(teacherWeek(),day)
  RoomBoard.open({role:view.role,api:action,icons,icon:ic,t:text,esc,stamp:stamp>=view.today&&stamp<=KesteAI.shift(view.today,90)?stamp:''})
  return
 }
 const ai=e.target.closest('[data-ai]')
 if(ai&&view){
  if(ai.dataset.ai==='absence'&&view.role==='teacher'){
   const selected=teacherMode==='day'&&day!=='all'?tDate(teacherWeek(),day):view.today
   openAssistant('absence',{date:selected>=view.today&&selected<=KesteAI.shift(view.today,90)?selected:view.today})
  }else openAssistant(ai.dataset.ai)
  return
 }
 if(e.target.name==='teacherDate'){
  try{e.target.showPicker?.()}catch{}
  return
 }
 const b=e.target.closest('button[data-action]')
 if(!b)return
 const [k,id]=b.dataset.action.split(':')
 if(view?.role==='student'&&view.notices){
  if(k==='notices'){showNotices();return}
  if(k==='alertToggle'||k==='pushTest'){pushAction(k);return}
  if(k==='noticeRead'){readNotices(id);return}
  if(k==='noticeDay'){
   const [key,index]=id.split('-')
   const lesson=view.notices.find(n=>n.id===key)?.changes[index]?.after
   if(!lesson)return
   if(modal.open)modal.close()
   weekDate=lesson.date||'';day=String(lesson.day);draw()
   $('.schedule .ai-week')?.scrollIntoView({block:'start'})
   return
  }
 }
 if(view&&k==='phoneProfile'){mobileProfile();return}
 if(view&&k==='phoneAI'){openAssistant('ask');return}
 if(view&&(k==='phoneDay'||k==='phoneWeek')){
  const today=k==='phoneDay'
  if(today){weekDate='';teacherGroup=''}
  teacherMode=today?'day':'week'
  day=today?dayIndex(view.today):'all'
  draw();window.scrollTo(0,0);return
 }
 if(view&&k==='studio'){modal.close();Studio.open();return}
 if(view&&k==='calendarDay'){
  weekDate=id;day=dayIndex(id);teacherMode='day';draw();return
 }
 if(view&&k==='jumpClass'&&view.role==='student'){
  const next=currentClass()
  if(next){weekDate=next.stamp;day=dayIndex(weekDate);draw();$('.block')?.scrollIntoView({block:'nearest'})}
  return
 }
 if(k==='close'){modal.close();return}
 if(teacherEvents(k,id))return
 if((k==='move'||k==='history')&&modal.open)modal.close()
 if(k==='help'){help();modal.querySelector('button').ariaLabel=text(closeLabel);return}
 if(k==='eye'){
  const field=$('#password'),show=field.type==='password'
  field.type=show?'text':'password'
  b.setAttribute('aria-pressed',String(show));b.innerHTML=ic(show?'eye-off':'eye');icons()
  return
 }
 if(k==='slide'){
  if(+id===slide)return
  slide=+id
  const el=$('.scene')
  el.className='scene s'+slide
  const tpl=document.createElement('template')
  tpl.innerHTML=scene()
  el.querySelector('.caption').replaceWith(tpl.content.querySelector('.caption'))
  icons();return
 }
 if(k==='history'){showHistory();return}
 if(k==='retry'){
  const decision=recent?.decision
  if(view?.automatic&&decision?.alternatives?.[id])propose(view.lessons.find(l=>l.id===decision.lesson),decision.alternatives[id])
  return
 }
 if(['move','swap','roomOnly','weeklyCover'].includes(k)){propose(KesteAI.week(view,teacherWeek()).find(l=>l.id===id),null,k);return}
 if(k==='week'){
  weekDate=id==='today'?'':KesteAI.shift(weekDate||view.today,id==='prev'?-7:7)
  day='all';recent=null;draw();return
 }
 if(k==='day'){day=id;draw();return}
 if(k==='dismiss'){recent=null;draw();return}
 if(k==='logout'){signOut();return}
 if(k==='signin'||k==='invite'){
  if(mode===k)return
  version++;entry=null;mode=k;draw()
 }
})
document.addEventListener('change',e=>{
 if(e.target.name==='teacherDate'&&view?.role==='teacher'){
  const stamp=e.target.value
  if(stamp&&/^\d{4}-\d{2}-\d{2}$/.test(stamp)&&e.target.validity.valid){
   weekDate=stamp;day=dayIndex(stamp);teacherMode='day'
   draw()
  }
  return
 }
 if(e.target.name==='teacherGroup'&&view?.role==='teacher'){
  teacherGroup=e.target.value
  draw()
  $('[name=teacherGroup]')?.focus({preventScroll:true})
  return
 }
 if(e.target.name==='available'){setAvailability(e.target);return}
 if(e.target.name!=='lang')return
 lang=Number(e.target.value);localStorage.setItem('go.language',lang)
 if($('.scene'))$('.scene').outerHTML=scene()
 draw()
})
main.addEventListener('submit',async e=>{
 e.preventDefault()
 const submit=e.submitter, data=Object.fromEntries(new FormData(e.target))
 if(!submit||submit.disabled)return
 submit.disabled=true
 const stamp=++version
 try{
  if(mode==='invite'){
   const info=await action('preview',data)
   if(stamp!==version)return
   entry={...info,code:data.code};lastActivity=Date.now()
   mode='signup';draw();$('#username').focus({preventScroll:true})
  }else{
   const result=await action(mode,mode==='signin'?data:{...data,code:entry.code})
   if(stamp===version)openView(result)
   else action('logout',{token:result.token}).catch(()=>{})
  }
 }catch(err){
  if(stamp!==version)return
  if(err.message==='code'||err.message==='group'){mode='invite';entry=null;draw()}
  displayError(err)
 }finally{submit.disabled=false}
})
async function init(){
 if(!token){draw();return}
 if(Date.now()-lastActivity>idleLimit){signOut('idle');return}
 try{openView({token,view:await action('me')},true)}
 catch(err){signOut(err.message)}
}
init()
for(const event of ['keydown','pointerdown','wheel'])document.addEventListener(event,activity,{passive:true})
setInterval(checkIdle,5000)
window.addEventListener('focus',checkIdle)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
