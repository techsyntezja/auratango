import assert from 'node:assert/strict';
import {verifyTurnstile} from '../server/turnstile.mjs';
import {captchaAction} from '../dist/captcha-policy.js';
import {createHandler as requestHandler} from '../../api/request.mjs';
import {createMemberHandler} from '../../api/member.mjs';
import {createHandler as staffHandler} from '../../api/crm.mjs';
const env={TURNSTILE_ENABLED:'true',TURNSTILE_SITE_KEY:'site',TURNSTILE_SECRET_KEY:'secret',SUPABASE_URL:'https://test.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',SUPABASE_SECRET_KEY:'sb_secret_test'};
const req={headers:{host:'school.example',origin:'https://school.example'}};
let calls=0;
const verify=(result,options={})=>verifyTurnstile({req,env,token:'valid',action:'request_trial',fetcher:async(url,init)=>{calls++;assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(JSON.parse(init.body).secret,'secret');return Response.json(result);},...options});
await verify({success:true,action:'request_trial',hostname:'school.example'});
for(const result of [{success:false},{success:true,action:'request_contact',hostname:'school.example'},{success:true,action:'request_trial',hostname:'attacker.example'}])await assert.rejects(verify(result),{status:403});
await assert.rejects(verify({}, {token:''}),{status:403});
await assert.rejects(verify({}, {token:'x'.repeat(2049)}),{status:403});
await assert.rejects(verify({}, {env:{...env,TURNSTILE_SECRET_KEY:''}}),{status:503});
await assert.rejects(verify({}, {fetcher:async()=>{throw Error('offline');}}),{status:503});
const before=calls;await verify({}, {env:{},token:''});assert.equal(calls,before);
for(const kind of ['trial','contact','checkout'])assert.equal(captchaAction('/api/request',{kind}),'request_'+kind);
for(const action of ['send_code','verify','profile_save','contact_save'])assert.equal(captchaAction('/api/member',{action}),'member_'+action);
for(const action of ['session','history','logout'])assert.equal(captchaAction('/api/member',{action}),null);
for(const action of ['capacity_list','load','discount_list','email_list','email_preview'])assert.equal(captchaAction('/api/crm',{action}),null);
for(const action of ['capacity_default_save','capacity_override_save','capacity_override_remove'])assert.equal(captchaAction('/api/crm',{action}),'staff_'+action);
for(const action of ['login','book','email_save','email_retry','studio_upload','note'])assert.equal(captchaAction('/api/crm',{action}),'staff_'+action);
assert.equal(captchaAction('/api/crm',{action:'studio_request',payload:{method:'GET'}}),null);
assert.equal(captchaAction('/api/crm',{action:'studio_request',payload:{method:'PATCH'}}),'staff_studio_request');
for(const action of ['logout','load','discount_list','email_preview'])assert.equal(captchaAction('/api/crm',{action}),null);
async function run(handler,body){let text;const response={statusCode:200,setHeader(){},end(value){text=value;}};await handler({...req,method:'POST',url:'/api/test',body},response);return {status:response.statusCode,body:JSON.parse(text)};}
const noUpstream=async()=>{throw Error('Protected upstream must not be called');};
for(const [factory,body] of [[requestHandler,{kind:'contact',data:{}}],[createMemberHandler,{action:'send_code',email:'synthetic@example.invalid'}],[staffHandler,{action:'login',payload:{email:'synthetic@example.invalid',password:'synthetic'}}]]){
 const result=await run(factory({env,fetcher:noUpstream}),body);assert.equal(result.status,403);assert.match(result.body.message,/verification/);
}
for(const [factory,body,action] of [[requestHandler,{kind:'contact',data:{}},'request_contact'],[createMemberHandler,{action:'send_code',email:'synthetic@example.invalid'},'member_send_code'],[staffHandler,{action:'login',payload:{email:'synthetic@example.invalid',password:'synthetic'}},'staff_login']]){
 const sequence=[];const fetcher=async(url,init)=>{
  sequence.push(url);
  if(url.includes('/siteverify'))return Response.json({success:true,action,hostname:'school.example'});
  if(url.includes('/website_submit_request')){assert.equal(init.headers.apikey,env.SUPABASE_SECRET_KEY);return Response.json({result:{saved:true}});}
  if(url.includes('/auth/v1/otp'))return Response.json({});
  if(url.includes('/auth/v1/token'))return Response.json({access_token:'synthetic-token',expires_in:3600});
  if(url.includes('/auth/v1/user'))return Response.json({id:'synthetic-admin',email:'synthetic@example.invalid',email_confirmed_at:'2026-12-10T00:00:00Z'});
  if(url.includes('/cms_admins'))return Response.json([{user_id:'synthetic-admin'}]);
  throw Error('Unexpected upstream');
 };
 const result=await run(factory({env,fetcher}),{...body,captchaToken:'valid'});assert.equal(result.status,200);assert(sequence[0].includes('/siteverify'));assert(sequence.length>1);
}
console.log('PASS: CAPTCHA enforced before side effects on request/member/staff APIs; invalid, expired, oversized, wrong action/host, missing keys and network failure rejected; reads and logout exempt.');
