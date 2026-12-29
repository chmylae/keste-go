'use strict'

// A watch only carries a cursor. Each portal reloads its own authorized view.
// Never put access tokens in the URL, a cross-tab message or a notification.
function followChanges(auth, pull, expired, state){
 let stopped=false, running=false, queued=false, cursor='', timer, retry=1500
 let request
 function fail(error){
  if(stopped)return
  if(['revoked','session'].includes(error.message)){
   stop();expired(error.message)
  }else state('offline')
 }
 async function refresh(){
  if(stopped)return
  queued=true
  if(running)return
  running=true
  try{
   while(queued&&!stopped){
    queued=false
    await pull()
    if(!stopped)state('online')
   }
  }catch(error){
   fail(error)
   if(!stopped)queueRetry()
  }finally{running=false}
 }
 function queueRetry(){
  clearTimeout(timer)
  timer=setTimeout(refresh,3500)
 }
 function later(ms){
  return new Promise(resolve=>setTimeout(resolve,ms))
 }
 async function watch(){
  while(!stopped){
   const controller=request=new AbortController()
   const timeout=setTimeout(()=>controller.abort(),30000)
   try{
    const res=await fetch(location.pathname==='/admin/'?'/admin/api/watch':'/api/watch',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({...auth,cursor}),signal:controller.signal})
    const data=await res.json()
    if(stopped)return
    if(!res.ok||!data.cursor)throw Error(data.error||'network')
    retry=1500
    if(data.cursor!==cursor){
     cursor=data.cursor
     await refresh()
    }
   }catch(error){
    if(stopped)return
    fail(error)
    if(stopped)return
    // Continue checking the snapshot if only the notification channel failed.
    await later(retry)
    if(!stopped)await refresh()
    retry=Math.min(retry*2,10000)
   }finally{clearTimeout(timeout)}
  }
 }
 function wake(){
  if(!document.hidden)refresh()
 }
 function stop(){
  if(stopped)return
  stopped=true;request?.abort();clearTimeout(timer)
  document.removeEventListener('visibilitychange',wake)
  window.removeEventListener('online',wake)
  window.removeEventListener('pagehide',stop)
 }
 document.addEventListener('visibilitychange',wake)
 window.addEventListener('online',wake)
 window.addEventListener('pagehide',stop)
 state('waiting')
 watch()
 return {refresh,stop}
}

function syncBadge(lang,state){
 const words={
  online:['Автожаңарту','Автообновление','Live updates'],
  waiting:['Қосылуда…','Подключение…','Connecting…'],
  offline:['Қайта қосылуда…','Восстанавливаем связь…','Reconnecting…']
 }
 return `<span class="sync-badge ${state}" role="status">${words[state][lang]}</span>`
}

