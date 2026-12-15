import assert from 'node:assert/strict';
import {createHandler} from '../../api/stripe-checkout.mjs';
import {stripeServices} from '../server/stripe-checkout.mjs';
const env={STRIPE_MODE:'live',STRIPE_ACCOUNT_ID:'acct_fixture',STRIPE_SECRET_KEY:'sk_live_fixture',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SECRET_KEY:'fixture'};
let suppliedMode,created=false,accountReady=true;
const fetcher=async(url,options)=>{
 if(url.endsWith('/v1/account'))return Response.json({id:'acct_fixture',charges_enabled:accountReady,payouts_enabled:true});
 if(url.endsWith('/website_prepare_stripe_checkout')){suppliedMode=JSON.parse(options.body).p_data.payment_mode;return Response.json({id:'11111111-1111-4111-8111-111111111111',total:29,email:'synthetic@example.invalid',kind:'trial',sessions:1,people:1});}
 if(url.endsWith('/website_attach_stripe_session'))return Response.json({saved:true});
 if(url.endsWith('/checkout/sessions')){created=true;assert.equal(new URLSearchParams(options.body).get('metadata[environment]'),'live');return Response.json({id:'cs_live_fixture123456789',livemode:true,url:'https://checkout.stripe.com/c/pay/cs_live_fixture123456789'});}
 throw Error('Unexpected request');
};
async function run(environment=env){let body;const response={setHeader(){},end(value){body=JSON.parse(value);}};await createHandler({env:environment,fetcher})({method:'POST',headers:{host:'school.example',origin:'https://school.example'},body:{action:'create',data:{payment_mode:'stripe_sandbox'}}},response);return {status:response.statusCode,body};}
assert.equal((await run()).status,200);assert(created);assert.equal(suppliedMode,'stripe_live');
accountReady=false;created=false;assert.equal((await run()).status,503);assert(!created);
assert.equal((await run({...env,STRIPE_SECRET_KEY:'sk_test_fixture'})).status,503);
await assert.rejects(stripeServices({env,fetcher:async()=>Response.json({livemode:false})}).stripe('checkout/sessions/cs_test_fixture'),/environment mismatch/);
console.log('PASS: live checkout verifies the intended active account, rejects test keys/events and assigns payment mode server-side.');
