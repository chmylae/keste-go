'use strict'

// Codes travel between both sites. Keep all user-supplied labels plain text here.
const DispatchUI = (() => {
 const reasons={
  once_ok:'Тек таңдалған күндер өзгереді.|Изменение касается только выбранных дат.|Only the selected dates are affected.',
  once_review:'Бір реттік өзгерісті әкімші қарайды.|Разовое изменение требует решения администратора.|This one-time change needs admin review.',
  swap:'Екі сабақтың орны ауысты.|Обе пары поменялись местами.|Both classes switched periods.',
  swap_review:'Екі сабақты әкімші тексереді.|Администратор проверит обмен двух пар.|An administrator will review both classes.',
  booked:'Бронь бар. Басқа уақытты немесе кабинетті таңдаңыз.|Есть бронь. Выберите другое время или кабинет.|A reservation conflicts. Choose another time or room.',
  no_rooms:'Бос кабинет жоқ.|Нет других подходящих свободных кабинетов.|No other suitable rooms are available.',
  dated:'Күнге бекітілген алмастыруға кедергі бар.|Изменение затронет подтверждённую разовую замену.|This conflicts with a confirmed one-day cover.',
  date_ok:'Тек таңдалған күнге алмастыру табылды.|Замена найдена только на выбранную дату.|Cover found for the selected date only.',
  date_fail:'Барлық сабаққа алмастырушы табылмады. Кесте өзгермейді.|Не удалось закрыть все выбранные пары без окон и конфликтов. Расписание сохранено.|No eligible cover for all selected classes without new gaps or conflicts. Schedule unchanged.',
  no_classes:'Бұл күні сабақ жоқ.|На эту дату нет занятий для замены.|No classes to cover on this date.',
  exact:'Уақыт пен кабинет бос. Жаңа терезе жоқ.|Группа, преподаватель и аудитория свободны. Новых окон нет.|Group, teacher and room are free. No new gaps.',
  adjusted:'Сол күнге жаңа терезесіз басқа нұсқа табылды.|Подобран другой вариант на тот же день без новых окон.|Found another option on the same day without new gaps.',
  substitute:'Пәнді жүргізетін бос оқытушы табылды. Уақыт пен кабинет сақталды.|Найден свободный преподаватель этого предмета. Время и кабинет сохранены.|An available teacher of this subject was found. The time and room stay the same.',
  same:'Сабақ осы уақытта осы кабинетте өтеді.|Пара уже стоит в это время в этом кабинете.|The class already uses this time and room.',
  day:'Бұл күні сабақ өтпейді.|В этот день занятий нет по учебному плану.|This is not a teaching day.',
  capacity:'Топқа кабинетте орын жетпейді.|В аудитории не хватит мест для всей группы.|The room is too small for this group.',
  group_busy:'Топтың басқа сабағы бар.|У группы в это время другая пара.|The group already has a class then.',
  teacher_busy:'Оқытушының басқа сабағы бар.|В это время преподаватель ведёт другую пару.|The teacher already has a class then.',
  room_busy:'Кабинет бос емес.|В это время аудитория занята.|The room is occupied at that time.',
  limit:'Күндік сабақ шегінен асады.|Будет превышен дневной лимит пар.|This would exceed the daily class limit.',
  group_gap:'Топтың сабақтары арасында терезе пайда болады.|У группы появится окно между парами.|This would create a gap for the group.',
  teacher_gap:'Оқытушының сабақтары арасында терезе пайда болады.|В расписании преподавателя появится окно.|This would create a gap for the teacher.',
  no_substitute:'Осы пән бойынша терезесіз алмастыра алатын әрі келісім берген оқытушы табылмады.|Нет свободного преподавателя этого предмета, который согласился на замены и может провести пару без новых окон.|No available teacher of this subject has opted in and can cover the class without new gaps.',
  metadata:'Автоматты тексеруге ақпарат жеткіліксіз. Әкімші тексереді.|Не хватает данных для проверки. Решение примет администратор.|Some checks lack data. An administrator will review this request.',
  manual:'Өтінімді әкімші қарайды.|Заявку рассмотрит администратор.|An administrator will review this request.'
 }
 const weekdays=['Дс|Пн|Mon','Сс|Вт|Tue','Ср|Ср|Wed','Бс|Чт|Thu','Жм|Пт|Fri','Сб|Сб|Sat','Жс|Вс|Sun']
 function reason(code,lang=0){
  return reasons[code]?.split?.('|')[lang]||''
 }
 function place(change,catalog,lang=0,labels=null){
  if(!change)return '—'
  const field=k=>labels?.[k]||catalog?.[k]?.find(x=>x.id===change[k])?.name||'—'
  return `${weekdays[change.day]?.split('|')[lang]||'—'}, ${field('slots')} · ${field('rooms')}`
 }
 return {reason,place}
})()

