import {renderCampaign,validateCampaign} from '../dist/campaign-email.js';
const ready=env=>{if(!env.RESEND_API_KEY||!env.RESEND_FROM)throw Error('Email sending is not configured.');};
const unsubscribeChecks=new Map();
export async function verifyCampaignUnsubscribe({env,fetcher=fetch}){const origin=new URL(env.EMAIL_SITE_URL||'https://auratango.vercel.app');if(origin.protocol!=='https:')throw Error('HTTPS required');if((unsubscribeChecks.get(origin.origin)||0)>Date.now())return;const r=await fetcher(origin.origin+'/api/unsubscribe?token=00000000-0000-0000-0000-000000000000',{method:'GET',redirect:'error',signal:AbortSignal.timeout(10000)});if(!r.ok||r.headers.get('X-Aura-Unsubscribe')!=='1')throw Error('Unsubscribe page is not live');unsubscribeChecks.set(origin.origin,Date.now()+60000);}
const from=env=>env.RESEND_FROM.includes('<')?env.RESEND_FROM:'AuraTango <'+env.RESEND_FROM+'>';
const providerError=status=>status===429?'Email rate limit reached. Wait before resuming.':status===401||status===403?'Email provider rejected the sender configuration.':'Email could not be accepted; retry within the safe retry window.';
async function send(message,fetcher,env,id){const r=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json',...(id?{'Idempotency-Key':'aura-campaign/'+id}:{})},body:JSON.stringify(message),signal:AbortSignal.timeout(12000)});const result=await r.json().catch(()=>({}));if(!r.ok||!result.id)throw Error(providerError(r.status));return result.id;}
export async function campaignTest({rpc,recipient,env,fetcher=fetch,id}){ready(env);const c=await rpc('campaign_get',{id});validateCampaign(c);const rendered=renderCampaign(c,{name:'Alex',discount:c.discount},env.EMAIL_SITE_URL||'https://auratango.vercel.app');await send({from:from(env),to:[recipient],subject:'[TEST] '+rendered.subject,html:rendered.html,text:'TEST EMAIL — sample details only.\n\n'+rendered.text},fetcher,env);return {accepted:true,message:'Test accepted for '+recipient+'. Check your inbox and spam folder.'};}
export async function dispatchCampaign({rpc,id,env,fetcher=fetch,pause=ms=>new Promise(r=>setTimeout(r,ms))}){
 ready(env);let accepted=0,failed=0,skipped=0;
 for(let i=0;i<2;i++){
  if(i)await pause(650);const job=await rpc('campaign_claim',{id});if(!job?.id)break;const claim={job_id:job.id,claim:job.claim};
  try{const rendered=renderCampaign(job.campaign,{name:job.name,discount:job.discount,token:job.unsubscribe_token},env.EMAIL_SITE_URL||'https://auratango.vercel.app');const message=await rpc('campaign_prepare',{...claim,message:{from:from(env),to:[job.email],subject:rendered.subject,html:rendered.html,text:rendered.text,headers:{'List-Unsubscribe':'<'+rendered.unsubscribe+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}}});if(!message){skipped++;continue;}const provider_id=await send(message,fetcher,env,job.id);await rpc('campaign_finish',{...claim,provider_id});accepted++;}
  catch(error){failed++;try{await rpc('campaign_finish',{...claim,error:String(error.message||'Sending failed').slice(0,500)});}catch{}break;}
 }
 return {accepted,failed,skipped};
}
