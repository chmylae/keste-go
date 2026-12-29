'use strict'
// The editor and dashboard share the same renderer and the same account-scoped settings.
const Studio=(()=>{
 const system=matchMedia('(prefers-color-scheme: dark)')
 const defaults=()=>({mode:'light',background:'plain',accent:'#2853e5',font:'system',size:100,
  radius:17,opacity:100,blur:false,motion:'smooth',layout:'default',subjects:{},
  widgets:view.role==='teacher'?['next']:[]})
 const themes=[
  ['Minimal','plain','light','#2853e5',17,100],
  ['Midnight','midnight','dark','#709bff',14,96],
  ['Aurora','aurora','light','#7743e6',22,84],
  ['Glass','glass','light','#036e9b',24,69],
  ['Nature','nature','light','#167461',18,90],
  ['Space','space','dark','#b19aff',18,80]
 ]
 const colors=['#2853e5','#7743e6','#d03b87','#de572e','#c29317','#168963','#089ab8']
 const fonts={system:'"Segoe UI",Arial,sans-serif',humanist:'"Trebuchet MS",sans-serif',serif:'Georgia,serif',mono:'Consolas,monospace'}
 const title=()=>text('Жекелендіру|Персонализация|Personalization')
 const actionLabel=()=>text('Сақтау|Сохранить|Save')
 const widgetNames=()=>({next:kt('next'),stats:text('Апта қорытындысы|Сводка за неделю|Week overview'),today:text('Бүгінгі сабақтар|Занятия сегодня|Today’s classes')})
 const trigger=(full=false)=>`<button type="button" class="sk-trigger ${full?'sk-full':''}" aria-label="${title()}" title="${title()}" data-action="studio">${ic('palette')}${full?title():''}</button>`
 let saved,draft,editor,revision,photo='',upload='',pane,aiText,aiUndo,notice='',busy=false,observer,returnTo
 const active=()=>draft||saved
 function sync(){
  if(!draft&&revision!==(view.style?.revision||0))start()
 }
 function start(){
  const prior=saved?.layout
  const info=view.style||{revision:0,settings:{}}
  revision=info.revision
  saved={...defaults(),...info.settings}
  photo=''
  if(prior!==saved.layout){
   if(saved.layout==='calendar'){day=dayIndex(view.today);teacherMode='day'}
   else if(saved.layout!=='default'){day='all';teacherMode='week'}
   else if(prior){
    day=view.role==='student'&&!phone.matches?'all':dayIndex(view.today)
    teacherMode=matchMedia('(max-width:900px)').matches?'day':'week'
   }
  }
  if(saved.background==='photo'){
   const owner=saved
   action('stylePhoto',{revision}).then(r=>{
    if(owner!==saved)return
    photo=r.photo||''
    paint()
    if(editor&&pane==='look')controls()
   }).catch(()=>{if(owner===saved&&editor)message(text('Фото жүктелмеді|Фото не загрузилось|Photo unavailable'))})
  }
 }
 function widgets(next,all){
  const set=active().widgets
  const count=(label,n,icon)=>`<span>${ic(icon)}${label} <b>${n}</b></span>`
  return set.map(k=>{
   if(k==='next')return nextClassCard(next)
   if(k==='today'){
    const rows=view.dateRows?.[view.today]||view.lessons.filter(l=>String(l.day)===dayIndex(view.today))
    return `<div class="sk-summary">${count(kt('today'),rows.length,'sun')}${rows.length?`<span>${ic('clock')}${esc(rows[0].slots)}${rows.length>1?' → '+esc(rows.at(-1).slots):''}</span>`:kt('empty')}</div>`
   }
   return `<div class="sk-summary">${count(text('Аптадағы сабақтар|Пар за неделю|Classes this week'),all.length,'calendar-days')}${count(text('Оқу күндері|Учебных дней|Study days'),new Set(all.map(l=>l.day)).size,'calendar-check')}${count(text('Пәндер|Предметов|Subjects'),new Set(all.map(l=>l.subjects)).size,'book-open')}</div>`
  }).join('')
 }
 function month(anchor,group){
  if(active().layout!=='calendar')return ''
  const stamp=tDate(anchor,day==='all'?dayIndex(view.today):day)
  const first=stamp.slice(0,8)+'01',d=new Date(first+'T12:00:00Z')
  const length=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
  const name=lang===0?kkMonths[d.getUTCMonth()]+' '+d.getUTCFullYear():d.toLocaleDateString(lang===1?'ru-RU':'en-GB',{month:'long',year:'numeric',timeZone:'UTC'})
  const arrow=(id,label,icon)=>`<button data-action="calendarDay:${id}" aria-label="${text(label)}">${ic(icon)}</button>`
  return `<section class="sk-month"><div>${arrow(tDate(first,-1),'Өткен ай|Предыдущий месяц|Previous month','chevron-left')}<b>${name}</b>${arrow(tDate(first,length),'Келесі ай|Следующий месяц|Next month','chevron-right')}</div>
  ${abbr.map(s=>`<small>${text(s)}</small>`).join('')}
  ${Array.from({length},(_,i)=>{
   const date=tDate(first,i)
   const rows=view.dateRows?.[date]||view.lessons.filter(l=>String(l.day)===dayIndex(date))
   const n=rows.filter(l=>!group||group===tGroup(l)).length
   return `<button data-action="calendarDay:${date}" ${i?'':`style="grid-column-start:${+dayIndex(first)+1}"`} aria-pressed="${day!=='all'&&date===stamp}" ${date===view.today?'aria-current="date"':''} aria-label="${date} · ${text('Сабақ саны|Пар|Classes')} ${n}">${i+1}${n?`<b>${n}</b>`:''}</button>`
  }).join('')}</section>`
 }
 function studentTable(rows,row){
  if(active().layout!=='table'||day!=='all'||!rows.length)return ''
  const cols=days.map((s,i)=>i).filter(i=>i<5||rows.some(l=>+l.day===i))
  const slots=[...new Set(rows.map(l=>l.slots))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))
  return `<div class="sk-table" tabindex="0"><table><thead><tr><th>${text('Уақыт|Время|Time')}</th>${cols.map(i=>`<th>${button('day:'+i,text(abbr[i]))}</th>`).join('')}</tr></thead>
  <tbody>${slots.map(slot=>`<tr><th>${esc(slot)}</th>${cols.map(i=>`<td>${rows.filter(l=>+l.day===i&&l.slots===slot).map(row).join('')||'—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
 }
 // Keep accent text and foreground readable even when the user chooses white or black.
 function luminance(hex){
  return hex.slice(1).match(/../g).reduce((s,n,i)=>{
   const v=parseInt(n,16)/255
   return s+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  },0)
 }
 function paint(){
  if(!view)return
  const s=active(), dark=s.mode==='auto'?system.matches:s.mode==='dark'
  const lum=luminance(s.accent)
  const accentText=dark?lum<.42:lum>.14
  const vars={
   accent:s.accent,contrast:lum>.179?'#000':'#fff',
   strong:accentText?`color-mix(in srgb, ${s.accent} 36%, ${dark?'white':'black'})`:s.accent,
   radius:s.radius+'px',alpha:s.opacity+'%',type:fonts[s.font],scale:s.size/100,
   blur:s.blur?'blur(16px) saturate(130%)':'none'
  }
  const root=document.body
  root.dataset.skin=dark?'night':'day'
  root.dataset.wall=s.background
  root.dataset.layout=s.layout
  root.dataset.motion=s.motion
  for(const [k,v] of Object.entries(vars))root.style.setProperty('--sk-'+k,v)
  const pic=s.background==='photo'&&(upload||photo)
  root.style.setProperty('--sk-photo',pic?`url("data:image/jpeg;base64,${pic}")`:'none')
  for(const el of main.querySelectorAll('[data-course]')){
   const target=el.closest('.kt-lesson')||el
   const color=s.subjects[el.dataset.course]
   if(typeof color==='string'){
    target.style.setProperty('--stripe',color)
    target.classList.add('sk-tinted')
   }else{
    target.style.removeProperty('--stripe')
    target.classList.remove('sk-tinted')
   }
  }
 }
 system.addEventListener('change',()=>{if(view)paint()})
 function dispose(){
  finish()
  saved=null;revision=null;photo=''
  for(const k of ['skin','wall','layout','motion'])delete document.body.dataset[k]
  for(const k of Array.from(document.body.style))if(k.startsWith('--sk-'))document.body.style.removeProperty(k)
 }
 function choice(key,items){
  return `<div class="sk-choice">${items.map(([id,name,icon])=>`<button type="button" data-set="${key}" data-value="${id}" aria-pressed="${draft[key]===id}">${icon?ic(icon):''}${text(name)}</button>`).join('')}</div>`
 }
 const range=(key,name,min,max,unit,step=1)=>`<label class="sk-range"><span>${text(name)}<output>${draft[key]+unit}</output></span><input type="range" min="${min}" max="${max}" step="${step}" value="${draft[key]}" data-key="${key}" data-unit="${unit}"></label>`
 const heading=s=>`<h3>${text(s)}</h3>`
 function looks(){
  const selected=themes.findIndex(([,bg])=>draft.background===bg)
  return `<section class="sk-themes">${themes.map(([name,bg,mode,c],i)=>`<button data-theme="${i}" aria-pressed="${i===selected}">
    <span class="sk-tile" data-wall="${bg}" style="--sample:${c}"><i></i><i></i><i></i>${i===selected?ic('check'):''}</span>${name}</button>`).join('')}</section>
  ${heading('Режим|Режим|Mode')}
  ${choice('mode',[['light','Ашық|Светлый|Light','sun'],['dark','Қараңғы|Тёмный|Dark','moon'],['auto','Авто|Авто|Auto','monitor']])}
  ${heading('Негізгі түс|Акцентный цвет|Accent color')}
  <div class="sk-colors">${colors.map(c=>`<button style="background:${c}" data-set="accent" data-value="${c}" aria-label="${c}" aria-pressed="${draft.accent===c}">${draft.accent===c?ic('check'):''}</button>`).join('')}
  <label class="sk-custom">${ic('plus')}<input type="color" data-key="accent" value="${draft.accent}" aria-label="${text('Өз түсім|Свой цвет|Custom color')}"></label></div>
  ${heading('Фон|Фон|Background')}
  <div class="sk-walls">${themes.map(([name,bg])=>`<button data-set="background" data-value="${bg}" data-wall="${bg}" title="${name}" aria-label="${name}" aria-pressed="${bg===draft.background}"></button>`).join('')}
  ${upload||photo?`<button data-set="background" data-value="photo" aria-label="${text('Фото|Фото|Photo')}" aria-pressed="${draft.background==='photo'}">${ic('image')}</button>`:''}</div>
  <label class="sk-upload">${ic('image-plus')}${text('Фото жүктеу|Загрузить фото|Upload photo')}<input type="file" accept="image/jpeg,image/webp,image/png"></label>
  <small>${text('JPG, PNG, WebP · 10 МБ дейін|JPG, PNG, WebP до 10 МБ|JPG, PNG, WebP up to 10 MB')}</small>
  ${heading('Карточкалар|Карточки|Cards')}
  ${range('radius','Дөңгелектеу|Скругление|Corner radius',0,28,' px')}
  ${range('opacity','Мөлдірсіздік|Непрозрачность|Opacity',65,100,'%')}
  <label class="sk-switch">${text('Күңгірт шыны|Матовое стекло|Frosted glass')}<input type="checkbox" data-key="blur" ${draft.blur?'checked':''}></label>
  ${heading('Қаріп|Шрифт|Font')}
  <select aria-label="${text('Қаріп|Шрифт|Font')}" data-key="font">${options([['system','Segoe UI'],['humanist','Trebuchet MS'],['serif','Georgia'],['mono','Consolas']],draft.font)}</select>
  ${range('size','Мәтін өлшемі|Размер текста|Text size',90,120,'%',5)}
  ${heading('Анимация|Анимация|Motion')}
  ${choice('motion',[['smooth','Тегіс|Плавная|Smooth'],['reduced','Аз|Минимум|Reduced'],['off','Жоқ|Выкл.|Off']])}`
 }
 function schedule(){
  const rows=[...view.lessons,...Object.values(view.dateRows||{}).flat()]
  const subjects=[...new Set(rows.map(l=>l.subjects))].sort()
  const names=widgetNames()
  const items=[...draft.widgets,...Object.keys(names).filter(k=>!draft.widgets.includes(k))]
  const move=(i,step)=>`<button data-move="${i}" data-step="${step}" aria-label="${text(step===1?'Төмен|Ниже|Down':'Жоғары|Выше|Up')}" ${i+step<0||i+step>=draft.widgets.length?'disabled':''}>${ic(step===1?'chevron-down':'chevron-up')}</button>`
  return `${heading('Кесте түрі|Вид расписания|Schedule layout')}
   ${choice('layout',[['default','Бастапқы|Стандарт|Default','panels-top-left'],['table','Кесте|Таблица|Table','table-2'],['list','Тізім|Список|List','list'],['cards','Карталар|Карточки|Cards','layout-grid'],['calendar','Күнтізбе|Календарь|Calendar','calendar-days']])}
   <small>${text('Кестені апта көрінісінде салыстырыңыз.|Таблица и список лучше видны в режиме «Неделя».|Switch to the week view to compare table and list layouts.')}</small>
   ${heading('Виджеттер|Виджеты|Widgets')}
   ${items.map((k,i)=>`<div class="sk-widget"><label><input type="checkbox" data-widget="${k}" ${draft.widgets.includes(k)?'checked':''}>${names[k]}</label>${draft.widgets.includes(k)?move(i,-1)+move(i,1):''}</div>`).join('')}
   ${heading('Пән түстері|Цвета предметов|Subject colors')}
   ${subjects.map((name,i)=>{
    const c=draft.subjects[name]
    const fallback=(view.role==='teacher'?['#5888ed','#1db18e','#9473e0','#eea247','#d9729a','#3aabcd'][i%6]:['#6786fa','#2eb9ad','#ab8bf1','#f3b662'][[...new Set(view.lessons.map(l=>l.subjects))].indexOf(name)%4])||'#2853e5'
    return `<div class="sk-widget"><label><input type="color" data-subject="${esc(name)}" value="${typeof c==='string'?c:fallback}">${esc(name)}</label><button data-clear="${esc(name)}" aria-label="${text('Түсті қайтару|Сбросить цвет|Reset color')}">${ic('rotate-ccw')}</button></div>`
   }).join('')||`<small>${text('Кестеде пәндер жоқ|В расписании пока нет предметов|No subjects in your schedule yet')}</small>`}`
 }
 function ai(){
  const samples=[
   'Ғарыш, күлгін батырмалар және мөлдір карточкалар|Космос, фиолетовые кнопки и прозрачные карточки|Space with purple buttons and glass cards',
   'Жасыл реңктер, ірі қаріп, анимациясыз|Зелёные оттенки, крупный шрифт, без анимации|Green tones, large text, no animations',
   'Жылы минимализм және шабдалы түсті акценттер|Тёплый минимализм с персиковыми акцентами|Warm minimalism with peach accents'
  ]
  return `<div class="sk-magic">${ic('sparkles')}<b>${text('Өз стиліңізді сипаттаңыз|Опишите свой стиль|Describe your style')}</b></div>
   <textarea maxlength="700" rows="4" aria-label="${text('Сипаттама|Описание|Description')}" placeholder="${text(samples[0])}">${esc(aiText)}</textarea>
   <small>${text('GroqCloud тек осы мәтінді алады. Фото мен кесте жіберілмейді.|GroqCloud получит только это описание. Фото и расписание останутся в Keste Go.|Only your description goes to GroqCloud. Photos and schedules stay in Keste Go.')}</small>
   <button class="sk-primary sk-generate" data-do="generate">${ic('sparkles')}${text('Жіберу және құру|Отправить и создать|Send and generate')}</button>
   ${aiUndo?`<button class="sk-undo" data-do="undo">${ic('undo-2')}${text('Қайтару|Отменить вариант ИИ|Undo AI suggestion')}</button>`:''}
   ${heading('Идеялар|Идеи для оформления|Ideas')}
   ${samples.map(s=>`<button class="sk-sample" data-do="sample">${text(s)}${ic('arrow-up-left')}</button>`).join('')}`
 }
 function controls(reset=false){
  const box=editor.querySelector('.sk-controls'),pos=reset?0:box.scrollTop
  box.innerHTML=pane==='look'?looks():pane==='plan'?schedule():ai()
  editor.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pane===pane))
  icons()
  box.scrollTop=pos
 }
 function message(s=''){
  notice=s
  editor.querySelector('.sk-footer [role=status]').textContent=s
 }
 function resize(){
  if(!editor)return
  const stage=editor.querySelector('.sk-stage')
  const width=stage.clientWidth
  const target=innerWidth<=760?Math.max(width,385):innerWidth<=900?820:Math.max(1150,Math.min(innerWidth,1320))
  editor.querySelector('.sk-screen').style.zoom=Math.min(1,width/target)
 }
 function open(){
  if(editor||!view)return
  returnTo={day,teacherMode}
  draft=structuredClone(saved)
  pane='look';aiText='';aiUndo=null;notice='';busy=false
  editor=document.createElement('dialog')
  editor.className='sk-editor'
  editor.setAttribute('aria-labelledby','sk-title')
  editor.innerHTML=`<div class="sk-heading"><span>${ic('palette')}</span><h2 id="sk-title">${title()}</h2>
   <button data-do="cancel" aria-label="${text(closeLabel)}">${ic('x')}</button></div>
   <div class="sk-body">
    <div class="sk-panel"><div class="sk-tabs">
    <button data-pane="look">${ic('swatch-book')}${text('Стиль|Стиль|Style')}</button>
    <button data-pane="plan">${ic('panels-top-left')}${text('Кесте|Расписание|Schedule')}</button>
    <button data-pane="ai">${ic('sparkles')}${text('ЖИ|ИИ|AI')}</button></div>
    <div class="sk-controls"></div></div>
    <div class="sk-canvas"><div class="sk-preview-bar"><span>${ic('eye')}${text('Алдын ала қарау|Предпросмотр|Live preview')}</span>
    <button data-do="expand" aria-pressed="false">${ic('maximize-2')}${text('Ашу|Развернуть|Expand')}</button></div>
    <div class="sk-stage" tabindex="0"><div class="sk-screen" inert></div></div></div>
   </div>
   <div class="sk-footer"><button data-do="reset">${ic('rotate-ccw')}${text('Қалпына келтіру|Сбросить|Reset')}</button>
    <span role="status"></span><button data-do="cancel">${text('Бас тарту|Отмена|Cancel')}</button>
    <button class="sk-primary" data-do="save">${ic('check')}${actionLabel()}</button></div>`
  document.body.append(editor)
  const screen=editor.querySelector('.sk-screen')
  screen.append($('header'),main)
  controls(true)
  editor.addEventListener('click',click)
  editor.addEventListener('input',input)
  editor.addEventListener('change',changeInput)
  editor.addEventListener('cancel',e=>{e.preventDefault();if(!busy||busy==='design')cancel()})
  editor.showModal()
  observer=new ResizeObserver(resize)
  observer.observe(editor.querySelector('.sk-stage'))
  resize()
 }
 function finish(){
  if(!editor)return
  observer.disconnect()
  document.body.prepend($('header'),main)
  editor.close();editor.remove()
  editor=null;draft=null;upload='';aiUndo=null;aiText='';busy=false
 }
 function cancel(){
  day=returnTo.day;teacherMode=returnTo.teacherMode
  finish()
  draw()
  $('.sk-trigger')?.focus({preventScroll:true})
 }
 function applyLayout(){
  if(draft.layout==='default'){
   day=view.role==='student'&&!phone.matches?'all':dayIndex(view.today)
   teacherMode=matchMedia('(max-width:900px)').matches?'day':'week'
  }
  else if(draft.layout==='calendar'){day=day==='all'?dayIndex(view.today):day;teacherMode='day'}
  else{day='all';teacherMode='week'}
 }
 function lock(value,info=''){
  busy=value
  editor.querySelector('.sk-panel').inert=!!value
  editor.querySelectorAll('[data-do=save],[data-do=reset]').forEach(b=>b.disabled=!!value)
  editor.querySelectorAll('[data-do=cancel]').forEach(b=>b.disabled=value===true)
  message(info)
 }
 async function save(){
  const current=editor
  const settings=draft
  const pic=settings.background==='photo'?upload:''
  lock(true,text('Сақталуда…|Сохраняю…|Saving…'))
  try{
   const result=await action('saveStyle',{revision,settings,...(pic?{photo:pic}:{})})
   if(editor!==current)return
   view.style=result.style
   revision=result.style.revision
   if(settings.background!=='photo')photo=''
   else if(pic)photo=pic
   saved=settings
   finish()
   draw()
   $('.sk-trigger')?.focus({preventScroll:true})
   live?.refresh()
  }catch(e){
   if(current!==editor)return
   if(['session','revoked'].includes(e.message))return signOut(e.message)
   if(e.message==='stale'){
    lock(false,text('Басқа құрылғыда өзгертілді. Жауып, қайта ашыңыз.|Стиль изменён на другом устройстве. Закройте и откройте редактор.|Style changed elsewhere. Close and reopen the editor.'))
    live?.refresh()
   }else lock(false,text('Сақталмады. Қайталаңыз.|Не удалось сохранить. Повторите попытку.|Could not save. Try again.'))
  }
 }
 async function generate(){
  if(!aiText.trim()){editor.querySelector('textarea').focus();return}
  const current=editor
  lock('design',text('ЖИ стиль дайындауда…|ИИ подбирает стиль…|Designing…'))
  try{
   const result=await action('design',{text:aiText,sendToGroq:true})
   if(editor!==current)return
   if(!result.patch)throw Error(result.problem)
   aiUndo={...structuredClone(draft)}
   Object.assign(draft,result.patch)
   if(result.patch.layout)applyLayout()
   draw()
   controls()
   lock(false,text('Стиль дайын|Вариант готов. Сохраните, если нравится.|Preview ready. Save to keep it.'))
  }catch(e){
   if(editor!==current)return
   if(['session','revoked'].includes(e.message))return signOut(e.message)
   const why={missing:'GroqCloud қосылмаған|GroqCloud не настроен|GroqCloud not configured',key:'Groq кілтін тексеріңіз|Проверьте ключ Groq|Check Groq key',secret:'Кілтті алып тастаңыз|Удалите ключ из описания|Remove the secret from your description',limit:'Кейінірек қайталаңыз|Лимит Groq. Повторите позже.|Groq rate limit. Try later.',format:'Басқаша сипаттаңыз|Опишите стиль другими словами|Try a different description'}
   lock(false,text(why[e.message]||'ЖИ қолжетімсіз|ИИ недоступен. Попробуйте позже.|AI unavailable. Try later.'))
  }
 }
 function click(e){
  const b=e.target.closest('button')
  if(!b||b.closest('.sk-screen'))return
  if(busy&&!(busy==='design'&&b.dataset.do==='cancel'))return
  const d=b.dataset
  message()
  if(d.pane){pane=d.pane;controls(true);return}
  if(d.do==='save')return save()
  if(d.do==='cancel')return cancel()
  if(d.do==='generate')return generate()
  if(d.do==='sample'){editor.querySelector('textarea').value=aiText=b.textContent.trim();return}
  if(d.do==='expand'){
   const big=editor.classList.toggle('expanded')
   b.setAttribute('aria-pressed',big)
   b.innerHTML=big?ic('minimize-2')+text('Артқа|К настройкам|Back'):ic('maximize-2')+text('Ашу|Развернуть|Expand')
   icons();return
  }
  if(d.do==='undo'){draft=aiUndo;aiUndo=null;applyLayout()}
  if(d.do==='reset'){draft=defaults();aiUndo=null;applyLayout()}
  if(d.theme){
   const [,background,mode,accent,radius,opacity]=themes[+d.theme]
   Object.assign(draft,{background,mode,accent,radius,opacity,blur:opacity<95})
  }
  if(d.set){draft[d.set]=d.value;if(d.set==='layout')applyLayout()}
  if(d.move){
   const i=+d.move
   draft.widgets.splice(i+Number(d.step),0,draft.widgets.splice(i,1)[0])
  }
  if(d.clear)delete draft.subjects[d.clear]
  if(d.set==='layout'||d.move||d.do==='reset'||d.do==='undo')draw()
  else paint()
  controls()
 }
 function input(e){
  if(busy)return
  const el=e.target,k=el.dataset.key
  if(el.tagName==='TEXTAREA'){aiText=el.value;return}
  if(el.dataset.subject){
   draft.subjects={...draft.subjects,[el.dataset.subject]:el.value}
  }else if(k){
   draft[k]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value
   if(el.type==='range')el.parentNode.querySelector('output').textContent=el.value+el.dataset.unit
   if(k==='accent'){
    editor.querySelectorAll('[data-set=accent]').forEach(b=>{b.setAttribute('aria-pressed','false');b.replaceChildren()})
    el.parentNode.style.background=el.value
   }
  }else return
  if(notice)message()
  paint()
 }
 async function changeInput(e){
  if(busy)return
  const el=e.target,k=el.dataset.widget
  if(k){
   draft.widgets=el.checked?[...draft.widgets,k]:draft.widgets.filter(x=>x!==k)
   draw();controls();return
  }
  if(el.type!=='file'||!el.files.length)return
  const file=el.files[0],current=editor
  lock(true,text('Жүктелуде…|Обработка фото…|Processing image…'))
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error()
   const img=await createImageBitmap(file)
   if(editor!==current){img.close();return}
   const scale=Math.min(1,1600/Math.max(img.width,img.height))
   const canvas=document.createElement('canvas')
   canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
   img.close()
   for(const quality of [.84,.66,.48,.3,.15]){
    const bytes=canvas.toDataURL('image/jpeg',quality).split(',')[1]
    if(bytes&&bytes.length<=720000){
     upload=bytes;draft.background='photo';draft.opacity=85;draft.blur=true
     paint();controls();lock(false);return
    }
   }
   throw Error()
  }catch{
   if(editor===current)lock(false,text('Басқа фото таңдаңыз|Выберите другое фото до 10 МБ|Choose another image under 10 MB'))
  }
 }
 return {start,sync,trigger,paint,widgets,month,studentTable,open,dispose}
})()

