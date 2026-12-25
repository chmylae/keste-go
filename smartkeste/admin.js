'use strict'
const groups=college.roster.groups
const faculties=[...new Set(groups.map(g=>g.faculty))]
const groupLabel='Топ|Группа|Group',facultyLabel='Факультет|Факультет|Faculty'
const note='Демо. Өзгерістер осы браузердегі Keste Go кестесінде көрінеді.|Демо. Изменения видны в Keste Go только в этом браузере.|Demo. Changes appear in Keste Go in this browser only.'
let group=groups[0],active=0,edited=null,last=null
const label=(k,t,list,value)=>select(k,t,list.map((x,i)=>[x.id??i,x.name??text(x)]),value)
const links=l=>`<div class="links"><a href="../?role=student&id=${l.groupId}" target="_blank" rel="noopener">${ic('graduation-cap')}${esc(l.groups)}${ic('arrow-up-right')}</a><a href="../?role=teacher&id=${l.teacherId}" target="_blank" rel="noopener">${ic('book-open')}${esc(l.teachers)}${ic('arrow-up-right')}</a></div>`
function render(){
 document.documentElement.lang=['kk','ru','en'][lang]
 $('header').innerHTML=`<div class="rail"><div class="wordmark">${ic('layers')}SmartKeste</div>${language()}<a href="../">Keste Go ${ic('arrow-up-right')}</a></div>`
 const lessons=college.publicData.filter(l=>l.groupId===group.id)
 const picks=lessons.filter(l=>+l.day===active)
 const changed=college.publicData.filter(l=>!baseline.includes(l))
 const stat=(n,t)=>`<div><strong>${n}</strong> ${text(t)}</div>`
 main.innerHTML=`<section class="banner"><small>SMARTKESTE &nbsp; / &nbsp; CAMPUS</small><h1>Astana Polytechnic College</h1>
 <div class="stats">${stat(new Set(rooms.map(r=>r.name.split(' · ')[0])).size,'Корпус|Корпуса|Buildings')}${stat(rooms.length,'Кабинет|Кабинетов|Rooms')}${stat(groups.length,'Топ|Групп|Groups')}${stat(Object.keys(college.roster.teachers).length,'Оқытушы|Преподавателей|Teachers')}</div></section>
 <div class="hint">${ic('info')}${text(note)}</div>
 <section class="panel">
 <div class="line"><h2>${text('Сабақ кестесі|Расписание занятий|Class schedule')}</h2>
 ${changed.length?button('reset',ic('rotate-ccw')+text('Қалпына келтіру|Сбросить правки|Reset edits')):''}</div>
 <div class="filters">${label('faculty',facultyLabel,faculties.map(name=>({name})),faculties.indexOf(group.faculty))}${label('group',groupLabel,groups.filter(g=>g.faculty===group.faculty),group.id)}</div>
 <div class="tabs">${abbr.map((s,i)=>`<button data-action="day:${i}" aria-pressed="${active===i}"><span>${text(s)}</span><b>${text(days[i])}</b></button>`).join('')}</div>
 ${last?`<div class="success" role="status">${ic('circle-check')}${text('Сақталды. Keste Go қолданбасында көру|Сохранено. Открыть в Keste Go|Saved. View in Keste Go')}${links(last)}</div>`:''}
 <div class="rows">${picks.map(l=>`<button class="lesson" data-action="edit:${l.id}"><time>${l.slots}</time><div><strong>${esc(l.subjects)}</strong><small>${esc(l.teachers)}</small></div><span>${ic('map-pin')}${l.rooms}</span><i>${ic('pencil')}</i></button>`).join('')||`<p>${text('Сабақ жоқ|Занятий нет|No classes')}</p>`}</div>
 </section>`
 icons()
}
function edit(l){
 edited=l
 modal.innerHTML=`<div class="line"><h2 id="dialog-title">${text('Сабақты өзгерту|Изменить пару|Edit class')}</h2>${button('close',ic('x'))}</div>
 <h3>${esc(l.subjects)}</h3><p>${esc(l.groups)} · ${esc(l.teachers)}</p>
 ${label('day','Күн|День недели|Weekday',days,l.day)}
 ${label('slot','Уақыт|Время|Time',slots,l.slotId)}
 ${label('room','Кабинет|Кабинет|Room',rooms,l.roomId)}
 <p role="alert"></p>
 ${button('save',ic('check')+text('Сақтау|Сохранить|Save'),'primary')}
 ${links(l)}`
 icons();modal.showModal();validate()
}
function validate(){
 const day=$('[name=day]').value,slotId=$('[name=slot]').value,roomId=$('[name=room]').value
 const peers=college.publicData.filter(l=>l.id!==edited.id&&l.day===day&&l.slotId===slotId)
 const issue=peers.some(l=>l.groupId===edited.groupId)?'Топ бос емес|У группы уже есть пара|Group already has a class':
 peers.some(l=>l.teacherId===edited.teacherId)?'Оқытушы бос емес|Преподаватель занят|Teacher is busy':
 peers.some(l=>l.roomId===roomId)?'Кабинет бос емес|Кабинет занят|Room is occupied':''
 $('[role=alert]').textContent=text(issue)
 $('[data-action=save]').disabled=!!issue
 return !issue&&{day,slotId,roomId}
}
function persist(update){
 try{
  if(update){
   const edits=JSON.parse(localStorage.getItem(changesKey)||'{}')
   const original=baseline.find(l=>l.id===edited.id)
   if(Object.keys(update).every(k=>original[k]===update[k]))delete edits[edited.id]
   else edits[edited.id]=update
   localStorage.setItem(changesKey,JSON.stringify(edits))
  }else localStorage.removeItem(changesKey)
 }catch{alert(text('Жад қолжетімсіз|Браузер запретил сохранение|Storage unavailable'));return}
 refreshRows()
 if(update)active=Number(update.day)
 last=update?college.publicData.find(l=>l.id===edited.id):null
 modal.close();render()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!b)return
 const [k,id]=b.dataset.action.split(':')
 if(k==='edit')edit(college.publicData.find(l=>l.id===id))
 if(k==='close')modal.close()
 if(k==='day'){active=+id;last=null;render()}
 if(k==='save'){refreshRows();const update=validate();if(update)persist(update)}
 if(k==='reset'&&confirm(text('Барлық өзгерістерді жою керек пе?|Сбросить все правки деморасписания в этом браузере?|Reset all schedule edits in this browser?')))persist()
})
document.addEventListener('change',e=>{
 if(modal.open){validate();return}
 const {name,value}=e.target
 if(name==='lang'){lang=+value;try{localStorage.setItem('keste.pages.lang',value)}catch{}}
 if(name==='faculty')group=groups.find(g=>g.faculty===faculties[value])
 if(name==='group')group=groups.find(g=>g.id===value)
 last=null;render()
})
window.addEventListener('storage',e=>{if(e.key===changesKey){modal.close();last=null;refreshRows();render()}})
render()
