import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const migration=fs.readFileSync('dist/contact-storage-migration.js','utf8');
const crm=fs.readFileSync('dist/public-crm.js','utf8');
const store=()=>{const values=new Map();return {get length(){return values.size},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k),values};};
for(const upgrade of [false,true]){
 const localStorage=store(),sessionStorage=store();
 localStorage.setItem('auratango-display-v1',JSON.stringify({type:'large',motion:'reduced'}));
 const old={version:1,lang:'pl',orders:[{id:'purchase'}],...(upgrade?{contactRequests:[{name:'Synthetic Test',email:'synthetic@example.invalid',phone:'+48123456789',message:'Synthetic private message'}]}:{})};
 for(const storage of [localStorage,sessionStorage])storage.setItem('auratango-community-review-v1',JSON.stringify(old));
 for(const storage of [localStorage,sessionStorage]){storage.setItem('aura-profile-photo:previous-user','data:image/jpeg;base64,synthetic-photo-bytes');storage.setItem('aura-profile-photo:current-user','data:image/jpeg;base64,current-photo-bytes');}
 const window={localStorage,sessionStorage,AURA_CONFIG:{supabaseUrl:'fixture',supabaseKey:'fixture'}};
 const rows=new Map();let ok=true,resets=0;
 const ctx={window,V:JSON.parse(JSON.stringify(old)),saveV(){localStorage.setItem('auratango-community-review-v1',JSON.stringify(ctx.V))},formModalHistory:['cached form'],FormData:class{*[Symbol.iterator](){yield ['name','Synthetic Test'];yield ['email','synthetic@example.invalid'];yield ['phone','+48123456789'];yield ['message','Synthetic private message'];}},crypto:{randomUUID:()=> 'opaque-fixture-reference'},document:{documentElement:{lang:'pl'}},fetch:async(url,options)=>{const data=JSON.parse(options.body).data;if(ok)rows.set(data.submission_id,data);return {ok,json:async()=>({saved:ok})};}};
 vm.createContext(ctx);vm.runInContext(migration,ctx);vm.runInContext(crm,ctx);
 const form={dataset:{},reset(){resets++}};
 ok=false;await assert.rejects(window.persistContactRequest(form,'cooperation'));assert.equal(resets,0);const retryId=form.dataset.submissionId;
 ok=true;await window.persistContactRequest(form,'cooperation');assert.equal(rows.size,1);assert.equal(rows.get(retryId).message,'Synthetic private message');assert.equal(resets,1);assert.equal(ctx.formModalHistory.length,0);assert.equal(window.lastContactReceipt.reference,retryId);
 // Reopening the browser creates a new page context with the same durable storage.
 const reopened={window:{localStorage,sessionStorage}};vm.runInNewContext(migration,reopened);assert.equal(reopened.window.lastContactReceipt,undefined);
 for(const storage of [localStorage,sessionStorage]){const saved=JSON.parse(storage.getItem('auratango-community-review-v1'));assert.equal(saved.contactRequests,undefined);assert.equal(saved.lang,'pl');assert.equal(saved.orders,undefined);assert.equal(storage.getItem('aura-profile-photo:previous-user'),null);assert.equal(storage.getItem('aura-profile-photo:current-user'),null);assert.doesNotMatch(JSON.stringify([...storage.values.values()]),/Synthetic|synthetic@example|123456789|private message/);}
 assert.deepEqual(JSON.parse(localStorage.getItem('auratango-display-v1')),{type:'large',motion:'reduced'});
}
console.log('PASS: fresh and upgraded storage, preference preservation, legacy/current avatar removal, CRM request retained once, retry ID stable, memory-only confirmation and cleared contact fields.');
