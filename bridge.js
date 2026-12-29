const linked=location.protocol!=='file:'
const portalMode=linked?location.pathname.startsWith('/campus/'):location.hash.startsWith('#campus')
const campusUrl=location.origin+'/'
const adminUrl='/admin/'
if(!linked)window.addEventListener('hashchange',()=>location.reload())
const messages={
 elapsed:'Сабақ басталып кетті. Келесі аптаны таңдаңыз.|Пара уже началась. Выберите будущую дату.|This class has started. Pick a future date.',
 busy:'Уақыт немесе кабинет бос емес.|Время или кабинет уже заняты.|The time or room is already taken.',
 booked:'Белсенді бронь бар. Броньдарды тексеріңіз.|Изменения затрагивают бронь. Проверьте раздел «Бронирование».|This change affects a reservation. Check room bookings.',
  dated:'Күнге бекітілген алмастыруға кедергі бар.|Изменение затронет подтверждённую разовую замену.|This conflicts with a confirmed one-day cover.',
 generating:'Есептеу жүріп жатыр. Қайталап көріңіз.|Уже идёт расчёт. Повторите через несколько секунд.|A solver is running. Try again shortly.',
 generation:'Есептеу модулі қолжетімсіз.|Модуль расчёта недоступен. Проверьте установку OR-Tools.|Solver unavailable. Check the OR-Tools installation.',
 occupied:'Профиль немесе шақыру бар.|У преподавателя уже есть аккаунт или приглашение. Проверьте раздел «Доступ».|Teacher already has an account or invitation. Check Access.',
 limited:'Кейін қайталап көріңіз.|Слишком много попыток. Повторите позже.|Too many attempts. Try again later.',
 group:'Топ табылмады.|Группа недоступна. Войдите заново.|Group unavailable. Sign in again.',
 teacher:'Оқытушы табылмады.|Преподаватель недоступен. Войдите заново.|Teacher unavailable. Sign in again.',
 denied:'Код қате|Неверный код преподавателя|Invalid teacher code',
 password:'Құпиясөз қате|Неверный пароль|Wrong password',
 pending:'Өтінім бар|По этой паре уже есть заявка|This class already has a request',
 session:'Қайта кіріңіз|Войдите заново|Please sign in again',
 stale:'Деректер өзгерді. Терезені жауып, жазбаны қайта ашыңыз.|Запись уже изменилась. Закройте форму и откройте запись заново. Ваши правки не сохранены.|This record has changed. Close the form and reopen the record. Your edits were not saved.',
 duplicate:'Атау қайталанды|Такое название уже существует|Name already exists',
 invalid:'Деректерді тексеріңіз|Проверьте введённые данные|Check your input',
 network:'Сервер қолжетімсіз|Нет связи с локальным сервером|Local server unavailable'
}
async function digestCode(code){
 const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))
 return Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,'0')).join('')
}
async function exchange(action,data={},language=0){
 function error(key){throw Object.assign(Error((messages[key]||messages.invalid).split('|')[language]),{code:key})}
 if(linked){
  let response
  try{
   response=await fetch('/admin/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   const out=await response.json()
   if(response.ok)return out
   response=out
  }catch{error('network')}
  error(response.error)
 }
 // Single-file preview, same browser profile only.
 const prefix='smartkeste.org.'
 if(action==='list')return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(localStorage.getItem(k)))
 const path=prefix+data.org
 const item=JSON.parse(localStorage.getItem(path))
 const inboxKey='sk.requests.'+data.org
 const requests=JSON.parse(localStorage.getItem(inboxKey)||'[]')
 if(action==='create'||action==='save'){
  if(item?.revision!==data.previous)error('stale')
  if(data.decision){
   const req=requests.find(x=>x.id===data.decision.id&&x.status==='pending')
   if(!req)error('stale')
   req.status=data.decision.status
  }
  localStorage.setItem(path,JSON.stringify({...data.record,staff:data.staff}))
  if(data.decision)localStorage.setItem(inboxKey,JSON.stringify(requests))
  return {}
 }
 if(action==='login')return {record:item}
 if(action==='logout')return {}
 if(action==='inbox')return requests
 if(!data.code||item?.staff?.[data.teacher]!==await digestCode(data.code.trim()))error('denied')
 if(action==='request'){
  const before=item.publicData?.find(l=>l.id===data.lesson&&l.teacherId===data.teacher)
  if(!before||JSON.stringify(before)!==JSON.stringify(data.before))error('stale')
  if(requests.some(x=>x.lesson===data.lesson&&x.status==='pending'))error('pending')
  requests.unshift({id:crypto.randomUUID(),status:'pending',teacher:data.teacher,lesson:data.lesson,before,changes:data.changes,reason:data.reason})
  localStorage.setItem(inboxKey,JSON.stringify(requests))
 }
 return requests.filter(x=>x.teacher===data.teacher)
}
const decisionLabels={superseded:'Сабақ өзгерді|Занятие изменено|Class changed',pending:'Қаралуда|На рассмотрении|Pending',approved:'Бекітілді|Одобрено|Approved',rejected:'Қабылданбады|Отклонено|Declined'}
