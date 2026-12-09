// Launch mode: real studio enquiries, payment collected by teachers at the venue.
function venuePaymentText(){return L(
 'Pay your teacher at the venue. No online payment is required. The studio will review your order and confirm the class details.',
 'Zapłać nauczycielowi na miejscu. Płatność online nie jest wymagana. Studio rozpatrzy zgłoszenie i potwierdzi szczegóły zajęć.',
 'Оплатите преподавателю на месте. Онлайн-оплата не требуется. Студия рассмотрит заявку и подтвердит детали занятия.',
 'Оплатіть викладачу на місці. Онлайн-оплата не потрібна. Студія розгляне заявку й підтвердить деталі заняття.');}
function venueSubmitLabel(){return L('Submit order · pay at venue','Wyślij zgłoszenie · zapłać na miejscu','Отправить заявку · оплата на месте','Надіслати заявку · оплата на місці');}
function venueAmountLabel(){return L('Amount due at the venue','Do zapłaty na miejscu','К оплате на месте','До сплати на місці');}

function venuePaymentSummary(amount){return `<section class="venue-payment-summary" aria-label="${L('Payment at the studio','Płatność w studiu','Оплата в студии','Оплата в студії')}"><h3>${L('Pay at the studio','Zapłać w studiu','Оплата в студии','Оплата в студії')}</h3><dl><div><dt>${L('Due now','Teraz do zapłaty','К оплате сейчас','До сплати зараз')}</dt><dd>${money(0)}</dd></div><div><dt>${L('At the studio','W studiu','В студии','У студії')}</dt><dd>${money(amount)}</dd></div></dl><p>${L('Pay your instructor in person when you attend.','Zapłać instruktorowi osobiście, gdy przyjdziesz na zajęcia.','Оплатите занятие лично преподавателю, когда придёте.','Оплатіть заняття особисто викладачу, коли прийдете.')}</p></section>`;}

// There is no payment gateway or payment countdown in this launch mode.
packagePaymentTimer=()=>'';
paymentTimeRemaining=()=>600;
updatePackagePaymentClock=()=>{};
function venueOrderReview(r){
 const isPrivate=!!r.directPrivate;
 const details=isPrivate?`<dl class="detail-list"><dt>${L('Teacher','Nauczyciel','Преподаватель','Викладач')}</dt><dd>${ESC(r.quote.teacher)}</dd><dt>${L('Preferred date and time','Preferowana data i godzina','Желаемые дата и время','Бажані дата й час')}</dt><dd>${dateLabel(r.quote.date)} · ${ESC(r.quote.time)}</dd><dt>${L('Studio','Studio','Студия','Студія')}</dt><dd>${studioAddressLink(r.preferredLocation)}</dd></dl>`:packageClientSummary(r);
 return `<div class="guided-shell compact-package-payment"><section class="card card-pad"><h1>${L('Review your order','Sprawdź zgłoszenie','Проверьте заявку','Перевірте заявку')}</h1><h2>${isPrivate?itemTitle(r.target):ESC(GROUP_PACKAGES[r.registrationType].name)}</h2>${details}<p class="notice">${venuePaymentText()}</p><div class="package-checkout-bottom">${packageDiscountControls(r)}${packagePriceBreakdown(r)}</div><p class="error" id="pay-error" role="alert"></p>${venuePaymentSummary(r.quote.price)}<button type="button" class="btn full" id="pay-now" onclick="${isPrivate?'completePayment':'completePackagePayment'}('${r.id}')">${venueSubmitLabel()} · ${money(r.quote.price)}</button></section></div>`;
}
packagePaymentPage=venueOrderReview;
privatePaymentPage=venueOrderReview;
const renderTrialBeforeVenue=renderTrialJourney;
renderTrialJourney=function(){
 renderTrialBeforeVenue();
 if(U.trial?.stage!=='payment')return;
 const root=document.querySelector('#modal-root .trial-booking-modal');if(!root)return;
 root.querySelector('.trial-payment-methods')?.remove();
 // Validity is agreed with the studio; do not imply an unpaid pass is activated.
 root.querySelector('.trial-review-validity')?.remove();
 const notice=root.querySelector('.trial-journey>.notice');if(notice)notice.textContent=venuePaymentText();
 const action=root.querySelector('#trial-pay');if(action){action.textContent=venueSubmitLabel()+' · '+groupTrialPrice(U.trial.offer,U.trial.party)+' zł';action.insertAdjacentHTML('beforebegin',venuePaymentSummary(groupTrialPrice(U.trial.offer,U.trial.party)));}
};
function venueOrderConfirmation(order){
 const request=V.requests.find(r=>r.id===order.request)||{};
 const studio=order.preferredLocation||request.preferredLocation;
 const date=order.preferredDate||request.plannedDate||request.preferredDate||order.date;
 return `<div class="guided-shell compact-package-payment"><section class="card card-pad"><div class="success-icon">${I('check')}</div><h1>${L('Your order has been received','Otrzymaliśmy Twoje zgłoszenie','Ваша заявка получена','Вашу заявку отримано')}</h1><p class="small muted">${L('Order reference','Numer zgłoszenia','Номер заявки','Номер заявки')}: ${ESC(order.id)}</p><h2>${itemTitle(order.target)}</h2><div class="venue-order-total"><span>${venueAmountLabel()}</span><strong>${money(order.total)}</strong></div><p class="notice">${venuePaymentText()}</p>${date?'<p>'+L('Preferred date','Preferowana data','Желаемая дата','Бажана дата')+': '+dateLabel(date)+'</p>':''}${studio?studioAddressLink(studio):''}<p>${L('Keep this reference. If you need to change your request, contact the studio.','Zachowaj numer zgłoszenia. Aby zmienić szczegóły, skontaktuj się ze studiem.','Сохраните номер заявки. Для изменения деталей свяжитесь со студией.','Збережіть номер заявки. Для зміни деталей зверніться до студії.')}</p><div class="button-row">${A('/member/purchases',memberAuth.user?L('My orders','Moje zgłoszenia','Мои заказы','Мої замовлення'):L('Sign in to view your orders','Zaloguj się, aby zobaczyć zgłoszenia','Войти и посмотреть заказы','Увійти й переглянути замовлення'),'arrow')}${A('/contact',L('Contact the studio','Kontakt ze studiem','Связаться со студией','Зв’язатися зі студією'),'','text-link')}</div></section></div>`;
}
const receiptBeforeVenue=receiptPage;
receiptPage=function(id){const order=V.orders.find(o=>o.id===id);return order&&(order.paymentMode==='at_venue'||order.crmCheckoutId)?venueOrderConfirmation(order):receiptBeforeVenue(id);};
showPostPaymentChoice=function(id){clearTimeout(packageSuccessTimer);closeModal();state.member=!!memberAuth.user;saveV();navigate('/receipt/'+id);};
schedulePostPaymentChoice=function(id){showPostPaymentChoice(id);};
