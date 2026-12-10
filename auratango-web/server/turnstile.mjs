export const turnstileEnabled=env=>env.TURNSTILE_ENABLED==='true';
export async function verifyTurnstile({req,token,action,env,fetcher=fetch}){
 if(!turnstileEnabled(env)||!action)return;
 if(!env.TURNSTILE_SECRET_KEY||!env.TURNSTILE_SITE_KEY)throw Object.assign(Error('Security verification is temporarily unavailable.'),{status:503});
 if(typeof token!=='string'||!token||token.length>2048)throw Object.assign(Error('Please complete the security verification and try again.'),{status:403});
 let response,result;
 try{
  response=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(10000)});
  result=await response.json();
 }catch{throw Object.assign(Error('Security verification is unavailable. Please retry.'),{status:503});}
 const hostname=new URL('https://'+req.headers.host).hostname;
 const allowed=(env.TURNSTILE_ALLOWED_HOSTNAMES||hostname).split(',').map(s=>s.trim());
 if(!response.ok||!result.success||result.action!==action||!allowed.includes(result.hostname))throw Object.assign(Error('Security verification failed or expired. Please try again.'),{status:403});
}
