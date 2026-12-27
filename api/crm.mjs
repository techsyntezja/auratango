import {campaignTest,dispatchCampaign,verifyCampaignUnsubscribe} from '../auratango-web/server/campaign-delivery.mjs';
import {validateCampaign} from '../auratango-web/dist/campaign-email.js';
import {readFile} from 'node:fs/promises';
import {verifyTurnstile} from '../auratango-web/server/turnstile.mjs';
import {captchaAction} from '../auratango-web/dist/captcha-policy.js';
import {renderEmail,validateEmailTemplate,sampleEmailData} from '../auratango-web/dist/email-templates.js';
import {dispatchConfirmationEmails,sendTestEmail} from '../auratango-web/server/confirmation-emails.mjs';
// Staff HTML and its module dependencies must ship in the same deployment.
const COOKIE='aura_crm_session', REFRESH='aura_crm_refresh';
const actions=new Set(['load','archive_set','student_create','student_preview','student_import','booking_genders','lead_save','note','class_save','book','cancel','attendance','convert','membership','capacity_list','capacity_default_save','capacity_override_save','capacity_override_remove','teacher_list','teacher_save','package_list','package_save','package_toggle','discount_list','discount_save','discount_toggle','website_confirm','website_decline']);
function cookies(req){return Object.fromEntries(String(req.headers.cookie||'').split(';').filter(x=>x.includes('=')).map(x=>{const i=x.indexOf('=');return [x.slice(0,i).trim(),decodeURIComponent(x.slice(i+1))];}));}
function setSession(req,res,session){const secure=(req.headers['x-forwarded-proto']==='https'||!String(req.headers.host).startsWith('127.0.0.1'))?'; Secure':'';res.setHeader('Set-Cookie',[`${COOKIE}=${encodeURIComponent(session?.access_token||'')}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${session?Math.min(session.expires_in||3600,3600):0}${secure}`,`${REFRESH}=${encodeURIComponent(session?.refresh_token||'')}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${session?604800:0}${secure}`]);}
export function createHandler({fetcher=fetch,readPage=()=>readFile(new URL('../auratango-web/dist/dashboard.html',import.meta.url),'utf8'),env=process.env}={}){
 return async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('X-Content-Type-Options','nosniff');
  const formFallback=req.method==='POST'&&String(req.headers['content-type']||'').split(';')[0]==='application/x-www-form-urlencoded';
  const send=(status,body)=>{res.statusCode=status;if(formFallback){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Staff sign-in | AuraTango</title><h1>Sign-in could not be completed.</h1><p>Please return to Backstage and try again.</p><a href="/backstage">Back to staff sign-in</a></html>');}res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body));};
  try{
   const url=new URL(req.url,'http://'+req.headers.host),page=['/dashboard','/backstage'].includes(url.pathname)||url.searchParams.get('action')==='page'||req.query?.action==='page';
   if(!['GET','POST'].includes(req.method))return send(405,{message:'Method not allowed'});
   let payload={};
   if(req.method==='POST'){
    const origin=req.headers.origin,host=req.headers.host;
    if(!origin||new URL(origin).host!==host||req.headers['sec-fetch-site']==='cross-site')return send(403,{message:'Same-origin request required'});
    let body=req.body;
    if(!body){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>2000000)return send(413,{message:'Request too large'});}body=raw;}
    if(formFallback){const fields=typeof body==='string'?Object.fromEntries(new URLSearchParams(body)):body;if(fields.action!=='login')return send(400,{message:'Invalid form action'});payload={action:'login',payload:{email:fields.email,password:fields.password}};}
    else payload=typeof body==='string'?JSON.parse(body||'{}'):body;
    if(JSON.stringify(payload).length>2000000)return send(413,{message:'Request too large'});
   }
   const action=payload.action||url.searchParams.get('action')||'session';
   if(req.method==='POST')await verifyTurnstile({req,token:payload.captchaToken,action:captchaAction('/api/crm',payload),env,fetcher});
   const base=env.SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY;
   if(!base||!key?.startsWith('sb_publishable_')){
    if(page){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(await readPage());}
    return send(503,{message:'CRM is not configured. Set the Supabase environment variables.'});
   }
   const upstream=async(path,token,options={})=>{const response=await fetcher(base.replace(/\/$/,'')+path,{...options,headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(options.headers||{})},signal:AbortSignal.timeout(15000)});const body=await response.json().catch(()=>({}));if(!response.ok){const error=Error(body.message||body.msg||body.error_description||'Unable to complete request');error.status=response.status;throw error;}return body;};
   let saved=cookies(req),token=saved[COOKIE],session;
   if(action==='login'&&req.method==='POST'){
    session=await upstream('/auth/v1/token?grant_type=password',null,{method:'POST',body:JSON.stringify({email:String(payload.payload?.email||'').trim(),password:payload.payload?.password||''})});token=session.access_token;
   }
   if(action==='logout'&&req.method==='POST'){try{if(token)await upstream('/auth/v1/logout',token,{method:'POST'});}finally{setSession(req,res,null);}return send(200,{signedOut:true});}
   let user;
   try{if(!token)throw Error('Sign in required');user=await upstream('/auth/v1/user',token);}
   catch(error){
    if(saved[REFRESH]&&action!=='login'){try{session=await upstream('/auth/v1/token?grant_type=refresh_token',null,{method:'POST',body:JSON.stringify({refresh_token:saved[REFRESH]})});token=session.access_token;user=await upstream('/auth/v1/user',token);}catch{setSession(req,res,null);}}
   }
   if(!user){if(page){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(await readPage());}return send(401,{message:'Sign in with your administrator account.'});}
   const admins=await upstream('/rest/v1/cms_admins?select=user_id&user_id=eq.'+encodeURIComponent(user.id),token);
   const access={admin:admins.length>0,teacher:null};
   if(!access.admin){setSession(req,res,null);if(page){res.statusCode=403;res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(await readPage());}return send(403,{message:'Administrator access required.'});}
   if(session)setSession(req,res,session);
   if(formFallback&&action==='login'){res.statusCode=303;res.setHeader('Location','/backstage');return res.end();}
   if(page){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(await readPage());}
   if(action==='login'||action==='session')return send(200,access);
   if(action==='editor_bootstrap'&&req.method==='POST'){
    const [published,drafts]=await Promise.all([
     upstream('/rest/v1/site_content?id=eq.main&select=published',token),
     upstream('/rest/v1/site_drafts?id=eq.main&select=draft,updated_at',token)
    ]);
    return send(200,{...access,published:published[0]?.published||{},draft:drafts[0]?.draft||{edits:{},theme:{}}});
   }
   if(action==='studio_request'&&req.method==='POST'){
    const input=payload.payload||{},path=input.path,method=input.method||'GET';
    if(typeof path!=='string'||!path.startsWith('/rest/v1/')||path.includes('\\')||path.includes('#'))return send(400,{message:'Invalid editor request'});
    const target=new URL(path,'https://internal.invalid');
    const editable=access.admin&&['/rest/v1/site_content','/rest/v1/site_drafts'].includes(target.pathname);
    const teacherSettings=target.pathname==='/rest/v1/private_lesson_settings';
    if((!editable&&!teacherSettings)||!['GET','PATCH'].includes(method))return send(403,{message:'Editor operation not allowed'});
    return send(200,await upstream(path,token,{method,...(method==='PATCH'?{body:JSON.stringify(input.body),headers:{Prefer:'return=representation'}}:{})}));
   }
   if(action==='studio_upload'&&req.method==='POST'){
    if(!access.admin)return send(403,{message:'Only administrators can upload website media'});
    const extension=payload.payload?.extension;if(!['jpeg','png','webp','gif','mp3'].includes(extension))return send(400,{message:'Unsupported media type'});
    if(extension==='mp3'&&(!Number.isInteger(payload.payload?.size)||payload.payload.size<=0||payload.payload.size>10485760))return send(400,{message:'MP3 files must be under 10 MB'});
    const name=crypto.randomUUID()+'.'+extension;
    const signed=await upstream('/storage/v1/object/upload/sign/site-media/'+name,token,{method:'POST',body:'{}'});
    if(!signed.url?.startsWith('/object/upload/sign/site-media/'))return send(502,{message:'Unable to prepare upload'});
    return send(200,{name,url:base.replace(/\/$/,'')+'/storage/v1'+signed.url});
   }
   if(!access.admin)return send(403,{message:'School administrator access required.'});
   if(action.startsWith('campaign_')&&req.method==='POST'){
    const allowed=new Set(['campaign_list','campaign_save','campaign_get','campaign_preview','campaign_queue','campaign_cancel','campaign_contact_get','campaign_consent','campaign_dispatch','campaign_test']);if(!allowed.has(action))return send(400,{message:'Unknown campaign action'});
    const campaignRpc=(a,d={})=>upstream('/rest/v1/rpc/crm_campaigns',token,{method:'POST',body:JSON.stringify({p_action:a,p_data:d})});
    if(action==='campaign_save'){try{validateCampaign(payload.payload||{});}catch(e){return send(400,{message:e.message});}}
    if(['campaign_queue','campaign_dispatch'].includes(action)){try{await verifyCampaignUnsubscribe({env,fetcher});}catch{return send(503,{message:'Deploy the unsubscribe page before sending campaigns to customers.'});}}
    if(action==='campaign_test')return send(200,await campaignTest({rpc:campaignRpc,recipient:user.email,id:payload.payload?.id,env,fetcher}));
    if(action==='campaign_dispatch')return send(200,await dispatchCampaign({rpc:campaignRpc,id:payload.payload?.id,env,fetcher}));
    if(action==='campaign_queue'&&(!env.RESEND_API_KEY||!env.RESEND_FROM))return send(503,{message:'Configure email sending before queuing a campaign.'});
    const result=await campaignRpc(action,payload.payload||{});return send(200,action==='campaign_list'?{...result,configured:Boolean(env.RESEND_API_KEY&&env.RESEND_FROM)}:result);
   }
   const emailRpc=(action,data={})=>upstream('/rest/v1/rpc/crm_emails',token,{method:'POST',body:JSON.stringify({p_action:action,p_data:data})});
   if(action==='email_list'&&req.method==='POST')return send(200,{...await emailRpc('list'),configured:Boolean(env.RESEND_API_KEY&&env.RESEND_FROM)});
   if(action==='email_test'&&req.method==='POST'){
    let template;try{template=validateEmailTemplate(payload.payload||{});}catch(error){return send(400,{message:error.message});}
    if(!user.email||!user.email_confirmed_at)return send(400,{message:'A verified administrator email is required for a test.'});
    return send(200,await sendTestEmail({template,recipient:user.email,fetcher,env}));
   }
   if(['email_save','email_preview'].includes(action)&&req.method==='POST'){
    let template;try{template=validateEmailTemplate(payload.payload||{});}catch(error){return send(400,{message:error.message});}
    if(action==='email_preview')return send(200,renderEmail(template,sampleEmailData,{siteUrl:env.EMAIL_SITE_URL||'https://auratango.vercel.app'}));
    return send(200,await emailRpc('save',template));
   }
   if(action==='email_retry'&&req.method==='POST')return send(200,await dispatchConfirmationEmails({rpc:emailRpc,fetcher,env,id:payload.payload?.id,limit:payload.payload?.id?1:2}));
   if(!actions.has(action)||req.method!=='POST')return send(400,{message:'Unknown CRM action'});
   const result=await upstream((action==='archive_set'?'/rest/v1/rpc/crm_archive':action.startsWith('student_')?'/rest/v1/rpc/crm_students':action.startsWith('teacher_')?'/rest/v1/rpc/crm_teachers':action.startsWith('package_')?'/rest/v1/rpc/crm_packages':action.startsWith('capacity_')?'/rest/v1/rpc/crm_capacity':action.startsWith('discount_')?'/rest/v1/rpc/crm_discounts':'/rest/v1/rpc/crm_staff'),token,{method:'POST',body:JSON.stringify({p_action:action,p_data:payload.payload||{}})});
   if(['book','website_confirm'].includes(action)&&result?.id){try{result.notifications=await dispatchConfirmationEmails({rpc:emailRpc,fetcher,env,entities:[result.id,result.booking_id].filter(Boolean)});}catch{result.notifications={pending:true,message:'Confirmation saved. Email is queued; check Email templates for delivery status.'};}}
   return send(200,result);
  }catch(error){const status=error.status===400?400:error.status===401?401:error.status===403?403:500;return send(status,{message:status===500?'Unable to complete this request. Please retry.':error.message});}
 };
}
export default createHandler();
