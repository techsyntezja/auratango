import {captchaAction} from './captcha-policy.js?v=package-catalog-1';
let configuration,loading,queue=Promise.resolve();
const nativeFetch=window.fetch.bind(window);
function load(){
 if(window.turnstile)return Promise.resolve();
 if(loading)return loading;
 loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
  const timer=setTimeout(()=>{script.remove();loading=null;reject(Error('Security verification could not load. Please retry.'));},15000);
  script.onload=()=>{clearTimeout(timer);resolve();};script.onerror=()=>{clearTimeout(timer);script.remove();loading=null;reject(Error('Security verification could not load. Please retry.'));};document.head.append(script);
 });return loading;
}
async function challenge(siteKey,action){
 await load();
 return new Promise((resolve,reject)=>{
  const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='aura-captcha';
  dialog.setAttribute('aria-labelledby','aura-captcha-title');
  dialog.innerHTML='<h2 id="aura-captcha-title">Security verification</h2><p>Please confirm you’re human to continue.</p><div data-widget></div><button type="button">Cancel</button>';
  const style=document.createElement('style');style.textContent='.aura-captcha{box-sizing:border-box;width:min(360px,calc(100% - 24px));padding:20px;border:1px solid #af7b87;border-radius:20px;background:#fff5eb;color:#351521;z-index:2147483647}.aura-captcha::backdrop{background:#180b15cc}.aura-captcha h2{font-size:22px;margin:0 0 12px}.aura-captcha p{font-size:16px}.aura-captcha button{margin-top:16px;padding:12px 20px;background:#74182c;color:white;border:0;border-radius:10px}.aura-captcha [data-widget]{min-height:65px}';dialog.append(style);
  let widget,done=false;const timer=setTimeout(()=>finish(null,'Security verification timed out. Please retry.'),120000);
  function finish(token,error){if(done)return;done=true;clearTimeout(timer);if(widget!==undefined)window.turnstile.remove(widget);dialog.close();dialog.remove();if(previous?.isConnected)previous.focus();error?reject(Error(error)):resolve(token);}
  dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null,'Verification cancelled. Your form has not been submitted.');});dialog.querySelector('button').onclick=()=>finish(null,'Verification cancelled. Your form has not been submitted.');
  document.body.append(dialog);dialog.showModal();
  try{widget=window.turnstile.render(dialog.querySelector('[data-widget]'),{sitekey:siteKey,action,size:window.innerWidth<380?'compact':'flexible',theme:'light',callback:token=>finish(token),'error-callback':()=>finish(null,'Security verification failed. Please retry.'),'expired-callback':()=>finish(null,'Verification expired. Please retry.'),'timeout-callback':()=>finish(null,'Verification timed out. Please retry.')});}catch{finish(null,'Security verification could not start. Please retry.');}
 });
}
export async function protectedFetch(input,options={}){
 const url=new URL(input,location.href);let body;
 try{body=JSON.parse(options.body);}catch{return nativeFetch(input,options);}
 const action=url.origin===location.origin&&options.method?.toUpperCase()==='POST'?captchaAction(url.pathname,body):null;
 if(!action)return nativeFetch(input,options);
 try{
  configuration||=nativeFetch('/api/captcha',{cache:'no-store'}).then(async response=>{if(!response.ok)throw Error('Security verification is unavailable.');return response.json();}).catch(error=>{configuration=null;throw error;});
  const config=await configuration;
  if(config.enabled){
   if(!config.siteKey)throw Error('Security verification is temporarily unavailable.');
   const task=queue.then(()=>challenge(config.siteKey,action));queue=task.catch(()=>{});
   body.captchaToken=await task;options={...options,body:JSON.stringify(body)};
  }
  return nativeFetch(input,options);
 }catch(error){return Response.json({message:error.message},{status:403});}
}
window.auraProtectedFetch=protectedFetch;
