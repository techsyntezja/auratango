import assert from 'node:assert/strict';import {createHmac} from 'node:crypto';import {Readable} from 'node:stream';import {createHandler} from '../../api/stripe-webhook.mjs';
const secret='whsec_synthetic',time=1800000000;let writes=0,fail=false,last;
const env={STRIPE_WEBHOOK_SECRET:secret,SUPABASE_URL:'https://fixture.invalid',SUPABASE_SECRET_KEY:'private-fixture',STRIPE_ACCOUNT_ID:'acct_fixture'};
async function run({event={id:'evt_synthetic',type:'checkout.session.completed',livemode:false,created:time,data:{object:{id:'cs_test_fixture',customer_details:{email:'do-not-store@example.invalid'}}}},signedBody,signature,method='POST',age=0}={}){
 const body=JSON.stringify(event),signed=signedBody??body,timestamp=time-age;const sig=createHmac('sha256',secret).update(timestamp+'.'+signed).digest('hex');const req=Readable.from([body]);req.method=method;req.headers={'stripe-signature':signature??`t=${timestamp},v1=${sig}`};let result;const res={setHeader(){},statusCode:200,end(s){result=JSON.parse(s);}};
 await createHandler({env,now:()=>time*1000,fetcher:async(url,options)=>{writes++;last=options.body;return {ok:!fail};}})(req,res);return {status:res.statusCode,body:result};
}
assert.equal((await run()).status,200);assert.equal(writes,1);assert(!last.includes('do-not-store'));assert(!last.includes('private-fixture'));assert.equal((await run({signedBody:'changed'})).status,400);assert.equal((await run({age:301})).status,400);assert.equal((await run({signature:''})).status,400);assert.equal((await run({method:'GET'})).status,405);
assert.equal((await run({event:{id:'evt_live',type:'payment_intent.succeeded',created:time,livemode:true,data:{object:{id:'pi_live'}}}})).status,400);
const count=writes;assert.equal((await run({event:{id:'evt_other',type:'customer.created',created:time,livemode:false,data:{object:{id:'cus_test'}}}})).body.ignored,true);assert.equal(writes,count);fail=true;assert.equal((await run()).status,503);
console.log('PASS: raw-body signature, timestamp tolerance, sandbox-only handling, minimal storage, unsupported-event filtering and retryable failures.');
