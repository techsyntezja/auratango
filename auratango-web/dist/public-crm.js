// Save requests and send a receipt through the same-origin server. Staff confirmation stays separate.
async function submitPublicRequest(kind,data){
 const response=await window.auraProtectedFetch("/api/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind,data})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result?.saved)throw Error(result.message||"Your request could not be saved. Please try again.");
 return result;
}
window.persistTrialLead=async function(trial){
 const config=window.AURA_CONFIG;
 if(!config?.supabaseUrl||!config.supabaseKey)throw Error('Trial inquiries are temporarily unavailable. Please contact the studio.');
 const d=trial.details;
 const slot=typeof SLOTS!=='undefined'?SLOTS.find(s=>s.id===d['trial-slot']):null;
 trial.crmSubmissionId||=crypto.randomUUID();
 let phone=String(d.phone||'').replace(/\D/g,'');
 if(phone&&!String(d.phone).startsWith('+'))phone=(typeof phoneCallingCodes!=='undefined'?phoneCallingCodes[d.phoneCountry||'PL']:'48')+phone;
 const data={marketing_opt_in:d.marketingOptIn===true||d.marketingOptIn==='on',participant_genders:trial.party==='couple'?[d.gender||'unspecified',d.partnerGender||'unspecified']:[d.gender||'unspecified'],submission_id:trial.crmSubmissionId,name:d.fullName,email:d.email,phone,contact_method:d.contactMethod||'Email',
 preference:[trial.offer==='private'?'Private class':trial.offer==='ladies'?'Ladies’ Solo':'Partner group',trial.party==='couple'?'Couple':'One person',d.preferredLocation||'',d.preferredDate||'',d['trial-slot']||''].filter(Boolean).join(' · '),
 payment_mode:window.AURA_CONFIG?.stripeMode==='live'?'stripe_live':'stripe_sandbox',offer:trial.offer,party:trial.party,date:d.preferredDate||'',time:d.preferredTime||(slot?slot.start+'–'+slot.end:''),studio:d.preferredLocation||'',teacher:d.teacher||'',
 language:document.documentElement.lang||'en',discovery_source:d.source||'',consent:d.agreeTerms==='on'&&d.agreePrivacy==='on',website:d.website||''};
 const result=await submitPublicRequest('trial',data);
 trial.crmSaved=true;return result;
};

window.persistContactRequest=async function(form,reason,details={}){
 const config=window.AURA_CONFIG;if(!config?.supabaseUrl||!config.supabaseKey)throw Error('Requests are temporarily unavailable. Please try again later.');
 form.dataset.submissionId||=crypto.randomUUID();const data={...Object.fromEntries(new FormData(form)),...details,reason,submission_id:form.dataset.submissionId};
 const result=await submitPublicRequest('contact',{...data,language:document.documentElement.lang||'en'});if(!result?.saved)throw Error('Your request could not be confirmed. Please try again.');
 // Personal enquiry details belong in the school record, never browser storage.
 if(typeof V!=='undefined'&&typeof saveV==='function'){delete V.contactRequests;saveV();}
 form.reset();delete form.dataset.submissionId;
 if(typeof formModalHistory!=='undefined')formModalHistory.length=0;
 // A reload discards this confirmation; personal fields are never retained here.
 window.lastContactReceipt=Object.freeze({reference:data.submission_id,saved:true});
 return result;
};
// Checkout previews are saved to the staff CRM before the browser shows success.
window.persistWebsiteCheckout=async function(order,request={}){
 const config=window.AURA_CONFIG;if(!config?.supabaseUrl||!config.supabaseKey)throw Error('School checkout services are unavailable. Please retry.');
 const kind=order.trialPurchase?'trial':order.target==='private'?'private':'package';
 request.crmCheckoutId||=order.crmSubmissionId||crypto.randomUUID();order.crmSubmissionId=request.crmCheckoutId;
 const slot=typeof SLOTS!=='undefined'?SLOTS.find(s=>s.id===(request.slot||order.preferredSlot)):null;
 const data={marketing_opt_in:order.marketingOptIn===true||request.marketingOptIn===true,participant_genders:order.people===2?[order.gender||request.gender||'unspecified',order.partnerGender||request.partnerGender||'unspecified']:[order.gender||request.gender||'unspecified'],submission_id:order.crmSubmissionId,reference:order.id,name:order.fullName||request.fullName||request.name||'',email:order.email||request.email||'',phone:order.phone||request.phone||'',offer:order.target,kind,party:order.people===2?'couple':'solo',months:kind==='package'?((request.packageSnapshot||GROUP_PACKAGES[request.registrationType||order.packageId])?.months||1):0,date:request.plannedDate||request.preferredDate||order.preferredDate||order.date||(typeof warsawDateTime==='function'?warsawDateTime().slice(0,10):new Date().toISOString().slice(0,10)),time:request.preferredTime||request.quote?.time||order.time||slot?.start||'',studio:request.preferredLocation||order.preferredLocation||'',teacher:request.teacher||'',discountCode:order.quote?.discountCode||'',discovery_source:request.source||order.source||'',language:document.documentElement.lang||'en'};
 if(kind==='package'){data.package_id=request.registrationType||order.packageId;data.package_revision=(request.packageSnapshot||GROUP_PACKAGES[data.package_id])?.revision;}
 data.schedule_selected=!!(request.plannedDate||request.preferredDate||order.preferredDate||order.date);
 if(typeof saveV==='function')saveV();
 const response=await window.auraProtectedFetch('/api/stripe-checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create',data})});
 const result=await response.json().catch(()=>({}));if(!response.ok||!result.saved||!result.url)throw Error(checkoutCustomerMessage(result));
 const destination=new URL(result.url);if(destination.protocol!=='https:'||destination.hostname!=='checkout.stripe.com')throw Error('Invalid payment destination');
 window.location.assign(result.url);return {...result,redirected:true};
};
window.loadPublishedSchoolSchedule=async function(){const config=window.AURA_CONFIG;if(!config?.supabaseUrl||!config.supabaseKey)return [];const response=await fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/public_school_schedule',{method:'POST',headers:{apikey:config.supabaseKey,'Content-Type':'application/json'},body:'{}'});if(!response.ok)throw Error('Unable to load published classes');const rows=await response.json();return Array.isArray(rows)?rows:[];};

function checkoutCustomerMessage(result){
 const messages={
 CLASS_FULL:['This class is full. Please go back and choose another date or time.','Ta grupa jest pełna. Wróć i wybierz inną datę lub godzinę.','В этой группе нет свободных мест. Вернитесь и выберите другую дату или время.','У цій групі немає вільних місць. Поверніться й оберіть іншу дату або час.'],
 PRIVATE_SLOT_FULL:['This private lesson time is already booked. Please go back and choose another time.','Ten termin lekcji indywidualnej jest już zajęty. Wróć i wybierz inną godzinę.','Это время частного урока уже занято. Вернитесь и выберите другое время.','Цей час приватного уроку вже зайнятий. Поверніться й оберіть інший час.'],
 INVALID_CLASS_DATE:['There is no class at this date and time. Please go back and choose an available session.','W tym terminie nie ma zajęć. Wróć i wybierz dostępny termin.','На эту дату и время занятия нет. Вернитесь и выберите доступное занятие.','На цю дату й час заняття немає. Поверніться й оберіть доступне заняття.'],
 MISSING_CLASS_TIME:['Please choose a class date and time before continuing.','Wybierz datę i godzinę zajęć, aby kontynuować.','Выберите дату и время занятия, чтобы продолжить.','Оберіть дату й час заняття, щоб продовжити.']
 };const text=messages[result.code];return text&&typeof L==='function'?L(...text):result.message||'Unable to open Stripe checkout. Please retry.';
}
