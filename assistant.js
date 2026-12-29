'use strict'
const KesteAI=(()=>{
 const words={
  gaps:'Терезелер бар ма?|Есть ли окна?|Check gaps',
  risk:'Қақтығыстарды болжа|Прогноз конфликтов|Predict conflicts',
  balance:'Жүктемені теңестір|Выровнять нагрузку|Balance workload',
  absence:'Ауырып қалдым · Алмастыру|Я заболел · Замена на дату|Sick leave · One-day cover',
  requests:'Өтінімдер|Заявки|Requests',
  move:'Сабақты ауыстыр|Перенести пару|Move a class',
  schedule:'Ертең қандай сабақ бар?|Что завтра?|Tomorrow’s classes'
 }
 const launch=(t,icon)=>`<button class="ai-launch" type="button" data-ai="ask" aria-label="SmartKeste AI">${icon('sparkles')}<span>SmartKeste AI</span></button>`
 const shortcut=(t,icon,k)=>`<button class="ai-link" type="button" data-ai="${k}">${icon(k==='absence'?'calendar-plus':k==='balance'?'scale':'scan-line')}${t(words[k])}</button>`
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
 const dispose=()=>document.querySelector('dialog.k-ai')?.remove()
 function mount({t,lang,esc,icon,icons,api,role,view:v,db,inbox,run,initial,preselect}){
  dispose()
  const admin=role==='admin', teacher=role==='teacher'
  const allowed=admin?['risk','gaps','balance','requests']:teacher?['schedule','absence','move','gaps','requests']:['schedule','gaps']
  const d=document.createElement('dialog')
  d.className='k-ai'
  d.setAttribute('aria-label','SmartKeste AI')
  document.body.append(d)
  d.onclose=()=>d.remove()
  const busy=t('Тексеру…|Проверяю…|Checking…')
  const date=s=>dateLabel(s,lang)
  const say=s=>`<p>${esc(s)}</p>`
  const link=(k,label)=>`<button class="ai-step" data-step="${esc(k)}" type="button">${esc(label)}${icon('arrow-up-right')}</button>`
  const row=(a,b)=>`<div class="ai-row"><span>${esc(a)}</span><b>${esc(b)}</b></div>`
  const value=(a,b)=>`<div><strong>${esc(a)}</strong><small>${esc(b)}</small></div>`
  const hint='ЖИ-ге сұрақ қойыңыз|Напишите сообщение|Type a message'
  d.innerHTML=`<div class="ai-top"><div class="ai-orb">${icon('sparkles')}</div><div><b>SmartKeste AI</b><small class="ai-source">${t('Кесте және чат|Расписание и чат|Schedule and chat')}</small></div><button type="button" aria-label="${t('Жабу|Закрыть|Close')}" data-leave>${icon('x')}</button></div>
    <div class="ai-tabs"><button type="button" data-tab="chat">${t('Чат|Чат|Chat')}</button><button type="button" data-tab="tools">${t('Құралдар|Инструменты|Tools')}</button></div>
    <div class="ai-nav"><span></span><button type="button" data-reset>${t('Тазалау|Очистить|Clear')}</button></div>
    <div class="ai-chips" hidden>${allowed.map(k=>`<button type="button" data-topic="${k}">${t(words[k])}</button>`).join('')}</div>
    <div class="ai-answer" aria-live="polite"></div>
    <div class="ai-note" hidden>
    <button type="button" data-summary>${icon('plus')}${t('Мәліметті мәтінге қосу|Вставить сводку в текст|Insert summary into message')}</button>
    <label><input type="checkbox" name="cloud-consent">${t('GroqCloud қызметіне мәтін мен соңғы 4 хабарды жіберуге келісемін. Жеке дерек енгізбеңіз.|Разрешаю отправлять в GroqCloud текст и до 4 предыдущих сообщений. Не указывайте личные данные.|I agree to send this text and up to 4 prior messages to GroqCloud. Do not enter personal data.')}</label></div>
    <form class="ai-ask" hidden><textarea aria-label="${t('Сұрақ|Вопрос|Question')}" maxlength="2000" rows="2" autocomplete="off" required placeholder="${t(hint)}"></textarea><button disabled title="${t('Жіберу|Отправить|Send')}" aria-label="${t('Жіберу|Отправить|Send')}">${icon('arrow-up')}</button></form>`
  const $=s=>d.querySelector(s)
  const box=$('.ai-answer')
  let count=0,question='',plan=null,prepared=null
  const output=html=>{box.innerHTML=html;icons();box.scrollTop=0}
  const head=k=>`<h2>${t(words[k])}</h2>`
  const error=e=>say(e.message==='stale'?t('Кесте өзгерді. Қайта тексеріңіз.|Расписание изменилось. Проверьте ещё раз.|Schedule changed. Check again.'):t('Дерек қолжетімсіз. Қайталаңыз.|Данные недоступны. Повторите проверку.|Data unavailable. Please retry.'))
  const aiDate=text=>{
   const stamp=text.match(/\b\d{4}-\d\d-\d\d\b/)?.[0]
   if(stamp&&Number.isFinite(Date.parse(stamp))&&stamp>=v.today&&stamp<=shift(v.today,90))return stamp
   return shift(v.today,/послезавтра|бүрсігүні|day after tomorrow/i.test(text)?2:/завтра|ертең|tomorrow/i.test(text)?1:0)
  }
  function chooseDate(stamp,selected){
   const options=rows(v,stamp).filter(l=>!l.coverDate)
   output(head('absence')+say(t('Бір сабақты немесе толық күнді таңдаңыз. Уақыт пен кабинет өзгермейді.|Выберите одну пару или весь день. Время и кабинет останутся прежними. Замена действует только на эту дату.|Choose a class or the whole day. Time and room stay the same. Only this date changes.'))+
   `<div class="ai-date"><input aria-label="${t('Күн|Дата|Date')}" type="date" min="${v.today}" max="${shift(v.today,90)}" value="${stamp}" required><select aria-label="${t('Сабақ|Пара|Class')}"><option value="">${t('Күні бойы|Весь день|Whole day')}</option>${options.map(l=>`<option value="${esc(l.id)}" ${selected===l.id?'selected':''}>${esc(l.slots+' · '+l.groups)}</option>`).join('')}</select></div><div class="ai-check"></div>`)
   $('.ai-date input').onchange=e=>{if(e.target.value&&e.target.validity.valid)chooseDate(e.target.value)}
   $('.ai-date select').onchange=checkCover
   checkCover()
  }
  async function checkCover(){
   const seq=++count,target=$('.ai-check')
   const query={date:$('.ai-date input').value,lesson:$('.ai-date select').value}
   prepared=null
   target.textContent=busy
   try{
    const result=await api('coverCheck',query)
    if(!d.open||seq!==count)return
    const approved=result.status==='approved'
    if(result.rows.length)prepared={...query,selection:result.rows,revision:result.revision}
    const lessons=rows(v,query.date)
    target.innerHTML=result.rows.map(o=>{
     const room=lessons.find(l=>l.id===o.id)?.rooms||''
     return `<div class="cover-row"><strong>${esc(o.time)}</strong><b>${icon('map-pin')}${esc(room)}</b><span>${esc(o.subject)} · ${esc(o.group)}</span>${o.name?`<em>${icon('user-check')}${esc(o.name)}</em>`:''}</div>`
    }).join('')+
     `<div class="ai-verdict ${approved?'yes':''}">${esc(DispatchUI.reason(result.code,lang))}</div>`+
     (prepared?link('submit',t(approved?'Алмастыруды растау|Подтвердить замену|Confirm cover':'Бас тартуды тіркеу|Зафиксировать отказ в заявках|Record declined request')):'')
    icons()
   }catch(e){if(seq===count)target.innerHTML=error(e)}
  }
  async function answer(k,text,seq){
   if(!allowed.includes(k))return say(t('Тақырып таңдаңыз.|Выберите тему выше.|Choose a topic above.'))
   if(k==='risk'){
    const f=await api('forecast')
    return head(k)+say(t('Бір оқытушы келмесе, апталық кестенің осал тұстары.|Если преподаватель пропустит одну пару, где будет сложно найти замену? Расчёт по опубликованной неделе.|Weekly coverage if a teacher misses one class.'))+
    `<div class="ai-metrics">${value(f.total,t('Сабақ|Пар|Classes'))}${value(f.ready,t('Дайын|Готовы заменить|Opted in'))}${value(f.missing+f.busy,t('Тәуекел|Под риском|At risk'))}</div>`+
    row(t('Пән бойынша алмастырушы жоқ|Нет согласившегося коллеги по предмету|No eligible colleague'),f.missing)+
    row(t('Уақыт немесе терезе кедергі|Занятость, лимит или окно|Busy, daily limit or gaps'),f.busy)+
    row(t('Шектен асқан күндер|Дней с превышением нагрузки|Days above daily limit'),f.over)+
    `<h3>${t('Алмастыру қиын пәндер|Где сложнее найти замену|Hardest classes to cover')}</h3>`+f.subjects.map(([s,n])=>row(s,n)).join('')+
    (f.missing?say(t('Әріптестер Keste Go арқылы келісім бере алады.|Преподаватели могут включить «Готовность к заменам» в Keste Go.|Teachers can opt in to cover in Keste Go.')):'')+link('requests',t(words.requests))
   }
   if(k==='balance'){
    const result=await api('balance')
    if(count!==seq)return ''
    plan=result
    const list=Object.keys(plan.before).sort((a,b)=>plan.before[b]-plan.before[a])
    return head(k)+say(t('Келісім берген пән оқытушылары арасындағы апталық жүктеме.|Недельные пары перераспределяются по предмету с согласия принимающего преподавателя.|Redistributes classes to consenting teachers of the same subject.'))+
      row(t('Ауысатын сабақтар|Пар к перераспределению|Classes to reassign'),plan.changes.length)+list.map(id=>row(db.teachers.find(x=>x.id===id)?.name||'—',plan.before[id]===plan.after[id]?plan.before[id]:plan.before[id]+' → '+plan.after[id])).join('')+
      (plan.changes.length?link('balance',t('Кестені есептеу|Рассчитать новую неделю|Calculate new timetable')):say(t('Қолайлы ауыстыру жоқ.|Подходящих перестановок нет. Нагрузка сохранена.|No eligible changes. Workload unchanged.')))
   }
   if(k==='gaps'){
    if(admin){
     const a=ScheduleAudit.audit(db)
     return head(k)+`<div class="ai-metrics">${value(a.groupGaps,t('Топтар|У групп|Groups'))}${value(a.teacherGaps,t('Оқытушылар|У преподавателей|Teachers'))}${value(a.conflicts,t('Қақтығыс|Конфликтов|Clashes'))}</div>`+link('gaps',t('Терезесіз есептеу|Рассчитать без окон|Calculate gap-free week'))
    }
    const found=[]
    for(let i=0;i<7;i++){
     const stamp=shift(monday(aiDate(text)),i)
     const ids=rows(v,stamp).map(l=>v.periods.indexOf(l.slotId)).filter(i=>i>=0)
     const n=ids.length?Math.max(...ids)-Math.min(...ids)+1-ids.length:0
     if(n>0)found.push(row(date(stamp),n))
    }
    return head(k)+(found.join('')||say(t('Аптада терезе жоқ.|На этой неделе у вас нет окон.|No gaps this week.')))
   }
   if(k==='absence'){
    if(!v.automatic)return head('absence')+say(t('Автодиспетчер өшірулі. Әкімшіге хабарласыңыз.|Для замены на дату администратору нужно включить автодиспетчер и опубликовать расписание. Пока можно предложить перенос пары.|Ask the administrator to enable auto-dispatch and publish the schedule. You can still request a move.'))+v.lessons.map(l=>link('move:'+l.id,`${t(days[l.day])} · ${l.slots} · ${l.rooms} · ${l.groups}`)).join('')
    chooseDate(preselect?.date||aiDate(text),preselect?.id)
    return null
   }
   if(k==='requests'){
    const entries=admin?inbox:v.requests
    return head(k)+row(t('Барлығы|Всего|Total'),entries.length)+row(t('Қаралуда|Ожидают решения|Pending'),entries.filter(x=>x.status==='pending').length)+entries.slice(0,3).map(x=>row(x.before.subjects,DispatchUI.reason(x.code,lang)||t(({approved:'Бекітілді|Одобрено|Approved',rejected:'Қабылданбады|Отклонено|Declined'})[x.status]||'—'))).join('')+link('requests',t(words.requests))
   }
   const stamp=aiDate(text)
   if(k==='move')return head(k)+v.lessons.map(l=>link('move:'+l.id,`${date(shift(monday(stamp),+l.day))} · ${l.slots} · ${l.subjects}`)).join('')
   const ls=rows(v,stamp)
   return '<h2>'+esc(date(stamp))+'</h2>'+(ls.length?ls.map(l=>row(l.slots,`${l.subjects} · ${teacher?l.groups:l.teachers} · ${l.rooms}`)).join(''):say(t('Сабақ жоқ.|Занятий нет.|No classes.')))+link('week:'+stamp,t('Аптаны ашу|Открыть неделю|View week'))
 }

const chatTab=$('[data-tab=chat]'),toolsTab=$('[data-tab=tools]')
 const chat=$('.ai-ask')
 const send=$('.ai-ask button')
 const input=$('.ai-ask textarea')
 let selected='chat',running=false,turns=[],connection=null,problem=''
 const setting=t('ЖИ қосылмаған|ИИ не подключён|AI is not connected')
 const fault=code=>t(({
  missing:'Серверде кілт жоқ.|На сервере нет ключа GroqCloud.|No GroqCloud key on the server.',
  key:'API кілтін тексеріңіз.|Сервис не принял ключ. Проверьте его настройки.|The service rejected the API key.',
  limit:'Лимитке жеттіңіз. Кейін қайталаңыз.|Достигнут лимит запросов. Попробуйте позже.|Request limit reached. Try again later.',
  secret:'Құпия кілтті алып тастаңыз.|Уберите секретный ключ из сообщения.|Remove the secret key from your message.',
  busy:'Сервис бос емес.|Сервис занят. Повторите через минуту.|Busy. Please try again later.'
 })[code]||'Жауап алынбады.|Не удалось получить ответ от модели. Повторите позже.|No reply from the model. Try again later.')
 const noKey=()=>`<section class="ai-hint"><h2>${setting}</h2>${say(admin?t('Серверде GroqCloud кілтін қосыңыз. Кілтті чатқа жазбаңыз.|В Windows добавьте GROQ_API_KEY в переменные среды пользователя на компьютере с сервером. Затем откройте чат заново. Не вставляйте ключ в сообщение.|The server needs a GroqCloud API key. Never put it into chat.'):t('Оқу орнының әкімшісіне хабарласыңыз.|Ключ подключает администратор учебного заведения.|Contact your institution administrator.'))}${admin?`<a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer">${t('Кілт жасау|Создать ключ GroqCloud|Create GroqCloud key')} ↗</a>`:''}</section>`+say(t('Кесте құралдары қолжетімді.|Расписание, замены и проверка окон доступны во вкладке «Инструменты».|Schedule tools remain available in Tools.'))
 function refreshChat(){
  if(selected!=='chat')return
  const ready=!!connection?.ready
  send.disabled=!ready||running||!$('[name=cloud-consent]').checked
  chat.hidden=!ready
  include.disabled=running
  input.disabled=!ready||running
  $('.ai-note').hidden=!ready
  $('.ai-nav span').innerHTML=`<i class="ai-dot ${ready?'ready':''}"></i>${ready?'GroqCloud · GPT-OSS 120B':connection?setting:busy}`
  $('[data-reset]').hidden=!turns.length
  $('[data-reset]').disabled=running
  if(!connection)return output(say(busy))
  if(!ready)return output(noKey())
  const dialog=turns.map(([q,a])=>`<div class="ai-turn"><div class="ai-query">${esc(q)}</div><small>GPT-OSS 120B</small><div class="ai-reply">${esc(a)}</div></div>`).join('')
  const start=`<section class="ai-hint"><h2>${t('Сұрағыңызды қойыңыз|Задайте вопрос|Ask a question')}</h2>${say(t('Мысалы, сессияға бес күндік жоспар құруға көмектес.|Например, «Помоги составить план подготовки к экзамену по Python на пять дней».|For example, help me plan five days of Python exam preparation.'))}</section>`
  const pending=running?`<div class="ai-turn"><div class="ai-query">${esc(question)}</div><div class="ai-wait">${t('Жауап дайындалуда…|Модель готовит ответ…|Generating…')}</div></div>`:''
  output((dialog||pending?'':start)+dialog+pending+(problem?`<div class="ai-fault">${fault(problem)}</div>`:''))
  box.scrollTop=box.scrollHeight
 }
 function tab(which){
  count++
  selected=which
  const isChat=which==='chat'
  chatTab.setAttribute('aria-pressed',String(isChat))
  toolsTab.setAttribute('aria-pressed',String(!isChat))
  $('.ai-chips').hidden=isChat
  $('.ai-nav').hidden=!isChat
  $('.ai-note').hidden=true
  chat.hidden=!isChat
  if(isChat)refreshChat()
  else output(say(t('Кесте құралын таңдаңыз.|Выберите действие с расписанием.|Select a timetable tool.')))
 }
 async function tool(k){
  const seq=++count
  output(say(busy))
  try{
   for(const b of d.querySelectorAll('[data-topic]'))b.setAttribute('aria-pressed',String(b.dataset.topic===k))
   const html=await answer(k,t(words[k]),seq)
   if(d.open&&seq===count&&html!==null)output(html)
  }catch(e){if(seq===count)output(error(e))}
 }
 chatTab.onclick=()=>tab('chat')
 toolsTab.onclick=()=>tab('tools')
 $('[data-reset]').onclick=()=>{turns=[];problem='';refreshChat()}

const include=$('[data-summary]')
 include.onclick=()=>{
  // Put only visible, non-identifying counts in the editor. Never attach hidden records.
  const parts=[]
  if(admin){
   const a=ScheduleAudit.audit(db)
   parts.push(t('Аптадағы сабақтар|Пар в неделю|Weekly classes')+' '+db.lessons.length,
    t('Топтардағы терезелер|Окон у групп|Group gaps')+' '+a.groupGaps,
    t('Оқытушылардағы терезелер|Окон у преподавателей|Teacher gaps')+' '+a.teacherGaps,
    t('Қақтығыстар|Конфликты|Conflicts')+' '+a.conflicts)
  }else{
   for(let i=0;i<7;i++){
    const stamp=shift(monday(v.today),i)
    const ls=rows(v,stamp)
    const periods=ls.map(l=>v.periods.indexOf(l.slotId)).filter(n=>n>=0)
    const gaps=periods.length?Math.max(...periods)-Math.min(...periods)+1-periods.length:0
    parts.push(date(stamp)+' · '+t('Сабақ|Пар|Classes')+' '+ls.length+' · '+t('Терезе|Окон|Gaps')+' '+gaps)
   }
  }
  input.value=(input.value.trim()+'\n'+parts.join('\n')).trim().slice(0,2000)
  input.focus()
  input.style.height='132px'
  input.scrollTop=0
 }
 chat.onsubmit=async e=>{
  e.preventDefault()
  if(running||!connection?.ready||!input.value.trim()||!$('[name=cloud-consent]').checked)return
  question=input.value.trim()
  running=true;problem='';input.value='';input.style.height=''
  refreshChat()
  try{
   const history=turns.slice(-2).map(([q,a])=>[q.slice(0,500),a.slice(0,780)])
   const x=await api('assistant',{text:question,history,lang,sendToGroq:true})
   if(!d.isConnected)return
   if(x.problem||!x.reply)problem=x.problem||'connection'
   else turns.push([question,x.reply])
  }catch{problem='connection'}
  finally{
   running=false
   if(d.isConnected){
    if(problem&&!input.value)input.value=question
    refreshChat()
    if(selected==='chat')input.focus()
   }
  }
 }
 $('[name=cloud-consent]').onchange=()=>refreshChat()

 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!send.disabled)chat.requestSubmit()}}
   d.onclick=async e=>{
   const b=e.target.closest('button')
   if(!b)return
   const {step,topic,leave}=b.dataset
   if(leave!==undefined){d.close();return}
   if(topic)return tool(topic)
   if(!step)return
   if(step==='submit'){
    if(!prepared||!$('.ai-date input').checkValidity()||$('.ai-date input').value!==prepared.date)return
    const query=prepared
    prepared=null
    const seq=++count
    output(say(busy))
    try{
     const result=await api('coverDay',query)
     if(!d.open||seq!==count)return
     output(head('absence')+row(date(query.date),t(result.status==='approved'?'Бекітілді|Одобрено|Approved':'Қабылданбады|Отклонено|Declined'))+say(DispatchUI.reason(result.code,lang))+link('week:'+query.date,t('Кестеге өту|К расписанию|See timetable')))
    }catch(e){if(d.open&&seq===count)output(error(e))}
    return
   }
   d.close()
   run(step,plan)
  }
  d.showModal()
  tab(initial==='ask'?'chat':'tools')
  if(initial!=='ask')tool(initial)
  api('aiStatus').then(info=>{
   if(!d.isConnected)return
   connection=info
   refreshChat()
   if(initial==='ask'&&info.ready)input.focus()
  }).catch(()=>{if(d.isConnected){connection={ready:false};refreshChat()}})
  icons()
 }
 return {launch,shortcut,mount,dispose,week,shift,dateLabel,monday}
})()

