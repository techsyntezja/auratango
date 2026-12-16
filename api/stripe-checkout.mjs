import {stripeServices} from '../auratango-web/server/stripe-checkout.mjs';
import {verifyTurnstile} from '../auratango-web/server/turnstile.mjs';
export function createHandler({env=process.env,fetcher=fetch}={}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');res.setHeader('X-Content-Type-Options','nosniff');const send=(s,d)=>{res.statusCode=s;res.end(JSON.stringify(d));};
 if(req.method!=='POST')return send(405,{message:'Method not allowed'});
 let service,preparedOrder;
 try{
  if(!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host||req.headers['sec-fetch-site']==='cross-site')return send(403,{message:'Same-origin request required'});
  let body=req.body;if(!body){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16000)return send(413,{message:'Request too large'});}body=JSON.parse(raw||'{}');}if(typeof body==='string')body=JSON.parse(body);if(JSON.stringify(body).length>16000)return send(413,{message:'Request too large'});
  service=stripeServices({env,fetcher});
  if(body.action==='status'){
   if(!/^cs_(?:test|live)_[a-zA-Z0-9]{10,240}$/.test(body.session_id||''))return send(400,{message:'Invalid checkout reference'});
   const session=await service.stripe('checkout/sessions/'+encodeURIComponent(body.session_id));const state=await service.sync(session);
   if(!state.matched)return send(404,{message:'Order not found'});
   return send(200,{...state,sandbox:!service.live,session_status:session.status});
  }
  if(body.action!=='create')return send(400,{message:'Invalid action'});
  await verifyTurnstile({req,token:body.captchaToken,action:'request_checkout',env,fetcher});
  await service.ready();
  const order=preparedOrder=await service.rpc('website_prepare_stripe_checkout',{p_data:{...(body.data||{}),payment_mode:service.paymentMode}});
  if(order.session_id){const existing=await service.stripe('checkout/sessions/'+encodeURIComponent(order.session_id));if(existing.status==='open'&&existing.url)return send(200,{saved:true,url:existing.url,total:order.total});return send(409,{message:'This checkout has finished or expired. Check My purchases or start a new order.'});}
  const amount=Math.round(Number(order.total)*100);if(!Number.isSafeInteger(amount)||amount<0||amount>100000000)throw Error('Invalid order amount');
  const origin=new URL(env.EMAIL_SITE_URL||'https://auratango.vercel.app').origin;
  const form=new URLSearchParams({mode:'payment',expires_at:String(Math.floor(Date.now()/1000)+1800),'adaptive_pricing[enabled]':'false',client_reference_id:order.id,customer_email:order.email,'metadata[checkout_id]':order.id,'metadata[app]':'auratango','metadata[environment]':service.live?'live':'sandbox','line_items[0][quantity]':'1','line_items[0][price_data][currency]':'pln','line_items[0][price_data][unit_amount]':String(amount),'line_items[0][price_data][product_data][name]':`AuraTango · ${order.kind} · ${order.sessions} class(es) · ${order.people} person(s)`,'success_url':origin+'/stripe-return.html?session_id={CHECKOUT_SESSION_ID}','cancel_url':origin+'/stripe-return.html?cancelled=1'});
  const session=await service.stripe('checkout/sessions',{body:form,idempotency:'auratango-'+service.paymentMode+'-checkout/'+order.id});
  await service.rpc('website_attach_stripe_session',{p_id:order.id,p_session:session});
  if(!session.url||new URL(session.url).hostname!=='checkout.stripe.com')throw Error('Invalid checkout destination');
  return send(200,{saved:true,url:session.url,total:order.total});
 }catch(error){if(preparedOrder&&!preparedOrder.session_id)await service.rpc('website_release_stripe_draft',{p_id:preparedOrder.id}).catch(()=>{});return send([400,403,409,429].includes(error.status)?error.status:503,{message:error.message||'Unable to open checkout. Please retry.',...(error.code?{code:error.code}:{})});}
};}
export default createHandler();

