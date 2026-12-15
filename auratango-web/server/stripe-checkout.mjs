import {dispatchConfirmationEmails} from './confirmation-emails.mjs';
export function stripeServices({env=process.env,fetcher=fetch}={}){
 const key=env.STRIPE_SECRET_KEY?.trim();
 if(!key?.startsWith('sk_test_'))throw Error('Stripe sandbox checkout is not configured');
 if(!env.SUPABASE_SECRET_KEY||!env.SUPABASE_URL)throw Error('Checkout storage is not configured');
 async function rpc(name,data){const r=await fetcher(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:env.SUPABASE_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});const d=await r.json().catch(()=>({}));if(!r.ok){const limited=d.code==='P0001'&&d.message==='Too many requests. Contact the studio.';const error=Error(limited?'Too many unfinished orders for this booking type. Please try again later or contact the studio.':'The order could not be verified. Please retry or contact the studio.');if(limited)error.status=429;throw error;}return d;}
 async function stripe(path,{body,idempotency}={}){const r=await fetcher('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{}),...(idempotency?{'Idempotency-Key':idempotency}:{})},...(body?{body:body.toString()}:{}),signal:AbortSignal.timeout(15000)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error('Stripe checkout is temporarily unavailable. Please retry.');if(d.livemode!==false)throw Error('Only Stripe sandbox is enabled');return d;}
 async function sync(session,eventType){const state=await rpc('website_apply_stripe_session',{p_session:{...session,event_type:eventType||''}});if(state.status==='paid'){await dispatchConfirmationEmails({env,fetcher,entities:[state.id],limit:1,rpc:(action,data)=>rpc('crm_emails',{p_action:action,p_data:data})}).catch(()=>{});}return state;}
 return {rpc,stripe,sync};
}
