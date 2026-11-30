import {renderEmail} from '../dist/email-templates.js';
function providerError(status,name){
 if(status===429)return 'Resend rate limit reached. Wait a moment and retry.';
 if(status===401||name==='invalid_api_key')return 'Resend rejected the API key. Check RESEND_API_KEY in Vercel Production.';
 if(status===403)return 'Resend denied this sender or recipient. Check the verified sender domain and API-key permissions in Resend.';
 if(name==='validation_error'||status===422||status===400)return 'Resend rejected the sender or email format. Check RESEND_FROM in Vercel Production.';
 return 'Resend could not accept the email. Check Resend and retry.';
}
export async function sendTestEmail({template,recipient,fetcher,env}){
 if(!env.RESEND_API_KEY||!env.RESEND_FROM){const error=Error('Email sending needs RESEND_API_KEY and RESEND_FROM in Vercel Production.');error.status=400;throw error;}
 const {sampleEmailData}=await import('../dist/email-templates.js');
 const rendered=renderEmail({...template,subject:'[TEST] '+template.subject,body:'TEST EMAIL — sample details only.\n\n'+template.body},sampleEmailData,{siteUrl:env.EMAIL_SITE_URL||'https://auratango.vercel.app'});
 const from=env.RESEND_FROM.includes('<')?env.RESEND_FROM:'AuraTango <'+env.RESEND_FROM+'>';
 const response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from,to:[recipient],...rendered}),signal:AbortSignal.timeout(12000)});
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result.id){const error=Error(providerError(response.status,result.name));error.status=400;throw error;}
 return {accepted:true,message:'Test email accepted by Resend for '+recipient+'. Check your inbox and spam folder. This is not yet confirmation of inbox delivery.'};
}
export async function dispatchConfirmationEmails({rpc,fetcher,env,entities=[],id,limit=2}){
 if(!env.RESEND_API_KEY||!env.RESEND_FROM)return {sent:0,pending:true,message:'Email sending needs RESEND_API_KEY and RESEND_FROM in the server environment.'};
 let sent=0,failed=0;
 for(let i=0;i<limit;i++){
  const job=await rpc('claim',{entities,...(id?{id}:{})});if(!job?.id)break;
  const claim={id:job.id,claim:job.claim_token};
  try{
   // The first attempt freezes the exact message so a retry uses the same provider payload.
   const from=env.RESEND_FROM.includes('<')?env.RESEND_FROM:'AuraTango <'+env.RESEND_FROM+'>';
   const message=job.message||await rpc('prepare',{...claim,message:{from,to:[job.recipient],...renderEmail(job.template,job.context,{siteUrl:env.EMAIL_SITE_URL||'https://auratango.vercel.app'})}});
   const response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'aura-confirmation/'+job.id},body:JSON.stringify(message),signal:AbortSignal.timeout(12000)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||!result.id)throw Error(providerError(response.status,result.name));
   await rpc('finish',{...claim,provider_id:result.id});sent++;
  }catch(error){failed++;try{await rpc('finish',{...claim,error:String(error.message||'Email sending failed').slice(0,500)});}catch{}break;}
  if(id)break;
 }
 return {sent,failed,pending:failed>0};
}
