import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {Readable} from 'node:stream';
import vm from 'node:vm';
import fs from 'node:fs';
import {createHandler} from '../../api/stripe-webhook.mjs';
import {emailDetails} from '../dist/email-details.js';
const now=1800000000,secret='whsec_fixture';
async function run(livemode){let record,body;const value=JSON.stringify({id:'evt_fixtureLive',created:now,type:'checkout.session.completed',livemode,data:{object:{id:livemode?'cs_live_fixture':'cs_test_fixture'}}});const req=Readable.from([value]);req.method='POST';req.headers={'stripe-signature':`t=${now},v1=${createHmac('sha256',secret).update(now+'.'+value).digest('hex')}`};const res={setHeader(){},end(v){body=JSON.parse(v);}};await createHandler({env:{STRIPE_MODE:'live',STRIPE_WEBHOOK_SECRET:secret,SUPABASE_URL:'https://fixture.invalid',SUPABASE_SECRET_KEY:'fixture'},now:()=>now*1000,fetcher:async(url,options)=>{record=JSON.parse(options.body).p_event;return {ok:true};}})(req,res);return {status:res.statusCode,record,body};}
assert.equal((await run(true)).status,200);assert.equal((await run(true)).record.livemode,true);assert.equal((await run(false)).status,400);
const context={window:{AURA_CONFIG:{stripeMode:'live'}},L:(...values)=>values[0],money:amount=>amount+' PLN'};vm.createContext(context);vm.runInContext(fs.readFileSync('dist/class-confirmation.js','utf8')+'\n'+fs.readFileSync('dist/stripe-booking.js','utf8'),context);
assert(!/test|sandbox/i.test(context.venuePaymentText()));assert(!/test|sandbox/i.test(context.venuePaymentSummary(29)));assert.match(context.venueSubmitLabel(),/Pay/);
for(const language of ['en','pl','ru','uk']){const output=emailDetails('payment',{offer:'partnered',payment_mode:'stripe_live',payment_status:'paid',amount:'29 PLN'},language);assert(output.text.includes('Stripe'));assert(!output.text.includes('sandbox'));}
console.log('PASS: live webhooks reject sandbox events; live checkout and email messages identify real Stripe payments.');
