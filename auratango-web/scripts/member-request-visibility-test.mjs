import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const code=fs.readFileSync('dist/site-runtime-2.js','utf8');const start=code.indexOf('function memberGenuineRequests(){'),end=code.indexOf('const browserMemberHome=memberHome;',start);
const ctx={memberAuth:{portal:null},memberNav:()=>[['','Overview'],['requests','My requests'],['purchases','My purchases']],memberRequests:()=> 'old requests',memberHome:()=> 'overview',L:(...v)=>v[0],ESC:String,dateLabel:x=>x,V:{requests:[{id:'other-person'}],contactRequests:[]}};vm.createContext(ctx);vm.runInContext(code.slice(start,end),ctx);
assert.equal(ctx.memberNav().some(([key])=>key==='requests'),false);assert.equal(ctx.memberRequests(),'overview');
ctx.memberAuth.portal={requests:[],checkouts:[]};assert.equal(ctx.memberRequests(),'overview');
ctx.memberAuth.portal={requests:[{id:'checkout',source:'Website checkout'},{id:'linked',source:'Website'}],checkouts:[{lead_id:'linked'}]};assert.equal(ctx.memberNav().some(([key])=>key==='requests'),false);assert.equal(ctx.memberRequests(),'overview');
ctx.memberAuth.portal.requests.push({id:'request',source:'Contact enquiry',status:'New',preference:'A question',created_at:'2026-12-09'});assert.equal(ctx.memberNav().some(([key])=>key==='requests'),true);assert(ctx.memberRequests().includes('Contact enquiry'));assert(!ctx.memberRequests().includes('Website checkout'));
assert(code.includes("else if(p==='studio')body=notFound();"));assert(!code.includes('function studioRequests('));assert(!code.includes('studioShell=function('));
console.log('PASS: empty and checkout-only accounts hide requests; genuine requests show; browser leftovers cannot enable the page; retired studio preview is removed.');
