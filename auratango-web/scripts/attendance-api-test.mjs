import assert from 'node:assert/strict';
import {createHandler as availability} from '../../api/availability.mjs';
import {createHandler as checkout} from '../../api/stripe-checkout.mjs';
const env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',SUPABASE_SECRET_KEY:'fixture-secret',STRIPE_SECRET_KEY:'sk_test_fixture'};
async function run(handler,req){let body;const res={statusCode:200,setHeader(){},end(text){body=JSON.parse(text);}};await handler(req,res);return {status:res.statusCode,body};}
let calls=0;
const read=availability({env,fetcher:async(url,options)=>{calls++;assert(url.endsWith('/website_booking_availability'));assert.equal(options.headers.apikey,env.SUPABASE_PUBLISHABLE_KEY);assert.equal(JSON.parse(options.body).p_month,'2027-01-01');return Response.json([{date:'2027-01-02',time:'15:00:00',capacity:15,remaining:0}]);}});
assert.equal((await run(read,{method:'GET',url:'/api/availability?offer=partnered&studio=solec&month=2027-01'})).body[0].remaining,0);
assert.equal((await run(read,{method:'GET',url:'/api/availability?offer=invalid&studio=solec&month=2027-01'})).status,400);
assert.equal((await run(read,{method:'POST',url:'/api/availability'})).status,405);assert.equal(calls,1);
let stripeCalls=0;
const full=checkout({env,fetcher:async url=>{if(url.includes('api.stripe.com'))stripeCalls++;return Response.json({code:'P0001',message:'CLASS_FULL'},{status:400});}});
const result=await run(full,{method:'POST',headers:{host:'school.example',origin:'https://school.example'},body:{action:'create',data:{}}});assert.equal(result.status,409);assert.match(result.body.message,/class is full/i);assert.equal(stripeCalls,0);
console.log('PASS: public availability exposes counts only; invalid queries are rejected; a full class returns 409 before creating a Stripe session.');
