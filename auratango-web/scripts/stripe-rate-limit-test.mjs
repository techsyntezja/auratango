import assert from 'node:assert/strict';
import {createHandler} from '../../api/stripe-checkout.mjs';
const env={STRIPE_SECRET_KEY:'sk_test_fixture',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SECRET_KEY:'fixture'};
async function run(message,code='P0001'){
 const response={setHeader(){},end(body){this.body=JSON.parse(body);}};
 await createHandler({env,fetcher:async()=>Response.json({code,message},{status:400})})({method:'POST',headers:{origin:'https://school.example',host:'school.example'},body:{action:'create',data:{}}},response);
 return response;
}
const limited=await run('Too many requests. Contact the studio.');
assert.equal(limited.statusCode,429);
assert.match(limited.body.message,/unfinished orders/);
const unknown=await run('Sensitive internal database detail','XX000');
assert.equal(unknown.statusCode,503);
assert(!unknown.body.message.includes('Sensitive'));
console.log('PASS: checkout limits return a clear 429; unexpected database errors remain private.');
