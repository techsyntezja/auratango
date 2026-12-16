
const formModalHistory=[];
const visitorRouteHistory=[];let returningVisitorRoute=false;
window.addEventListener('hashchange',event=>{
 if(returningVisitorRoute){returningVisitorRoute=false;return;}
 const previous=new URL(event.oldURL).hash.slice(1)||'/';
 if(previous!==route()){visitorRouteHistory.push(previous);if(visitorRouteHistory.length>20)visitorRouteHistory.shift();}
});
function previousVisitorRoute(){const previous=visitorRouteHistory.pop();if(previous&&previous!==route()){returningVisitorRoute=true;navigate(previous);}else navigate('/');}
function snapshotFormModal(){
 const modalElement=document.querySelector('#modal-root .modal');if(!modalElement)return;
 const clone=modalElement.cloneNode(true);
 modalElement.querySelectorAll('input,select,textarea').forEach((field,index)=>{
  const copy=clone.querySelectorAll('input,select,textarea')[index];
  if(field.type==='password'){copy.removeAttribute('value');copy.value='';return;}
  if(field.tagName==='SELECT')Array.from(copy.options).forEach((option,i)=>option.selected=field.options[i].selected);
  else if(field.tagName==='TEXTAREA')copy.textContent=field.value;
  else{copy.setAttribute('value',field.value);if(['radio','checkbox'].includes(field.type)){if(field.checked)copy.setAttribute('checked','');else copy.removeAttribute('checked');}}
 });
 formModalHistory.push({html:clone.outerHTML,scroll:modalElement.scrollTop});
 if(formModalHistory.length>12)formModalHistory.shift();
}
function previousFormModal(){
 const previous=formModalHistory.pop();if(!previous){closeModal();return;}
 document.getElementById('modal-root').innerHTML='<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">'+previous.html+'</div>';
 document.body.style.overflow='hidden';const restored=document.querySelector('#modal-root .modal');restored.scrollTop=previous.scroll;restored.focus({preventScroll:true});
}
function backToPackageDetails(id){
 const r=V.requests.find(item=>item.id===id);if(!r||U.pay?.busy)return;
 U.pay=null;openPackagePopup(r.target,r.registrationType,r.party);
 const form=document.querySelector('.package-popup');
 for(const [name,value] of Object.entries({fullName:r.fullName,email:r.email,phone:r.phone,preferredLocation:r.preferredLocation,'trial-slot':r.slot,plannedDate:r.plannedDate,plannedTime:r.plannedTime}))if(form.elements[name]&&value!=null)form.elements[name].value=value;
 updatePackagePopup(form);
}
function visitorFormBack(button){
 const form=button.form||button.closest('form'),inModal=!!button.closest('#modal-root');
 if(form?.classList.contains('trial-journey')&&U.trial){saveTrialDraft(form);trialJourneyStep(U.trial.stage==='registration'?'details':'activities');return;}
 if(form?.classList.contains('package-popup')){previousFormModal();return;}
 if(form?.getAttribute('onsubmit')?.includes('finderNext')&&U.finderStep>0){Object.assign(U.finder,Object.fromEntries(new FormData(form)));U.finderStep--;showFinderPopup();return;}
 if(!inModal&&/^\/(enrol|book)\//.test(route())&&U.wizard){keepRequestDraft();if(U.step>0){U.step--;render();}else navigate('/class/'+U.wizard.id);return;}
 if(inModal){previousFormModal();return;}
 previousVisitorRoute();
}
function bookingAgreementBoxes(){return `<fieldset class="booking-agreements"><legend>${L('Before you continue','Zanim przejdziesz dalej','Перед продолжением','Перед продовженням')}</legend><label><input type="checkbox" name="agreeTerms" required><span>${L('I agree to the','Akceptuję','Я принимаю','Я приймаю')} <a href="/terms.html" target="_blank" rel="noopener">${L('Terms and Conditions','regulamin','условия и положения','умови та положення')}</a>.</span></label><label><input type="checkbox" name="agreePrivacy" required><span>${L('I agree to the','Akceptuję','Я принимаю','Я приймаю')} <a href="/privacy.html" target="_blank" rel="noopener">${L('Privacy Policy','politykę prywatności','политику конфиденциальности','політику конфіденційності')}</a>.</span></label></fieldset>`;}
function addBookingAgreements(){document.querySelectorAll('#modal-root form,#main form').forEach(form=>{const submit=form.getAttribute('onsubmit')||'';if(!/reviewTrialPayment|saveTimetableTrial|requestNext\(event,1\)/.test(submit)||form.querySelector('.booking-agreements'))return;const button=form.querySelector('button[type="submit"]');if(!button)return;const template=document.createElement('template');template.innerHTML=bookingAgreementBoxes();const bottom=form.matches('.package-popup')?form.querySelector('.popup-checkout-bottom'):null;if(bottom)bottom.append(template.content);else{const anchor=button.closest('.button-row')||button;anchor.before(template.content);}});}
function moveBackControlsToTop(){
 const handled=new Set();
 document.querySelectorAll('#main [data-form-back],#main [data-checkout-back],#main .request-top-back,#modal-root [data-form-back],#modal-root .package-top-back').forEach(button=>{
  if(button.closest('[hidden]'))return;
  const container=button.closest('.modal')||button.closest('.card')||document.getElementById('main');
  if(!container||handled.has(container))return;
  const heading=container.querySelector('h1,h2');if(!heading)return;
  const form=button.form||button.closest('form');
  if(form){form.id||='booking-form-'+crypto.randomUUID();button.setAttribute('form',form.id);}
  let anchor=heading;while(anchor.parentElement&&anchor.parentElement!==container)anchor=anchor.parentElement;
  if(anchor===button||anchor.contains(button))return;
  handled.add(container);button.classList.add('booking-back-at-top');
  if(button.nextElementSibling!==anchor)container.insertBefore(button,anchor);
 });
}
function addVisitorBackLinks(){
 setupHostSteps();
 addBookingAgreements();
 document.querySelectorAll('#main button,#main a,#modal-root button,#modal-root a').forEach(button=>{if(/^(?:←\s*)?(?:Back|Wstecz|Назад)$/.test(button.textContent.trim()))button.dataset.formBack='';});
 document.querySelectorAll('#modal-root form,#main form').forEach(form=>{
  if(form.classList.contains('host-proposal-form')||form.closest('.course-card')||form.classList.contains('package-popup')||form.classList.contains('contact-choice-form')||form.classList.contains('contact-reason-form')||form.classList.contains('discount-form')||form.classList.contains('trial-class-picker')||form.querySelector('[data-form-back]')||(form.id&&document.querySelector('[data-form-back][form="'+form.id+'"]')))return;
  // Booking forms already provide a Back link immediately below their heading.
  if(form.closest('.request-form-shell')?.querySelector('.request-top-back')){form.querySelectorAll('.form-back-link').forEach(button=>button.remove());return;}
  // Forms nested in the same dialog share one top-level back control.
  if(form.closest('#modal-root')&&form!==document.querySelector('#modal-root form'))return;
  const button=document.createElement('button');button.type='button';button.className='text-link form-back-link';button.dataset.formBack='';button.textContent='← '+L('Back','Wstecz','Назад','Назад');button.setAttribute('onclick','visitorFormBack(this)');
  form.prepend(button);
 });
 const checkout=document.querySelector('#main #pay-now');
 if(checkout&&!document.querySelector('#main [data-checkout-back]')){
  const r=V.requests.find(item=>item.id===U.pay?.request);if(!r)return;
  const button=document.createElement('button');button.type='button';button.className='text-link form-back-link';button.dataset.checkoutBack='';button.textContent='← '+L('Back','Wstecz','Назад','Назад');
  button.setAttribute('onclick',r.directPackage?'backToPackageDetails('+JSON.stringify(r.id)+')':'navigate('+JSON.stringify('/invitation/'+r.id)+')');checkout.closest('.card').prepend(button);
 }
 moveBackControlsToTop();
}
new MutationObserver(addVisitorBackLinks).observe(document.getElementById('app'),{childList:true,subtree:true});
new MutationObserver(addVisitorBackLinks).observe(document.getElementById('modal-root'),{childList:true,subtree:true});


function cookieNoticeSaved(){try{const choice=JSON.parse(localStorage.getItem('aura-cookie-notice-v1')||'null');return choice?.essential===true&&Number.isFinite(choice.savedAt)&&choice.savedAt<=Date.now()&&Date.now()-choice.savedAt<180*86400000;}catch{return false;}}
function renderCookieNotice(){const root=document.getElementById('cookie-notice-root');if(!root)return;if(cookieNoticeSaved()||window.auraCookieNoticeDismissed){root.replaceChildren();return;}root.innerHTML='<section class="cookie-notice" role="region" aria-label="'+L('Cookie notice','Informacja o cookies','Уведомление о cookies','Повідомлення про cookies')+'"><div><h2>'+L('Cookies & privacy','Cookies i prywatność','Cookies и конфиденциальность','Cookies та приватність')+'</h2><p>'+L('We use essential cookies for secure sign-in and browser storage to remember your settings. No advertising or analytics cookies are currently used.','Używamy niezbędnych cookies do bezpiecznego logowania i pamięci przeglądarki do zapisywania ustawień. Obecnie nie używamy reklamowych ani analitycznych cookies.','Мы используем необходимые cookies для безопасного входа и память браузера для сохранения настроек. Рекламные и аналитические cookies сейчас не используются.','Ми використовуємо необхідні cookies для безпечного входу та пам’ять браузера для збереження налаштувань. Рекламні й аналітичні cookies зараз не використовуються.')+' <a href="/privacy.html" target="_blank" rel="noopener">'+L('Privacy policy','Polityka prywatności','Политика конфиденциальности','Політика приватності')+'</a></p></div><div class="cookie-actions"><button type="button" class="btn light" onclick="showCookiePreferences()">'+L('Cookie settings','Ustawienia cookies','Настройки cookies','Налаштування cookies')+'</button><button type="button" class="btn" onclick="saveCookieNotice()">'+L('Essential only','Tylko niezbędne','Только необходимые','Лише необхідні')+'</button></div></section>';}
function saveCookieNotice(){window.auraCookieNoticeDismissed=true;try{localStorage.setItem('aura-cookie-notice-v1',JSON.stringify({version:1,essential:true,analytics:false,marketing:false,savedAt:Date.now()}));}catch{}renderCookieNotice();}
function showCookiePreferences(){modal(L('Cookie preferences','Preferencje cookies','Настройки cookies','Налаштування cookies'),'<h3>'+L('Essential cookies & storage','Niezbędne cookies i pamięć','Необходимые cookies и хранение','Необхідні cookies та сховище')+'</h3><p>'+L('Required for secure sign-in, booking steps and saved interface settings. These remain active while you use those features.','Potrzebne do bezpiecznego logowania, etapów rezerwacji i zapisywania ustawień. Pozostają aktywne podczas korzystania z tych funkcji.','Нужны для безопасного входа, шагов бронирования и сохранения настроек. Действуют при использовании этих функций.','Потрібні для безпечного входу, кроків бронювання та збереження налаштувань. Діють під час використання цих функцій.')+'</p><p>'+L('No optional advertising or analytics cookies are installed. External videos load when you choose to play them; external providers have their own privacy policies.','Nie instalujemy opcjonalnych reklamowych ani analitycznych cookies. Zewnętrzne filmy ładują się po wybraniu odtwarzania; dostawcy mają własne polityki prywatności.','Необязательные рекламные и аналитические cookies не установлены. Внешние видео загружаются при выборе воспроизведения; у провайдеров свои политики конфиденциальности.','Необов’язкові рекламні та аналітичні cookies не встановлено. Зовнішні відео завантажуються після вибору відтворення; провайдери мають власні політики приватності.')+'</p><p><a class="text-link" href="/privacy.html" target="_blank" rel="noopener">'+L('Read the privacy policy','Przeczytaj politykę prywatności','Прочитать политику конфиденциальности','Прочитати політику приватності')+'</a></p><div class="modal-actions"><button type="button" class="btn" onclick="saveCookieNotice();closeModal()">'+L('Save preferences','Zapisz preferencje','Сохранить настройки','Зберегти налаштування')+'</button></div>');document.querySelector('#modal-root .modal')?.classList.add('cookie-preferences-modal');}
const policyWithoutCookieNotice=showPolicy;showPolicy=function(kind){if(kind==='privacy')showCookiePreferences();else policyWithoutCookieNotice(kind);};
renderCookieNotice();
addVisitorBackLinks();