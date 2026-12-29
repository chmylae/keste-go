'use strict'
function createWeekPlanner({host,getDB,getRev,t,esc,icon,icons,btn,labels,days,modal,rpc,autoMode}){
 let transfers=null
 let plan, base, rev, preview, waiting, selected, who, by, message, ticket=0
 const abbr=['Дс|Пн|Mon','Сс|Вт|Tue','Ср|Ср|Wed','Бс|Чт|Thu','Жм|Пт|Fri','Сб|Сб|Sat','Жс|Вс|Sun']
 const words={
  title:'Терезесіз кесте|Неделя без окон|Gap-free week',
  go:'Кестені құру|Составить неделю|Build timetable',
  load:'Апталық жүктеме|Нагрузка на неделю|Weekly workload',
  edit:'Жүктемеге оралу|Изменить нагрузку|Edit workload',
  save:'Жүктемені сақтау|Сохранить нагрузку|Save workload',
  apply:'Кестені қолдану|Применить расписание|Apply schedule',
  publish:'Жариялау|Опубликовать неделю|Publish week',
  periods:'Сабақ саны|Пар за неделю|Weekly classes',
  gaps1:'Топтардағы терезелер|Окна у групп|Group gaps',
  gaps2:'Оқытушылардағы терезелер|Окна у преподавателей|Teacher gaps',
  clashes:'Қайшылықтар|Конфликты|Conflicts',
  target:'Топ|Группа|Group',
  subject:'Пән|Предмет|Subject',
  teacher:'Оқытушы|Преподаватель|Teacher',
  count:'Аптасына|Пар в неделю|Per week',
  choose:'Таңдаңыз|Выберите|Select',
  add:'Пән қосу|Добавить предмет|Add subject',
  upload:'Excel / CSV|Excel / CSV|Excel / CSV',
  working:'Кесте құрылуда…|Идёт расчёт…|Solving…',
  verify:'Кесте тексеруден өтпеді.|Проверка расписания не пройдена. Ничего не изменено.|Timetable validation failed. Nothing changed.',
  stale:'Деректер өзгерді. Қайта есептеңіз.|Исходные данные изменились. Повторите расчёт.|The data has changed. Run the solver again.',
  empty:'Пән, оқытушы және аптадағы сабақ санын қосыңыз.|Укажите предмет, преподавателя и число пар в неделю.|Add a subject, teacher and weekly class count.',
  importError:'Жолды тексеріңіз|Проверьте строку|Check row',
  impossible:'Терезесіз кесте жоқ. Күн қосыңыз немесе жүктемені өзгертіңіз.|Нет решения без окон. Добавьте день, время или измените нагрузку.|No gap-free solution. Add a day or a period, or change the workload.',
  timeout:'Уақыт аяқталды. Шарттарды өзгертіңіз.|Не хватило времени на расчёт. Попробуйте изменить ограничения.|Time limit reached. Try adjusting the constraints.',
  size:'Есеп жергілікті нұсқа үшін тым үлкен.|Задача слишком велика для локальной версии.|The problem exceeds the local solver limit.'
 }
 const w=k=>t(words[k])
 const name=(table,id)=>getDB()[table].find(x=>x.id===id)?.name||'—'
 const options=(arr,id)=>arr.map(x=>`<option value="${esc(x.id)}" ${x.id===id?'selected':''}>${esc(x.name)}</option>`).join('')
 const action=(id,label,symbol,css='secondary')=>`<button type="button" data-plan="${id}" class="${css}" ${waiting?'disabled':''}>${icon(symbol)}${label}</button>`
 const periods=rows=>rows.reduce((n,r)=>n+Number(r.count||0),0)
 function reset(){
  transfers=null;ticket++;waiting=false;plan=base=preview=null;message='';by='groups';who=selected=null
 }
 function setup(){
  if(plan&&rev===getRev())return
  const changed=!!plan
  reset()
  base=getDB();rev=getRev()
  const saved=base.weekPlan||{}
  plan={load:structuredClone(saved.load||ScheduleAudit.load(base.lessons)),days:[...(saved.days||['0','1','2','3','4'])],limit:Math.min(saved.limit||base.slots.length,base.slots.length)}
  selected=base.groups[0]?.id
  if(changed)message=w('stale')
 }
 function metrics(a,total){
  return `<div class="pl-stats">${[['periods',total],['gaps1',a.groupGaps],['gaps2',a.teacherGaps],['clashes',a.conflicts]].map(([key,n],i)=>
    `<div><small>${w(key)}</small><b class="${i?n?'problem':'clean':''}">${n}</b></div>`).join('')}</div>`
 }
 function shortcut(){
  const db=getDB()
  const a=ScheduleAudit.audit(db)
  const count=a.groupGaps+a.teacherGaps
  return `<div class="pl-shortcut"><div class="pl-mark">${icon('calendar-range')}</div><div><b>${w('title')}</b>
   <p>${count?t('Бос сабақтар|Окон сейчас|Current gaps')+' · '+count+' · ':''}${t('Топтар мен оқытушылардың аптасын есептеңіз.|Рассчитайте неделю для групп и преподавателей.|Plan the entire week for groups and teachers.')}</p></div>
   ${btn('page:planner',t('Автокесте|Авторасписание|Auto-schedule'),'primary','wand-sparkles')}</div>`
 }
 const runButton=()=>action('solve',w(waiting?'working':'go'),waiting?'loader-circle':'wand-sparkles','primary')
 function render(){
  setup()
  const missing=['groups','subjects','teachers','rooms','slots'].filter(k=>!base[k].length)
  if(missing.length)return `<div class="planner panel"><h2>${w('title')}</h2><p>${t('Алдымен мына бөлімдерді толтырыңыз|Сначала заполните эти разделы|Set up these sections first')}</p><div class="pl-buttons">${missing.map(k=>btn('page:'+k,t(labels[k]),'secondary','plus')).join('')}</div></div>`
  const current=ScheduleAudit.audit(base)
  return `<div class="planner">
   <section class="pl-head"><div><div class="pl-kicker">${icon(preview?'check-check':'calendar-range')}${preview?t('АЛДЫН АЛА ҚАРАУ|ПРЕДПРОСМОТР|PREVIEW'):t('АВТОКЕСТЕ|АВТОРАСПИСАНИЕ|AUTO-SCHEDULE')}</div><h1>${w('title')}</h1>
   <p>${preview?t('Есеп дайын. Қолданғанға дейін кесте өзгермейді.|Расчёт готов. Пока вы его не примените, расписание останется прежним.|Ready for review. Your current schedule stays unchanged until you apply this one.'):t('Күн, уақыт және кабинет автоматты түрде таңдалады.|Задайте нагрузку. Система распределит занятия по дням, времени и кабинетам.|Set the weekly load. Days, times and rooms are assigned automatically.')}</p></div>
   <div class="pl-buttons">${preview?action('back',w('edit'),'arrow-left')+action('apply',w(autoMode()?'publish':'apply'),'check','primary'):runButton()}</div></section>
   <div class="pl-error" role="alert">${esc(message)}</div>
   ${preview?review(current):editor(current)}
   </div>`
 }
function editor(current){
  const active=new Set(plan.load.map(r=>r.groups)).size
  const groupRows=plan.load.map((r,i)=>({...r,i})).filter(r=>r.groups===selected)
  const selector=(list,key,r)=>`<select aria-label="${w(key==='subjects'?'subject':'teacher')}" data-field="${key}" data-index="${r.i}"><option value="">${w('choose')}</option>${options(list,r[key])}</select>`
  const rows=groupRows.map(r=>`<div class="pl-row">${selector(base.subjects,'subjects',r)}${selector(base.teachers,'teachers',r)}
   <input type="number" min="1" max="224" step="1" data-field="count" data-index="${r.i}" value="${esc(r.count)}" aria-label="${w('count')}">
   <button type="button" aria-label="${t('Жою|Удалить|Remove')}" data-plan="delete:${r.i}" class="quiet danger">${icon('trash-2')}</button></div>`).join('')
  const example=current.gaps[0]
  const groups=base.groups.map(g=>({id:g.id,name:g.name+' · '+name('programs',g.programs)}))
  const empty=`<p class="pl-empty">${w('empty')}</p>`
  return `<div class="pl-overview"><div class="pl-section-title">${t('Қазіргі кесте|Текущее расписание|Current schedule')}</div>${metrics(current,base.lessons.length)}
  ${example?`<div class="pl-proof">${icon('clock-3')}${esc(name(example.kind,example.id))} · ${t(days[example.day])} · ${esc(name('slots',example.slots[0]))} ${t('бос|окно|gap')}</div>`:''}</div>
  <fieldset ${waiting?'disabled':''} class="pl-layout">
   <section class="panel pl-load"><div class="pl-between"><h2>${w('load')}</h2>${action('import',w('upload'),'clipboard-paste')}</div>
   <div class="pl-meta">${t('Топтар|Группы|Groups')} <b>${active} / ${base.groups.length}</b> · ${w('periods')} <b data-total>${periods(plan.load)}</b></div>
   <label class="pl-group">${w('target')}<select data-field="selected">${options(groups,selected)}</select></label>
   <div class="pl-row pl-labels"><span>${w('subject')}</span><span>${w('teacher')}</span><span>${w('count')}</span></div>
   ${rows||empty}
   ${action('add',w('add'),'plus','pl-add')}
   <div class="pl-foot">${action('save',w('save'),'save')}${action('restore',t('Кестеден алу|Из расписания|From schedule'),'rotate-ccw','link')}</div></section>
   <section class="panel pl-settings"><h2>${t('Апта шарттары|Параметры недели|Week settings')}</h2>
   <label>${t('Оқу күндері|Учебные дни|Teaching days')}</label>
   <div class="pl-days">${abbr.map((x,i)=>`<button type="button" data-plan="day:${i}" aria-pressed="${plan.days.includes(String(i))}">${t(x)}</button>`).join('')}</div>
   <label>${t('Күніне ең көп сабақ саны|Максимум пар в день|Daily class limit')}<select data-field="limit">${base.slots.map((s,i)=>`<option ${plan.limit===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label>
   <div class="pl-rules">${['Топтарға терезесіз|Без окон у групп|No gaps for groups','Оқытушыларға терезесіз|Без окон у преподавателей|No gaps for teachers','Кабинет сыйымдылығы|С учётом вместимости|Room capacity checked','Бір уақытта бір сабақ|Без пересечений|No double bookings'].map(x=>`<span>${icon('check')}${t(x)}</span>`).join('')}</div>
   <p>${t('Сабақтар арасындағы үзілістер сақталады.|Обычные перемены и обед между парами сохраняются.|Breaks between periods are preserved.')}</p>
   ${runButton()}
   </section></fieldset>`
 }
 function review(current){
  const {lessons,audit}=preview
  const available=base[by].filter(x=>lessons.some(l=>l[by]===x.id))
  if(!available.some(x=>x.id===who))who=available[0].id
  const individual=lessons.filter(l=>l[by]===who)
  const names=[...new Set(individual.map(l=>l.subjects))]
  const cell=(slot,d)=>{
   const l=individual.find(l=>l.day===d&&l.slots===slot.id)
   if(!l)return '<td class="pl-free">—</td>'
   const r=base.rooms.find(r=>r.id===l.rooms)
   return `<td><div class="pl-sub c${names.indexOf(l.subjects)%4}"><b>${esc(name('subjects',l.subjects))}</b><small>${esc(name(by==='groups'?'teachers':'groups',l[by==='groups'?'teachers':'groups']))}</small><span>${esc(name('buildings',r.buildings))} · ${esc(r.name)}</span></div></td>`
  }
  return `<div class="pl-overview"><div class="pl-section-title">${t('Жаңа кесте|Новый вариант|New timetable')}</div>
  ${metrics(audit,lessons.length)}
  <div class="pl-proof good">${icon('circle-check')}${t('Жүктеме толық орындалды|Вся нагрузка размещена|All classes scheduled')} · ${t('Терезелер|Окна|Gaps')} ${current.groupGaps+current.teacherGaps} → 0</div></div>
  <section class="panel pl-board"><div class="pl-filter"><div class="pl-tabs">${['groups','teachers'].map(k=>`<button data-plan="by:${k}" aria-pressed="${by===k}">${t(labels[k])}</button>`).join('')}</div>
  <select data-field="who" aria-label="${t(labels[by])}">${options(available,who)}</select>
  <span>${w('periods')} · <b>${individual.length}</b></span></div>
  <div class="pl-scroll"><table><thead><tr><th>${t('Уақыт|Время|Time')}</th>${plan.days.map(d=>`<th>${t(days[d])}</th>`).join('')}</tr></thead>
  <tbody>${base.slots.map((slot,i)=>`<tr><th>${esc(slot.begin)}<small>${esc(slot.end)}</small></th>${plan.days.map(d=>cell(slot,d)).join('')}</tr>`).join('')}</tbody></table></div></section>`
 }
function repaint(top=false){
  const root=host.querySelector('.planner')
  if(!root)return
  root.outerHTML=render()
  icons()
  if(top)window.scrollTo(0,0)
 }
 function check(){
  if(rev!==getRev())throw Error(w('stale'))
  if(!plan.days.length)throw Error(t('Оқу күндерін таңдаңыз.|Выберите хотя бы один учебный день.|Choose a teaching day.'))
  const wrong=plan.load.find(r=>!Number.isInteger(r.count)||r.count<1||r.count>224||['groups','subjects','teachers'].some(k=>!base[k].some(x=>x.id===r[k])))
  if(!plan.load.length||wrong){
   if(wrong&&base.groups.some(g=>g.id===wrong.groups))selected=wrong.groups
   throw Error((wrong?name('groups',selected)+' · ':'')+w('empty'))
  }
 }
 function problem(x){
  if(x.issue==='overload')return name(x.kind,x.id)+' · '+t('Қажет|Требуется|Required')+' '+x.required+' · '+t('Қолжетімді|Доступно|Available')+' '+x.available+'. '+t('Күн немесе сабақ санын өзгертіңіз.|Измените число дней или лимит пар.|Change days or the class limit.')
  if(x.issue==='room')return name('groups',x.id)+' · '+t('Кабинет қажет, орын саны|Нет кабинета на нужное число мест|No suitable room for this capacity')+' · '+x.size
  if(x.issue==='rooms')return t('Кабинет жетіспейді|Недостаточно аудиторий|Not enough rooms')+' ≥ '+x.size+' · '+x.available+' / '+x.required
  return w(['impossible','timeout','size'].includes(x.issue)?x.issue:'verify')
 }
 function verify(lessons){
  const audit=ScheduleAudit.audit(base,lessons)
  const seen=new Set()
  const invalid=lessons.some(l=>{
   if(!plan.days.includes(l.day)||!l.id||seen.has(l.id))return true
   seen.add(l.id)
   return false
  })
  const counts=new Map()
  for(const row of lessons)for(const key of ['groups','teachers']){
   const k=JSON.stringify([row.day,key,row[key]])
   counts.set(k,(counts.get(k)||0)+1)
  }
  if(invalid||[...counts.values()].some(n=>n>plan.limit)||audit.groupGaps||audit.teacherGaps||audit.conflicts||!ScheduleAudit.matches(lessons,plan.load))throw Error(w('verify'))
  return audit
 }
 async function solve(){
  check()
  const request=++ticket
  waiting=true;repaint(true)
  try{
   const result=await rpc('generate',{...plan,revision:rev,previous:base.lessons,
    groups:base.groups.map(({id,size})=>({id,size})),teachers:base.teachers.map(({id})=>({id})),
    subjects:base.subjects.map(({id})=>({id})),slots:base.slots.map(({id,begin,end})=>({id,begin,end})),
    rooms:base.rooms.map(({id,capacity,buildings})=>({id,capacity,buildings}))})
   if(request!==ticket)return
   if(rev!==getRev())throw Error(w('stale'))
   if(result.issue)throw Error(problem(result))
   preview={lessons:result.lessons,audit:verify(result.lessons)}
   who=selected;by='groups'
  }catch(e){if(request===ticket)message=e.message}
  finally{if(request===ticket){waiting=false;repaint(true)}}
 }
 function recommend(subject,group){
  if(base.teachers.length===1)return base.teachers[0].id
  const staff=base.teachers.map(x=>x.id)
  const list=[...plan.load,...base.lessons].filter(r=>r.subjects===subject&&staff.includes(r.teachers))
  const program=base.groups.find(g=>g.id===group)?.programs
  for(const selection of [list.filter(r=>r.groups===group),list.filter(r=>base.groups.some(g=>g.id===r.groups&&g.programs===program)),list]){
   const teachers=[...new Set(selection.map(r=>r.teachers))]
   if(teachers.length===1)return teachers[0]
  }
  return ''
 }
 function importDialog(){
  const help=t('Excel жолдарын тақырыпсыз енгізіңіз. Бағандарды Tab немесе нүктелі үтірмен бөліңіз. Барлық топ үшін * жазыңыз.|Вставьте строки без заголовка. Разделитель — табуляция или точка с запятой. Звёздочка вместо группы добавит предмет всем группам.|Paste rows without a header. Separate columns with tabs or semicolons. Use * for all groups.')
  const example=[base.groups[0].name,base.subjects[0].name,base.teachers[0].name,2].join('; ')
  modal(w('upload'),`<p class="note">${help}</p><label>${t('Файлды таңдаңыз немесе төменге енгізіңіз|Файл CSV или TSV в UTF-8 либо текст из Excel|UTF-8 CSV/TSV file or paste from Excel')}<input type="file" accept=".csv,.tsv,.txt" data-workload-file></label><label>${[w('target'),w('subject'),w('teacher'),w('count')].join(' · ')}<textarea name="importRows" rows="5" required maxlength="150000" placeholder="${esc(example)}"></textarea></label><p class="note">${t('Оқытушы біреу болса, ол автоматты таңдалады. Әдепкі мәні — бір сабақ.|Можно указать только группу и предмет. Если известен один подходящий преподаватель, он подставится сам. По умолчанию одна пара в неделю.|Group and subject are enough when a single teacher is known. Defaults to one class per week.')}</p><label>${t('Енгізу тәсілі|Как загрузить|Import mode')}<select name="merge"><option value="append">${t('Қосу|Добавить к нагрузке|Append rows')}</option><option value="replace">${t('Ауыстыру|Заменить все строки нагрузки|Replace all workload rows')}</option></select></label>`,'planImport','Енгізу|Загрузить|Import')
  const file=document.querySelector('[data-workload-file]')
  file.onchange=async()=>{
   const f=file.files[0],area=file.form.elements.importRows
   if(!f)return
   const err=file.form.querySelector('.error')
   err.textContent=''
   area.value=''
   if(f.size>150000){err.textContent=w('size');return}
   try{area.value=await f.text()}catch{err.textContent=w('verify')}
  }
 }
 function importRows(source,replace){
  if(source.length>150000)throw Error(w('size'))
  const find=(key,s)=>base[key].find(x=>x.name.trim().toLowerCase()===s?.trim().toLowerCase())?.id
  const extra=[]
  for(const [i,line] of source.split(/\r?\n/).entries()){
   if(!line.trim())continue
   const sep=line.includes('\t')?'\t':line.includes(';')?';':','
   const cols=line.split(sep).map(x=>x.trim().replace(/^"(.*)"$/,'$1').replaceAll('""','"'))
   if(!i&&/^(топ|группа|group)$/i.test(cols[0])&&/^(пән|предмет|дисциплина|subject)$/i.test(cols[1]))continue
   const [group,sub,person,n]=cols
   const groups=group==='*'?base.groups.map(x=>x.id):[find('groups',group)]
   const subjects=find('subjects',sub)
   const thirdIsCount=cols.length===3&&/^\d+$/.test(person)
   const count=Number(thirdIsCount?person:n||1)
   const teacher=person&&!thirdIsCount?find('teachers',person):null
   if(!groups[0]||!subjects||cols.length>4||teacher===undefined||!Number.isInteger(count)||count<1||count>224||extra.length+groups.length>5000)throw Error(w('importError')+' '+(i+1))
   for(const g of groups)extra.push({groups:g,subjects,teachers:teacher||recommend(subjects,g),count})
  }
  if(!extra.length)throw Error(w('empty'))
  selected=extra[0].groups
  if(replace)plan.load=[]
  plan.load.push(...extra)
 }
 function commit(mode,data){
  if(mode==='planImport'){importRows(data.importRows,data.merge==='replace');return}
  if(mode==='planRestore'){
   plan.load=ScheduleAudit.load(base.lessons)
   return
  }
  check()
  const next=structuredClone(base)
  next.weekPlan=structuredClone(plan)
  if(mode==='planApply'){
   verify(preview.lessons)
   next.lessons=preview.lessons
   delete next.weekPlan.load
  }
  return next
 }
 host.addEventListener('input',e=>{
  if(e.target.dataset.field==='count'){
   plan.load[e.target.dataset.index].count=Number(e.target.value)
   host.querySelector('[data-total]').textContent=periods(plan.load)
  }
 })
 host.addEventListener('change',e=>{
  const {field,index}=e.target.dataset
  const value=e.target.value
  if(!field||waiting)return
  message=''
  if(field==='selected')selected=value
  else if(field==='who')who=value
  else if(field==='limit')plan.limit=Number(value)
  else if(field==='subjects'||field==='teachers'){
   const row=plan.load[index]
   row[field]=value
   if(field==='subjects'){row.teachers='';row.teachers=recommend(value,row.groups)}
  }else return
  repaint()
 })
 host.addEventListener('click',e=>{
  const cmd=e.target.closest('[data-plan]')?.dataset.plan
  if(!cmd||waiting)return
  const [mode,id]=cmd.split(':')
  message=''
  try{
   if(mode==='solve'){check();solve();return}
   if(mode==='back')preview=null
   if(mode==='by'){by=id;who=null}
   if(mode==='day')plan.days=plan.days.includes(id)?plan.days.filter(d=>d!==id):[...plan.days,id].sort()
   if(mode==='add')plan.load.push({groups:selected,subjects:'',teachers:'',count:1})
   if(mode==='delete')plan.load.splice(Number(id),1)
   if(mode==='import'){importDialog();return}
   if(mode==='restore'){
    modal(w('load'),t('Ағымдағы кесте бойынша толтыру керек пе?|Заменить введённую нагрузку данными текущего расписания?|Replace entered workload with the current schedule?'),'planRestore','Толтыру|Заменить|Replace')
    return
   }
   if(mode==='save'){
    check()
    modal(w('save'),t('Кесте өзгермейді.|Сохранится только нагрузка. Текущее расписание не изменится.|Only the workload is saved. No schedule change.'),'planSave')
    return
   }
   if(mode==='apply'){
    check()
    const title=autoMode()?w('publish'):w('apply')
    const excluded=base.groups.filter(g=>!plan.load.some(r=>r.groups===g.id))
    modal(title,`<p class="note">${t('Бүкіл апта кестесі ауысады.|Новый вариант заменит расписание всего учреждения на неделю.|This replaces the entire weekly schedule.')} ${autoMode()?t('Өзгерістер Keste Go сайтында көрінеді.|Изменения сразу появятся в Keste Go.|Changes go live in Keste Go.'):t('Кесте жоба болып қалады.|Расписание останется черновиком.|The schedule remains a draft.')}</p><b>${w('periods')} · ${base.lessons.length} → ${preview.lessons.length}</b>${excluded.length?`<p class="note">${t('Сабақсыз топтар|Группы без занятий|Groups without classes')} · ${esc(excluded.map(g=>g.name).join(', '))}</p>`:''}`,'planApply',autoMode()?words.publish:words.apply)
    return
   }
   repaint()
   if(mode==='add')Array.from(host.querySelectorAll('.pl-load [data-field="subjects"]')).at(-1)?.focus()
  }catch(e){message=e.message;repaint(true)}
 })
function repair(){
  setup()
  if(waiting||preview)return
  // Protect a separate workload draft. Automatic repair uses exactly today's load.
  if(!ScheduleAudit.matches(base.lessons,plan.load)){
   message=t('Жүктеме кестеден өзгеше. Алдымен жоспарды тексеріңіз.|Нагрузка в планировщике отличается от текущей недели. Проверьте её перед расчётом.|The planner workload differs from the current week. Review it before solving.')
   repaint(true)
   return
  }
  message=''
  try{check();return solve()}catch(e){message=e.message;repaint(true)}
 }
 function balance(result){
  setup()
  if(waiting||result.revision!==rev)return
  if(!ScheduleAudit.matches(base.lessons,plan.load)){
   message=t('Алдымен жүктемені тексеріңіз.|Нагрузка в плане отличается от расписания. Сначала проверьте её.|Review the separate workload draft first.')
   repaint(true);return
  }
  const edits=new Map(result.changes.map(x=>[x.id,x.teacher]))
  transfers=result.changes
  plan.load=ScheduleAudit.load(base.lessons.map(l=>edits.has(l.id)?{...l,teachers:edits.get(l.id)}:l))
  preview=null
  message=''
  return solve()
 }
 return {reset,render,shortcut,commit,repair,balance,transfers:()=>transfers}
}

