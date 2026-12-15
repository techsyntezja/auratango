import {stripeServices} from '../auratango-web/server/stripe-checkout.mjs';
import {createHmac,timingSafeEqual} from 'node:crypto';
export const config={api:{bodyParser:false}};
const TYPES=new Set(['checkout.session.expired','checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','payment_intent.succeeded','payment_intent.payment_failed','charge.refunded']);
export function createHandler({env=process.env,fetcher=fetch,now=()=>Date.now()}={}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,message)=>{res.statusCode=status;res.end(JSON.stringify(message));};
 if(req.method!=='POST'){res.setHeader('Allow','POST');return send(405,{message:'Method not allowed'});}
 const signingSecret=env.STRIPE_WEBHOOK_SECRET?.trim();
 if(!signingSecret?.startsWith('whsec_')||!env.SUPABASE_URL||!env.SUPABASE_SECRET_KEY)return send(503,{message:'Stripe webhook is not configured'});
 let raw;
 try{const chunks=[];let length=0;for await(const chunk of req){const b=Buffer.from(chunk);length+=b.length;if(length>262144)return send(413,{message:'Payload too large'});chunks.push(b);}raw=Buffer.concat(chunks);if(!raw.length)return send(400,{message:'Empty webhook payload'});
 const fields=String(req.headers['stripe-signature']||'').split(',').map(v=>v.split('='));const timestamps=fields.filter(([k])=>k==='t');const signatures=fields.filter(([k])=>k==='v1').map(([,v])=>v);
 if(timestamps.length!==1||!/^\d+$/.test(timestamps[0][1]))throw Error();const timestamp=timestamps[0][1];if(Math.abs(now()/1000-Number(timestamp))>300)throw Error();
 const expected=createHmac('sha256',signingSecret).update(timestamp+'.').update(raw).digest();
 if(!signatures.some(value=>/^[a-f0-9]{64}$/i.test(value||'')&&timingSafeEqual(expected,Buffer.from(value,'hex'))))throw Error();
 }catch{return send(400,{message:'Invalid webhook signature'});}
 let event;try{event=JSON.parse(raw.toString('utf8'));}catch{return send(400,{message:'Invalid event'});}
 const live=env.STRIPE_MODE==='live';
 if(event.livemode!==live)return send(400,{message:'Stripe environment mismatch'});
 if(!/^evt_[a-zA-Z0-9]+$/.test(event.id||'')||!Number.isSafeInteger(event.created)||!event.data?.object?.id)return send(400,{message:'Invalid event'});
 if(!TYPES.has(event.type))return send(200,{received:true,ignored:true});
 // Store only delivery metadata; sandbox events never mark real bookings as paid.
 const record={id:event.id,type:event.type,created:event.created,object_id:String(event.data.object.id).slice(0,200),livemode:live,account_id:env.STRIPE_ACCOUNT_ID||null};
 try{const response=await fetcher(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/website_record_stripe_sandbox_event',{method:'POST',headers:{apikey:env.SUPABASE_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_event:record}),signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error();if(event.type.startsWith('checkout.session.')&&env.STRIPE_SECRET_KEY){await stripeServices({env,fetcher}).sync(event.data.object,event.type);}return send(200,{received:true});}catch{return send(503,{message:'Unable to record event; retry delivery'});}
};}
export default createHandler();



