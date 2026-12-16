// Availability contains counts only. Checkout rechecks and reserves atomically.
(()=>{
 const cache=new Map(),pending=new Set();let scheduled=false;
 const label=()=>L('Full','Brak miejsc','Мест нет','Місць немає');
 const key=(o,s,m)=>[o,s,m].join('/');
 async function load(offer,studio,month){const k=key(offer,studio,month);if(pending.has(k)||cache.get(k)?.expires>Date.now())return;pending.add(k);try{const r=await fetch('/api/availability?'+new URLSearchParams({offer,studio,month}),{cache:'no-store'});if(!r.ok)throw Error();const rows=await r.json();if(!Array.isArray(rows))throw Error();cache.set(k,{rows,expires:Date.now()+15000});}catch{cache.set(k,{error:true,expires:Date.now()+10000});}finally{pending.delete(k);schedule();}}
 function update(){
  for(const form of document.querySelectorAll('.package-popup,.trial-registration')){
   const isPackage=form.matches('.package-popup'),trial=isPackage?null:U.trial;
   const offer=isPackage?form.elements.offer.value:trial?.offer,studio=isPackage?form.elements.preferredLocation?.value:trial?.details.preferredLocation;
   const month=isPackage?form.dataset.calendarMonth:trial?.calendarMonth||trial?.details.preferredDate?.slice(0,7)||warsawDateTime().slice(0,7);
   if(!['partnered','ladies'].includes(offer)||!['solec','goclaw'].includes(studio)||!month)continue;
   const people=(isPackage?form.elements.party.value:trial.party)==='couple'?2:1,k=key(offer,studio,month),state=cache.get(k);load(offer,studio,month);
   const ready=state&&!state.error,rows=state?.rows||[],has=(d,t)=>rows.some(r=>r.date===d&&r.time.slice(0,5)===t&&r.remaining>=people);
   const calendar=form.querySelector(isPackage?'[data-package-calendar]':'[data-trial-calendar]');if(!calendar)continue;
   let status=form.querySelector('[data-availability-status]');if(!status){status=document.createElement('p');status.dataset.availabilityStatus='';status.className='small availability-status';status.setAttribute('role','status');calendar.before(status);}
   const message=state?.error?L('Unable to check places. Reopen this step to retry.','Nie można sprawdzić miejsc. Otwórz ten krok ponownie.','Не удалось проверить места. Откройте шаг повторно.','Не вдалося перевірити місця. Відкрийте крок повторно.'):!ready?L('Checking available places…','Sprawdzanie wolnych miejsc…','Проверяем свободные места…','Перевіряємо вільні місця…'):L('Choose a date with available places','Wybierz datę z wolnymi miejscami','Выберите дату со свободными местами','Оберіть дату з вільними місцями');
   if(status.textContent!==message)status.textContent=message;
   const selectedSlot=isPackage?SLOTS.find(s=>s.id===form.elements['trial-slot'].value):null,today=warsawDateTime().slice(0,10);
   for(const button of calendar.querySelectorAll(isPackage?'.package-calendar-grid button':'.trial-calendar-day')){
    const date=button.getAttribute('onclick')?.match(/\d{4}-\d{2}-\d{2}/)?.[0];if(!date)continue;
    const day=new Date(date+'T12:00:00Z').getUTCDay(),slots=SLOTS.filter(s=>s.offer===offer&&s.day===day&&(!selectedSlot||s.id===selectedSlot.id));
    const available=ready&&date>=today&&slots.some(s=>has(date,s.start)&&(date!==today||s.start>warsawDateTime().slice(11,16)));
    const full=Boolean(ready&&date>=today&&slots.length&&!slots.some(s=>has(date,s.start)));
    button.disabled=!available;button.title=available?'':full?label():!ready?message:L('Unavailable','Niedostępne','Недоступно','Недоступно');button.classList.toggle('booking-date-full',full);
   }
   const date=isPackage?form.elements.plannedDate.value:trial.details.preferredDate;
   if(date){
    for(const input of isPackage?form.querySelectorAll('[name="trial-slot"]'):[]){const slot=SLOTS.find(s=>s.id===input.value);const full=ready&&slot&&!has(date,slot.start);input.disabled=!ready||full;input.closest('label')?.classList.toggle('booking-slot-full',Boolean(full));input.title=full?label():'';}
    for(const button of isPackage?[]:form.querySelectorAll('.trial-time-button')){const id=button.getAttribute('onclick')?.match(/selectTrialCalendarTime\("([^"]+)"/)?.[1];const slot=SLOTS.find(s=>s.id===id);if(slot){button.disabled=!ready||!has(date,slot.start);button.title=button.disabled?label():'';button.classList.toggle('booking-slot-full',button.disabled);}}
   }else if(isPackage){for(const input of form.querySelectorAll('[name="trial-slot"]')){input.disabled=false;input.closest('label')?.classList.remove('booking-slot-full');}}
   const selectedTime=isPackage?form.elements.plannedTime.value:SLOTS.find(s=>s.id===trial.details['trial-slot'])?.start;
   const unavailable=!!date&&(!ready||!selectedTime||!has(date,selectedTime));
   const action=isPackage?form.closest('.modal')?.querySelector('[data-package-next]'):form.querySelector('button[type="submit"]');
   if(action&&(isPackage?form.dataset.step==='1':true))action.disabled=!ready||unavailable;
  }
 }
 function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;update();});}
 for(const id of ['app','modal-root']){const root=document.getElementById(id);if(root)new MutationObserver(schedule).observe(root,{childList:true,subtree:true});}
 document.addEventListener('change',schedule);window.addEventListener('focus',()=>{cache.clear();schedule();});schedule();
})();
