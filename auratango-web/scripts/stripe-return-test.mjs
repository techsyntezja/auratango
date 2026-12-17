import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync('dist/class-confirmation.js','utf8')+'\n'+fs.readFileSync('dist/stripe-return.js','utf8');
for(const language of ['en','pl','ru','uk'])for(const status of ['paid','pending','failed']){
 const elements=new Map();const element=id=>elements.get(id)||elements.set(id,{textContent:'',href:id==='account'?'/member/purchases':id==='start'?'/start':'',hidden:false,addEventListener(){},replaceChildren(){},append(){}}).get(id);
 const ctx={navigator:{language},location:{search:'?session_id=cs_test_fixture123456'},URLSearchParams,setTimeout(){},document:{documentElement:{},getElementById:element,createElement:()=>({textContent:''})},fetch:async()=>({ok:true,json:async()=>({status,sandbox:true,total:260,reference:'synthetic'})})};vm.createContext(ctx);await vm.runInContext(source,ctx);
 assert.equal(element('account').href,'/member/purchases');assert(element('account').textContent);
 assert.equal(element('start').href,status==='paid'?'/?intro=skip':'/start');assert(element('start').textContent);
 if(status==='paid')assert.equal(element('retry').hidden,true);
}
console.log('PASS: successful payments offer My purchases and homepage in four languages; unfinished payments keep the class retry destination.');
