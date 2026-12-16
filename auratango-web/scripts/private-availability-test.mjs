import assert from 'node:assert/strict';
import {createHandler} from '../../api/availability.mjs';
import {stripeServices} from '../server/stripe-checkout.mjs';
const env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_PUBLISHABLE_KEY:'fixture',SUPABASE_SECRET_KEY:'fixture',STRIPE_SECRET_KEY:'sk_test_fixture'};
let body,status=200;const res={setHeader(){},end(s){body=JSON.parse(s)},set statusCode(v){status=v}};
await createHandler({env,fetcher:async(url,o)=>{assert(url.endsWith('website_private_availability'));assert.deepEqual(JSON.parse(o.body),{p_teacher:'rick',p_date:'2027-01-01'});return Response.json([{time:'14:00',available:false}])}})({method:'GET',url:'/api/availability?offer=private&teacher=rick&date=2027-01-01'},res);
assert.equal(status,200);assert.equal(body[0].available,false);
await assert.rejects(stripeServices({env,fetcher:async()=>Response.json({message:'PRIVATE_SLOT_FULL'},{status:400})}).rpc('test',{}),e=>e.status===409&&/already booked/.test(e.message));
console.log('PASS: private availability routing and conflict response');
