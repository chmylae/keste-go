self.addEventListener('push',event=>{
 const lang=event.data?.json()?.lang
 const messages=['Хабарламалар жұмыс істейді.','Проверка прошла успешно. Уведомления работают.','Test successful. Notifications are working.']
 event.waitUntil(self.registration.showNotification('Keste Go',{body:messages[lang]||messages[1],icon:'/assets/go-192.png',tag:'check',renotify:true}))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(self.clients.openWindow('/#received'))
})
