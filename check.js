const find=s=>document.querySelector(s),language=find('select'),button=find('button')
language.selectedIndex=Number(localStorage.getItem('lang')||1)
const t=s=>s.split('|')[language.selectedIndex]
let reg,key,busy=false
const show=s=>find('output').textContent=t(s)
const api=async(path,data)=>{
 const response=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 if(!response.ok)throw Error(String(response.status))
 return response.json()
}
async function status(){
 const job=localStorage.getItem('job')
 if(!job||location.hash==='#received'||busy)return
 const result=await api('/status',{job})
 if(result.status==='waiting'){
  show('Сайтты жабыңыз. Хабарлама 10 секундтан кейін жіберіледі.|Закройте сайт. Через 10 секунд сервер отправит уведомление.|Close the site. The server will send a notification in 10 seconds.')
  setTimeout(()=>status().catch(()=>{}),3000)
 }else if(result.status==='accepted'){
  show('Жеткізу қызметі хабарламаны қабылдады.|Служба доставки приняла уведомление. Проверьте экран блокировки.|The push service accepted the message. Check your lock screen.')
 }else if(result.status!=='unknown')show('Жіберілмеді. Қайталап көріңіз.|Не удалось отправить. Попробуйте ещё раз через 30 секунд.|Delivery failed. Retry in 30 seconds.')
}
async function init(){
 document.documentElement.lang=['kk','ru','en'][language.selectedIndex]
 find('h1').textContent=t('Хабарламаларды тексеру|Проверка уведомлений|Test notifications')
 find('p').textContent=t('Хабарламаларға рұқсат беріңіз де, сайтты жабыңыз. 10 секундтан кейін телефоныңызға хабарлама келеді.|Нажмите кнопку, разрешите уведомления и закройте сайт. Через 10 секунд отправим одно сообщение на этот телефон.|Tap below, allow notifications and close the site. We’ll send one message to this phone after 10 seconds.')
 find('footer').textContent=t('Бұл тек тексеру. Аккаунт пен сабақ кестесі қажет емес.|Это разовая проверка Web Push. Вход в аккаунт и расписание группы для неё не нужны.|One-time Web Push test. No account or schedule required.')
 button.textContent=t('Хабарлама жіберу|Отправить через 10 секунд|Send in 10 seconds')
 if((/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches){
  button.hidden=true
  return show('Safari → Бөлісу → Басты экранға қосу. Keste Go белгішесін ашыңыз.|В Safari нажмите «Поделиться» → «На экран Домой». Потом откройте Keste Go с новой иконки. Нужна iOS 16.4 или новее.|In Safari, select Share → Add to Home Screen. Open Keste Go from the new icon. Requires iOS 16.4 or later.')
 }
 if(!navigator.serviceWorker||!window.Notification||!window.PushManager){
  button.hidden=true
  return show('Chrome браузерін қолданыңыз.|Откройте в обычном браузере, например в Chrome на Android.|Open in your browser, such as Chrome on Android.')
 }
 if(location.hash==='#received')show('Хабарлама келді!|Уведомление получено!|Notification received!')
 await navigator.serviceWorker.register('/worker.js')
 reg=await navigator.serviceWorker.ready
 const data=await api('/public')
 key=data.public
 button.disabled=false
 await status()
}
language.onchange=()=>{localStorage.setItem('lang',language.selectedIndex);location.reload()}
button.onclick=async()=>{
 button.disabled=true;busy=true
 try{
  if(await Notification.requestPermission()!=='granted')return show('Хабарламаларға рұқсат беріңіз.|Разрешите уведомления для Keste Go в настройках устройства.|Please allow notifications for Keste Go in device settings.')
  const bytes=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0))
  const current=await reg.pushManager.getSubscription()
  if(current&&String(new Uint8Array(current.options.applicationServerKey))!==String(bytes))await current.unsubscribe()
  const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})
  const data=await api('/test',{public:key,subscription:sub.toJSON(),lang:language.selectedIndex})
  history.replaceState(null,'','/')
  localStorage.setItem('job',data.job)
  busy=false
  await status()
 }catch(e){
  show(e.message==='429'?'30 секунд күтіңіз.|Подождите 30 секунд перед повторной отправкой.|Wait 30 seconds before retrying.':'Бетті жаңартып, қайталап көріңіз.|Обновите страницу и повторите. Проверьте доступ в интернет и разрешение на уведомления.|Refresh and try again. Check your connection and notification permission.')
 }finally{busy=false;button.disabled=false}
}
init().catch(()=>show('Бетті жаңартыңыз.|Не удалось подключиться. Обновите страницу.|Connection failed. Reload this page.'))
