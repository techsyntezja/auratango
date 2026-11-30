import assert from 'node:assert/strict';
import {createHandler} from '../../api/request.mjs';
import {defaultEmailTemplates} from '../dist/email-templates.js';
const template=defaultEmailTemplates.find(t=>t.kind==='request'&&t.language==='en');
let job,failed=false,invalid=false;const calls=[];
const fetcher=async(url,options)=>{
 const body=JSON.parse(options.body);calls.push({url,body,headers:options.headers});
 if(url.endsWith('/website_submit_request'))return invalid?Response.json({message:'Please check your email'},{status:400}):Response.json({result:{saved:true},job});
 if(url.endsWith('/website_finish_request_email'))return Response.json({saved:true});
 if(url==='https://api.resend.com/emails')return failed?Response.json({},{status:429}):Response.json({id:'provider-fixture'});
 throw Error('Unexpected endpoint');
};
const env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',RESEND_API_KEY:'private-fixture',RESEND_FROM:'info@auratango.com'};
async function run({origin='https://school.example',method='POST',kind='contact',environment=env}={}){
 const handler=createHandler({fetcher,env:environment});let body;
 const res={statusCode:200,setHeader(){},end(value){body=JSON.parse(value);}};
 await handler({method,url:'/api/request',headers:{host:'school.example',origin},body:{kind,data:{email:'untrusted@example.invalid'},recipient:'attacker@example.invalid',html:'unsafe'}},res);
 return {status:res.statusCode,body};
}
assert.equal((await run({method:'GET'})).status,405);
assert.equal((await run({origin:'https://evil.example'})).status,403);
assert.equal((await run({kind:'email_retry'})).status,400);
invalid=true;assert.equal((await run()).status,400);invalid=false;
job={id:'receipt-fixture',claim_token:'one-use-fixture',recipient:'saved@example.invalid',context:{name:'Alex'},template};
const result=await run();assert.equal(result.body.notifications.sent,1);assert(!JSON.stringify(result).includes('one-use-fixture'));assert(!JSON.stringify(result).includes('private-fixture'));
const mail=calls.find(c=>c.url==='https://api.resend.com/emails');assert.deepEqual(mail.body.to,['saved@example.invalid']);assert(mail.body.text.includes('does not confirm'));assert.equal(mail.headers['Idempotency-Key'],'aura-confirmation/receipt-fixture');
assert(calls.some(c=>c.body.p_provider_id==='provider-fixture'));
failed=true;assert.equal((await run()).body.saved,true);assert(calls.at(-1).body.p_error.includes('rate limit'));failed=false;
await run({environment:{SUPABASE_URL:env.SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY:env.SUPABASE_PUBLISHABLE_KEY}});assert(calls.at(-1).body.p_error.includes('not configured'));
job=null;const count=calls.filter(c=>c.url==='https://api.resend.com/emails').length;await run();assert.equal(calls.filter(c=>c.url==='https://api.resend.com/emails').length,count);
console.log('PASS: request receipts use persisted recipient/template, preserve saved requests on mail failure, reject cross-origin/arbitrary actions, hide claim tokens and avoid duplicate sends.');
