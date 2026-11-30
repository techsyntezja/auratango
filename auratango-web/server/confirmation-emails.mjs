import {renderEmail} from '../dist/email-templates.js';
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
   if(!response.ok||!result.id)throw Error(response.status===429?'Email provider rate limit. Retry later.':'Email provider did not accept this message. Check Resend and retry.');
   await rpc('finish',{...claim,provider_id:result.id});sent++;
  }catch(error){failed++;try{await rpc('finish',{...claim,error:String(error.message||'Email sending failed').slice(0,500)});}catch{}break;}
  if(id)break;
 }
 return {sent,failed,pending:failed>0};
}
