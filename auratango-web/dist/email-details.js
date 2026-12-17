const labels={
 en:['Your details','Name','Email','Phone','Class / request','Package','Classes','Participants','Date','Time · Warsaw','Studio / address','Teacher','Package price','Discount','Total','Payment','Reference','Your preferences / message','What happens next','Pay your teacher in person at the venue. No online payment is required.','The studio will review your request and confirm the details. This is not yet a confirmed booking.','Your class is confirmed. Attend at the date, time and studio shown above.','Confirmed by the studio','To be confirmed'],
 pl:['Szczegóły','Imię i nazwisko','E-mail','Telefon','Zajęcia / zgłoszenie','Pakiet','Liczba zajęć','Uczestnicy','Data','Godzina · Warszawa','Studio / adres','Prowadzący','Cena pakietu','Rabat','Razem','Płatność','Numer zgłoszenia','Twoje preferencje / wiadomość','Co dalej','Zapłać nauczycielowi osobiście na miejscu. Płatność online nie jest wymagana.','Studio rozpatrzy zgłoszenie i potwierdzi szczegóły. To nie jest jeszcze potwierdzona rezerwacja.','Zajęcia są potwierdzone. Przyjdź w podanym terminie i do wskazanego studia.','Potwierdzone przez studio','Do potwierdzenia'],
 ru:['Ваши данные','Имя','Email','Телефон','Занятие / заявка','Абонемент','Занятия','Участники','Дата','Время · Варшава','Студия / адрес','Преподаватель','Стоимость','Скидка','Итого','Оплата','Номер','Ваши пожелания / сообщение','Что дальше','Оплатите преподавателю лично на месте. Онлайн-оплата не требуется.','Студия рассмотрит заявку и подтвердит детали. Это ещё не подтверждённая запись.','Занятие подтверждено. Приходите в указанное время и студию.','Подтверждено студией','Будет подтверждено'],
 uk:['Ваші дані','Ім’я','Email','Телефон','Заняття / заявка','Абонемент','Заняття','Учасники','Дата','Час · Варшава','Студія / адрес','Викладач','Вартість','Знижка','Разом','Оплата','Номер','Ваші побажання / повідомлення','Що далі','Сплатіть викладачеві особисто на місці. Онлайн-оплата не потрібна.','Студія розгляне заявку й підтвердить деталі. Це ще не підтверджений запис.','Заняття підтверджено. Приходьте у вказаний час і студію.','Підтверджено студією','Буде підтверджено']
};
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function emailDetails(kind,data,language='en'){
 if(!['request','booking','payment'].includes(kind))return {html:'',text:''};
 const l=labels[language]||labels.en,keys=['name','email','phone','class','package','sessions','participants','date','time','studio','teacher','base_price','discount','amount','payment','reference','preferences'];
 const d={...data};
 if(d.offer){const names={partnered:['Partnered tango','Tango w parze','Парное танго','Парне танго'],ladies:['Ladies’ Solo','Ladies’ Solo','Женское соло','Жіноче соло'],private:['Private class','Lekcja indywidualna','Индивидуальное занятие','Індивідуальне заняття']};const i=['en','pl','ru','uk'].indexOf(language);d.class=names[d.offer]?.[Math.max(0,i)]||d.class;}
 if(d.months&&!d.package)d.package=({1:'First Embrace',3:'Finding the Flow',6:'Your Tango Voice'})[d.months]||d.package;
 if(d.purchase_kind==='trial'){
  d.package=({en:'Trial class',pl:'Lekcja próbna',ru:'Пробное занятие',uk:'Пробне заняття'})[language]||'Trial class';
  d.sessions=1;
  if(d.purchased_at&&!d.valid_from&&!d.valid_through){
   const purchased=new Date(d.purchased_at);
   if(!Number.isNaN(purchased.valueOf())){
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(purchased).map(p=>[p.type,p.value]));
    d.valid_from=parts.year+'-'+parts.month+'-'+parts.day;
    const last=new Date(d.valid_from+'T12:00:00Z');last.setUTCDate(last.getUTCDate()+29);d.valid_through=last.toISOString().slice(0,10);
   }
  }
 }
 const hasClass=!d.is_contact&&!!(d.offer||d.class&&d.class!=='Contact request');
 if(hasClass){d.date||=l[23];d.time||=l[23];d.teacher||=l[23];d.studio||=l[23];}
 if(hasClass&&d.payment_mode==='stripe_sandbox')d.payment=d.payment_status==='paid'?({en:'Stripe test payment received · no real funds charged',pl:'Płatność testowa Stripe otrzymana · bez pobrania prawdziwych pieniędzy',ru:'Тестовая оплата Stripe получена · реальные деньги не списаны',uk:'Тестову оплату Stripe отримано · реальні гроші не списано'})[language]:({en:'Awaiting Stripe test payment',pl:'Oczekujemy na płatność testową Stripe',ru:'Ожидается тестовая оплата Stripe',uk:'Очікується тестова оплата Stripe'})[language];
 else if(hasClass&&d.payment_mode==='stripe_live')d.payment=d.payment_status==='paid'?({en:'Payment received through Stripe',pl:'Płatność otrzymana przez Stripe',ru:'Оплата через Stripe получена',uk:'Оплату через Stripe отримано'})[language]:({en:'Awaiting payment through Stripe',pl:'Oczekujemy na płatność przez Stripe',ru:'Ожидается оплата через Stripe',uk:'Очікується оплата через Stripe'})[language];
 else if(hasClass)d.payment=d.payment_status==='paid'||kind==='payment'?l[22]:l[19];
 const rows=keys.flatMap((key,i)=>d[key]!==undefined&&d[key]!==null&&String(d[key]).trim()!==''?[[l[i+1],String(d[key])]]:[]);
 const validity={en:['Valid from','Valid through'],pl:['Ważny od','Ważny do'],ru:['Действует с','Действует до'],uk:['Діє з','Діє до']}[language]||['Valid from','Valid through'];
 for(const [i,key]of ['valid_from','valid_through'].entries())if(d[key])rows.push([validity[i],String(d[key])]);
 if(!rows.length)return {html:'',text:''};
 const contactNext={en:'The AuraTango team will review your message and reply to discuss the details.',pl:'Zespół AuraTango zapozna się z wiadomością i odpowie, aby omówić szczegóły.',ru:'Команда AuraTango рассмотрит сообщение и ответит для обсуждения деталей.',uk:'Команда AuraTango розгляне повідомлення й відповість для обговорення деталей.'};
 const next=d.booking_confirmed?l[21]:kind==='payment'&&['stripe_sandbox','stripe_live'].includes(d.payment_mode)?l[20]:kind==='booking'?l[21]:kind==='request'?(d.is_contact?contactNext[language]||contactNext.en:l[20]):'';
 const html=`<h2 style="margin:24px 0 14px;font-size:20px;color:#351521">${escape(l[0])}</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">${rows.map(([label,value])=>`<tr><td valign="top" style="padding:11px 8px 11px 0;border-bottom:1px solid #e1cfc7;width:36%;font-size:14px;line-height:1.5;color:#71515f">${escape(label)}</td><td valign="top" style="padding:11px 0;border-bottom:1px solid #e1cfc7;font-size:15px;line-height:1.5;color:#351521;word-break:break-word">${escape(value).replaceAll('\n','<br>')}</td></tr>`).join('')}</table>${next?`<p style="margin:20px 0 24px;padding:16px;background:#f2e1db;border-radius:10px;font-size:15px;line-height:1.6;color:#351521"><strong>${escape(l[18])}</strong><br>${escape(next)}</p>`:''}`;
 return {html,text:l[0]+'\n'+rows.map(([key,value])=>key+': '+value).join('\n')+(next?'\n\n'+l[18]+'\n'+next:'')};
}
