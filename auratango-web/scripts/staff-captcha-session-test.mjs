import assert from 'node:assert/strict';
import {createHandler} from '../../api/crm.mjs';
const env={TURNSTILE_ENABLED:'true',TURNSTILE_SITE_KEY:'test-site',TURNSTILE_SECRET_KEY:'test-secret',SUPABASE_URL:'https://fixture.invalid',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'};
let challenges=0,admin=true;
const handler=createHandler({env,fetcher:async(url,options)=>{
 if(url.includes('/siteverify')){challenges++;return Response.json({success:true,action:'staff_login',hostname:'school.example'});}
 if(url.includes('grant_type=password'))return Response.json({access_token:'fixture',refresh_token:'refresh',expires_in:3600});
 if(url.endsWith('/auth/v1/user'))return Response.json({id:'owner',email:'owner@example.invalid',email_confirmed_at:'2026-12-01'});
 if(url.includes('/cms_admins'))return Response.json(admin?[{user_id:'owner'}]:[]);
 if(url.includes('/private_teacher_access'))return Response.json([]);
 if(url.includes('/site_drafts')||url.includes('/site_content'))return Response.json([{}]);
 if(url.includes('/rpc/'))return Response.json({saved:true});
 throw Error('Unexpected upstream');
 }});
async function run(action,{cookie='aura_crm_session=fixture',origin='https://school.example',captchaToken,payload={}}={}){
 let result;const res={setHeader(){},end(body){result=JSON.parse(body);}};
 await handler({method:'POST',url:'/api/crm',headers:{host:'school.example',origin,cookie},body:{action,payload,captchaToken}},res);return{status:res.statusCode,body:result};
}
assert.equal((await run('login',{cookie:'',payload:{email:'owner@example.invalid',password:'fixture'}})).status,403);
assert.equal((await run('login',{cookie:'',captchaToken:'valid',payload:{email:'owner@example.invalid',password:'fixture'}})).status,200);
for(const action of ['load','editor_bootstrap','class_save','teacher_save','capacity_override_save','package_save'])assert.equal((await run(action)).status,200);
assert.equal((await run('studio_request',{payload:{path:'/rest/v1/site_drafts?id=eq.main',method:'PATCH',body:{draft:{}}}})).status,200);
assert.equal(challenges,1,'only login verifies humanity');
assert.equal((await run('class_save',{cookie:''})).status,401);
admin=false;assert.equal((await run('class_save')).status,403);admin=true;
assert.equal((await run('class_save',{origin:'https://other.example'})).status,403);
assert.equal(challenges,1);
console.log('PASS: one CAPTCHA at staff login, no repeat verification for authenticated reads/edits, anonymous/non-admin/cross-origin writes rejected.');
