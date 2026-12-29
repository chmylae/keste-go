// No account or timetable data is stored in the worker or shown on the lock screen.
self.addEventListener('push', event => {
 let data={}
 try{data=event.data.json()}catch{}
 const messages=data.test
  ?['Хабарламалар жұмыс істейді.','Проверка прошла успешно. Уведомления работают.','Test successful. Notifications are working.']
  :['Кесте өзгерді. Өзгерістерді көру үшін ашыңыз.','Расписание изменилось. Нажмите, чтобы посмотреть.','Your schedule changed. Tap to see details.']
 event.waitUntil(self.registration.showNotification('Keste Go',{
  body:messages[data.lang]||messages[0],icon:'/assets/go-192.png',
  tag:data.test?'keste-test':'keste-schedule',renotify:true
 }))
})

self.addEventListener('notificationclick', event => {
 event.notification.close()
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  const tab=windows.find(c=>new URL(c.url).pathname==='/')
  if(!tab)return self.clients.openWindow('/#notices')
  await tab.focus()
  tab.postMessage('open-notices')
 })())
})
