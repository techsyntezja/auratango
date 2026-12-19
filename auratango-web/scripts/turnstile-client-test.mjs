import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {captchaAction} from '../dist/captcha-policy.js';
const source=(await readFile(new URL('../dist/turnstile-client.js',import.meta.url),'utf8')).replace(/^import .*captcha-policy[^\n]*\n/,'').replace('export async function protectedFetch','async function protectedFetch');
async function fixture({enabled=true,mode='success'}={}){
 const calls=[],renders=[],removed=[];let focusRestored=0,token=0;
 const previous={isConnected:true,focus(){focusRestored++;}};
 const document={activeElement:previous,head:{append(){}},body:{append(){}},createElement(){
  const listeners={},button={},widget={};return {setAttribute(){},append(){},querySelector(s){return s==='button'?button:widget;},addEventListener(n,fn){listeners[n]=fn;},showModal(){if(mode==='cancel')queueMicrotask(()=>listeners.cancel({preventDefault(){}}));},close(){},remove(){},button};
 }};
 const window={fetch:async(url,options)=>{calls.push({url,options});if(url==='/api/captcha')return Response.json({enabled,siteKey:'test-key'});return Response.json({saved:true});},turnstile:{render(node,options){renders.push(options);queueMicrotask(()=>{if(mode==='success')options.callback('fresh-'+(++token));else if(mode==='expire')options['expired-callback']();});return renders.length;},remove(id){removed.push(id);}}};
 const context=vm.createContext({window,document,location:{href:'https://school.example/',origin:'https://school.example'},URL,Response,captchaAction,setTimeout,clearTimeout,console});vm.runInContext(source,context);
 delete window.auraProtectedFetch; // Staff modules must work without the optional global loader.
 return {send:(body={kind:'trial'},path='/api/request')=>context.protectedFetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),calls,renders,removed,get focusRestored(){return focusRestored;}};
}
let f=await fixture();const responses=await Promise.all([f.send(),f.send()]);assert(responses.every(r=>r.ok));assert.equal(f.renders.length,2);assert.equal(f.removed.length,2);assert.equal(f.focusRestored,2);const submissions=f.calls.filter(c=>c.url==='/api/request');assert.equal(JSON.parse(submissions[0].options.body).captchaToken,'fresh-1');assert.equal(JSON.parse(submissions[1].options.body).captchaToken,'fresh-2');assert.equal(f.calls.filter(c=>c.url==='/api/captcha').length,1);
for(const mode of ['expire','cancel']){f=await fixture({mode});assert.equal((await f.send()).status,403);assert.equal(f.calls.filter(c=>c.url==='/api/request').length,0);assert.equal(f.focusRestored,1);}
f=await fixture({enabled:false});assert((await f.send()).ok);assert.equal(f.renders.length,0);
f=await fixture();assert((await f.send({action:'logout'},'/api/member')).ok);assert.equal(f.renders.length,0);assert.equal(f.calls.length,1);
f=await fixture();assert((await f.send({action:'capacity_list'},'/api/crm')).ok);assert.equal(f.renders.length,0);assert.equal(f.calls.length,1);
f=await fixture();assert((await f.send({action:'login'},'/api/crm')).ok);for(const action of ['teacher_save','class_save','package_save','capacity_override_save','studio_request'])assert((await f.send({action,payload:{method:'PATCH'}},'/api/crm')).ok);assert.equal(f.renders.length,1,'staff edits must not reopen CAPTCHA after sign-in');
console.log('PASS: fresh per-submission tokens, serialized challenges, cleanup/focus restore, cancellation and expiration prevent submission, disabled configuration and logout do not challenge.');
