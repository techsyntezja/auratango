import {verifyTurnstile} from '../auratango-web/server/turnstile.mjs';
import {captchaAction} from '../auratango-web/dist/captcha-policy.js';
import {dispatchConfirmationEmails} from '../auratango-web/server/confirmation-emails.mjs';
const ACCESS='aura_member_session',REFRESH='aura_member_refresh';
const readCookies=req=>Object.fromEntries(String(req.headers.cookie||'').split(';').filter(x=>x.includes('=')).map(x=>{const i=x.indexOf('=');return [x.slice(0,i).trim(),decodeURIComponent(x.slice(i+1))];}));
function sessionCookies(req,res,session){const secure=/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||'')?'':'; Secure';res.setHeader('Set-Cookie',[[ACCESS,session?.access_token,Math.min(session?.expires_in||3600,3600)],[REFRESH,session?.refresh_token,604800]].map(([name,value,age])=>`${name}=${encodeURIComponent(value||'')}; Path=/api/member; HttpOnly; SameSite=Strict; Max-Age=${session?age:0}${secure}`));}
export function createMemberHandler({fetcher=fetch,env=process.env,preview=false}={}){return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body));};
 try{
  if(req.method!=='POST')return send(405,{message:'Method not allowed'});
  if(!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host||req.headers['sec-fetch-site']==='cross-site')return send(403,{message:'Same-origin request required'});
  let body=req.body;if(!body){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>510000)return send(413,{message:'Request too large'});}body=JSON.parse(raw||'{}');}else if(typeof body==='string')body=JSON.parse(body);
  if(JSON.stringify(body).length>510000)return send(413,{message:'Request too large'});
  const {action}=body;if(!['session','send_code','verify','logout','history','profile_save','contact_save','package_slots','package_book','package_cancel','package_reschedule'].includes(action))return send(400,{message:'Unknown account action'});
  await verifyTurnstile({req,token:body.captchaToken,action:captchaAction('/api/member',body),env,fetcher});
  const base=env.SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY;if(!base||!key)return send(503,{message:'Account sign-in is not configured yet.'});
  const upstream=async(path,payload,token)=>{const result=await fetcher(base.replace(/\/$/,'')+'/auth/v1/'+path,{method:payload?'POST':'GET',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(payload?{body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(15000)});const data=await result.json().catch(()=>({}));if(!result.ok){const error=Error(data.msg||data.message||data.error_description||'Sign-in failed. Please retry.');error.status=result.status;throw error;}return data;};
  const saved=readCookies(req);let token=saved[ACCESS];
  if(action==='logout'){try{if(token)await upstream('logout?scope=local',{},token);}finally{sessionCookies(req,res,null);}return send(200,{signedOut:true});}
  if(action==='send_code'||action==='verify'){
   const email=String(body.email||'').trim().toLowerCase();if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))return send(400,{message:'Enter a valid email address.'});
   if(action==='send_code'){await upstream('otp',{email,create_user:true});return send(200,{sent:true,...(preview?{previewCode:'123456'}:{})});}
   const code=String(body.code||'').trim();if(!/^\d{6,10}$/.test(code))return send(400,{message:'Enter the verification code from your email.'});
   const session=await upstream('verify',{email,token:code,type:'email'});const user=await upstream('user',null,session.access_token);
   if(!user.email_confirmed_at||user.email?.toLowerCase()!==email)return send(403,{message:'Please verify your email before signing in.'});
   sessionCookies(req,res,session);return send(200,{user:{id:user.id,email:user.email,verified:true}});
  }
  let user,refreshed;
  try{if(token)user=await upstream('user',null,token);}catch(error){if(![401,403].includes(error.status))throw error;}
  if(!user&&saved[REFRESH]){try{refreshed=await upstream('token?grant_type=refresh_token',{refresh_token:saved[REFRESH]});token=refreshed.access_token;user=await upstream('user',null,token);}catch(error){if(![400,401,403].includes(error.status))throw error;}}
  if(!user?.email_confirmed_at){sessionCookies(req,res,null);return send(action==='session'?200:401,action==='session'?{user:null}:{message:'Sign in to your account.'});}if(refreshed)sessionCookies(req,res,refreshed);
  const includeHistory=action==='session'&&body.includeHistory===true;
  if(includeHistory||['history','profile_save','contact_save','package_slots','package_book','package_cancel','package_reschedule'].includes(action)){
   const payload=action==='profile_save'?{photo:body.photo||null}:action==='contact_save'?{name:String(body.name||'').trim(),phone:String(body.phone||'').trim()}:action==='package_slots'?{membership_id:body.membership_id}:action==='package_book'?{membership_id:body.membership_id,request_id:body.request_id,slots:body.slots}:action==='package_cancel'?{booking_id:body.booking_id}:action==='package_reschedule'?{booking_id:body.booking_id,request_id:body.request_id,slot:body.slot}:{};
   const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
   if(action.startsWith('package_')&&(!uuid(['package_cancel','package_reschedule'].includes(action)?payload.booking_id:payload.membership_id)||action==='package_book'&&(!uuid(payload.request_id)||!Array.isArray(payload.slots)||payload.slots.length<1||payload.slots.length>500||payload.slots.some(s=>!s||!/^\d{4}-\d{2}-\d{2}$/.test(s.date)||!/^\d{2}:\d{2}$/.test(s.time)||!['goclaw','solec'].includes(s.studio)))))return send(400,{message:'Choose valid classes and try again.'});
   if(action==='package_reschedule'&&(!uuid(payload.request_id)||!payload.slot||!/^\d{4}-\d{2}-\d{2}$/.test(payload.slot.date)||!/^\d{2}:\d{2}$/.test(payload.slot.time)||!['goclaw','solec'].includes(payload.slot.studio)))return send(400,{message:'Choose a valid class date and time.'});
   if(action==='contact_save'&&(!payload.name||payload.name.length>120||payload.phone&&!/^\+[1-9]\d{6,14}$/.test(payload.phone)))return send(400,{message:'Enter a name and valid international phone number.'});
   if(typeof payload.photo==='string'&&payload.photo.length>500000)return send(400,{message:'Choose a smaller profile photo.'});
   const response=await fetcher(base.replace(/\/$/,'')+'/rest/v1/rpc/member_portal',{method:'POST',headers:{apikey:key,'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({p_action:includeHistory?'history':action,p_data:payload}),signal:AbortSignal.timeout(15000)});
   const data=await response.json().catch(()=>({}));if(!response.ok)return send(response.status===403?403:400,{message:data.message||'Unable to load your account.'});
   if(['package_book','package_reschedule'].includes(action)&&data.booking_ids?.length){
    // Only server-returned booking IDs can select queued confirmation emails.
    data.notifications={pending:true};
    const secret=env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY;
    if(secret)try{let lastClaim=0;data.notifications=await dispatchConfirmationEmails({env,fetcher,entities:data.booking_ids,limit:Math.min(data.booking_ids.length,30),rpc:async(action,payload)=>{if(action==='claim'){const pause=550-(Date.now()-lastClaim);if(pause>0)await new Promise(resolve=>setTimeout(resolve,pause));lastClaim=Date.now();}const r=await fetcher(base.replace(/\/$/,'')+'/rest/v1/rpc/crm_emails',{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({p_action:action,p_data:payload}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Email queued');return r.json();}});}catch{data.notifications={pending:true};}
   }
   return send(200,includeHistory?{user:{id:user.id,email:user.email,verified:true},portal:data}:data);
  }
  return send(200,{user:{id:user.id,email:user.email,verified:true}});
 }catch(error){const status=[400,401,403,422,429].includes(error.status)?error.status:500;return send(status,{message:status===500?'Unable to sign in right now. Please retry.':error.message});}
};}
export default createMemberHandler();
