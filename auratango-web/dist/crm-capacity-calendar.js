import {calendarMonthDays} from './crm-schedule.js';

export function mountCapacityCalendar(form,overrides=[]){
 if(!form)return;
 const date=form.elements.namedItem('date'),capacity=form.elements.namedItem('capacity'),studio=form.elements.namedItem('studio'),offer=form.elements.namedItem('offer'),panel=document.createElement('section');
 panel.className='schedule-calendar capacity-calendar';panel.setAttribute('aria-label','Attendance limit calendar');
 form.classList.add('capacity-calendar-form');form.prepend(panel);
 let month=date.value.slice(0,7),wasPrivate=false,groupCapacity=capacity.value;
 const help=document.createElement('p');help.className='count';form.querySelector('.two').append(help);
 function syncKind(){
  const privateClass=offer.value.startsWith('private_');
  if(privateClass&&!wasPrivate){groupCapacity=capacity.value;capacity.value='1';}
  if(!privateClass&&wasPrivate)capacity.value=groupCapacity;
  capacity.max=privateClass?'1':'200';studio.closest('label').hidden=privateClass;
  capacity.closest('label').firstChild.textContent=privateClass?'Bookings (0 closes, 1 opens)':'Maximum people (0 closes bookings)';
  help.textContent=privateClass?'One private booking per teacher across both studios. Existing bookings remain protected.':'Couples use two places in the partner group.';
  wasPrivate=privateClass;
 }
 const context=()=>({studio:form.elements.namedItem('studio').value,offer:form.elements.namedItem('offer').value,time:form.elements.namedItem('time').value.slice(0,5)});
 function draw(){
  const c=context(),matches=overrides.filter(o=>(o.studio===c.studio||o.studio==='all')&&o.offer===c.offer&&o.class_time.slice(0,5)===c.time);
  const title=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00Z'));
  panel.innerHTML=`<div class="schedule-calendar-header"><button type="button" data-month="-1" aria-label="Previous limit month">‹</button><h3>${title}</h3><button type="button" data-month="1" aria-label="Next limit month">›</button></div><div class="schedule-calendar-weekdays" aria-hidden="true">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>'<span>'+d+'</span>').join('')}</div><div class="schedule-calendar-days">${calendarMonthDays(month).map(d=>!d?'<span></span>':`<button type="button" data-date="${d.date}" aria-label="${d.date}${matches.some(o=>o.class_date===d.date)?' · date limit set':''}" aria-pressed="${date.value===d.date}" class="${date.value===d.date?'selected':''}"><span>${d.number}</span>${matches.some(o=>o.class_date===d.date)?'<small aria-hidden="true">•</small>':''}</button>`).join('')}</div><p class="count">Dots mark date limits for the selected studio, class and time. Choose a day, then save the limit.</p>`;
 }
 panel.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.month){const next=new Date(month+'-01T12:00Z');next.setUTCMonth(next.getUTCMonth()+Number(button.dataset.month));month=next.toISOString().slice(0,7);draw();panel.querySelector('[data-month="'+button.dataset.month+'"]').focus();}
  if(button.dataset.date){date.value=button.dataset.date;date.dispatchEvent(new Event('change',{bubbles:true}));panel.querySelector('[data-date="'+date.value+'"]').focus();}
 });
 form.addEventListener('change',event=>{if(event.target===date&&/^\d{4}-\d{2}-\d{2}$/.test(date.value))month=date.value.slice(0,7);syncKind();draw();});
 syncKind();draw();
}
