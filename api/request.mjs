import {dispatchConfirmationEmails} from '../auratango-web/server/confirmation-emails.mjs';
import {verifyTurnstile,turnstileEnabled} from '../auratango-web/server/turnstile.mjs';
import {captchaAction} from '../auratango-web/dist/captcha-policy.js';

// The browser never chooses a mail recipient or supplies email HTML. Both come
// from the validated, persisted request and the administrator's saved template.
export function createHandler({fetcher=fetch,env=process.env}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const send=(status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body));};
  if(req.method!=='POST')return send(405,{message:'Method not allowed'});
  try{
   if(!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host||req.headers['sec-fetch-site']==='cross-site')return send(403,{message:'Same-origin request required'});
   let input=req.body;
   if(!input){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16000)return send(413,{message:'Request too large'});}input=JSON.parse(raw||'{}');}
   if(typeof input==='string')input=JSON.parse(input);
   if(JSON.stringify(input).length>16000)return send(413,{message:'Request too large'});
   if(input.kind==='checkout')return send(409,{message:'Booking checkout has changed. Refresh the page to continue with secure Stripe checkout.'});
   if(!['trial','contact','checkout'].includes(input.kind))return send(400,{message:'Invalid request type'});
   await verifyTurnstile({req,token:input.captchaToken,action:captchaAction('/api/request',input),env,fetcher});
   if(turnstileEnabled(env)&&!env.SUPABASE_SECRET_KEY)return send(503,{message:'Secure request storage is not configured.'});
   if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return send(503,{message:'Requests are temporarily unavailable.'});
   const rpc=async(name,data)=>{
    const response=await fetcher(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:env.SUPABASE_SECRET_KEY||env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
    const body=await response.json().catch(()=>({}));
    if(!response.ok){const error=Error(body.message||'Your request could not be saved.');error.status=response.status;throw error;}return body;
   };
   if(input.kind==='trial')input.data={...(input.data||{}),payment_mode:env.STRIPE_MODE==='live'?'stripe_live':'stripe_sandbox'};
   const {result,job}=await rpc('website_submit_request',{p_kind:input.kind,p_data:input.data||{}});
   let notifications={sent:0};
   if(job){
    let claimed=false;
    const mailRpc=async(action,data)=>{
     if(action==='claim'){if(claimed)return null;claimed=true;return job;}
     // Snapshot context/template are immutable. Public callers cannot save email HTML.
     if(action==='prepare')return data.message;
     return rpc('website_finish_request_email',{p_id:job.id,p_claim:job.claim_token,p_provider_id:data.provider_id||null,p_error:data.error||null});
    };
    try{
     notifications=await dispatchConfirmationEmails({rpc:mailRpc,fetcher,env,limit:1});
     if(notifications.pending&&!claimed)await mailRpc('finish',{error:'Email sending is not configured on the server.'});
    }catch{notifications={pending:true};}
   }
   // A delivery failure must never turn a saved request into a failed submission.
   return send(200,{...result,notifications});
  }catch(error){return send([400,403,503].includes(error.status)?error.status:503,{message:[400,403,503].includes(error.status)?error.message:'Your request could not be saved. Please try again.'});}
 };
}
export default createHandler();
