// Public, insert-only inquiry endpoint. Staff booking and payment are separate.
window.persistTrialLead=async function(trial){
 const config=window.AURA_CONFIG;
 if(!config?.supabaseUrl||!config.supabaseKey)throw Error('Trial inquiries are temporarily unavailable. Please contact the studio.');
 const d=trial.details;
 trial.crmSubmissionId||=crypto.randomUUID();
 let phone=String(d.phone||'').replace(/\D/g,'');
 if(phone&&!String(d.phone).startsWith('+'))phone=(typeof phoneCallingCodes!=='undefined'?phoneCallingCodes[d.phoneCountry||'PL']:'48')+phone;
 const data={submission_id:trial.crmSubmissionId,name:d.fullName,email:d.email,phone,contact_method:d.contactMethod||'Email',
 preference:[trial.offer==='private'?'Private class':trial.offer==='ladies'?'Ladies’ Solo':'Partner group',trial.party==='couple'?'Couple':'One person',d.preferredLocation||'',d.preferredDate||'',d['trial-slot']||''].filter(Boolean).join(' · '),
 language:document.documentElement.lang||'en',discovery_source:d.source||'',consent:d.agreeTerms==='on'&&d.agreePrivacy==='on',website:d.website||''};
 const response=await fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/crm_trial_inquiry',{method:'POST',headers:{apikey:config.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify({p_data:data})});
 if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(body.message||'Your inquiry could not be saved. Please try again.');}
 trial.crmSaved=true;return response.json();
};

window.persistContactRequest=async function(form,reason,details={}){
 const config=window.AURA_CONFIG;if(!config?.supabaseUrl||!config.supabaseKey)throw Error('Requests are temporarily unavailable. Please try again later.');
 form.dataset.submissionId||=crypto.randomUUID();const data={...Object.fromEntries(new FormData(form)),...details,reason,submission_id:form.dataset.submissionId};
 const response=await fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/crm_contact_inquiry',{method:'POST',headers:{apikey:config.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify({p_data:data})});
 if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(body.message||'Your request could not be sent. Please try again.');}
 const result=await response.json();if(!result?.saved)throw Error('Your request could not be confirmed. Please try again.');
 if(typeof V!=='undefined'&&typeof saveV==='function'){V.contactRequests??=[];if(!V.contactRequests.some(item=>item.id===data.submission_id)){V.contactRequests.push({id:data.submission_id,reason:data.reason,name:data.name,email:data.email,phone:data.phone||'',eventDate:data.eventDate||'',venue:data.venue||'',message:data.message,created:new Date().toISOString()});saveV();}}return result;
};
// Checkout previews are saved to the staff CRM before the browser shows success.
window.persistWebsiteCheckout=async function(order,request={}){
 const config=window.AURA_CONFIG;if(!config?.supabaseUrl||!config.supabaseKey)throw Error('School checkout services are unavailable. Please retry.');
 const kind=order.trialPurchase?'trial':request.directPrivate?'private':'package';
 request.crmCheckoutId||=order.crmSubmissionId||crypto.randomUUID();order.crmSubmissionId=request.crmCheckoutId;
 const slot=typeof SLOTS!=='undefined'?SLOTS.find(s=>s.id===(request.slot||order.preferredSlot)):null;
 const data={submission_id:order.crmSubmissionId,reference:order.id,name:order.fullName||request.fullName||request.name||'',email:order.email||request.email||'',phone:order.phone||request.phone||'',offer:order.target,kind,party:order.people===2?'couple':'solo',months:kind==='package'?GROUP_PACKAGES[request.registrationType||order.packageId].months:0,date:request.plannedDate||request.preferredDate||order.preferredDate||order.date||(typeof warsawDateTime==='function'?warsawDateTime().slice(0,10):new Date().toISOString().slice(0,10)),time:request.preferredTime||request.quote?.time||order.time||slot?.start||'',studio:request.preferredLocation||order.preferredLocation||'',teacher:request.teacher||'',discountCode:order.quote?.discountCode||'',discovery_source:request.source||order.source||'',language:document.documentElement.lang||'en'};
 if(typeof saveV==='function')saveV();
 const response=await fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/website_checkout_inquiry',{method:'POST',headers:{apikey:config.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify({p_data:data})});const result=await response.json();
 if(!response.ok||!result?.saved)throw Error(result.message||'The school could not confirm receipt. Please retry.');
 order.total=Number(result.total);if(order.quote)order.quote.price=order.total;order.crmStatus=result.status;order.crmCheckoutId=result.id;order.paymentMode='preview';return result;
};
window.loadPublishedSchoolSchedule=async function(){const config=window.AURA_CONFIG;if(!config?.supabaseUrl||!config.supabaseKey)return [];const response=await fetch(config.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/public_school_schedule',{method:'POST',headers:{apikey:config.supabaseKey,'Content-Type':'application/json'},body:'{}'});if(!response.ok)throw Error('Unable to load published classes');const rows=await response.json();return Array.isArray(rows)?rows:[];};
