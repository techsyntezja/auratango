import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const code=fs.readFileSync(new URL('../dist/site-analytics.js',import.meta.url),'utf8');
function boot({enabled=true,analytics=false,hash='#/',pathname='/',hostname='auratango.example',search=''}={}){
 const sources=[],events={};let choice={essential:true,analytics,savedAt:Date.now()},reloads=0;
 const document={head:{append:el=>sources.push(el.src)},body:{setAttribute(){}},createElement:()=>({}),getElementById:()=>null};
 const window={AURA_ANALYTICS:{enabled,allowedHosts:['auratango.example'],googleAnalyticsId:'G-TEST123',googleTagManagerId:'GTM-TEST123',clarityProjectId:'test123'},addEventListener:(name,fn)=>events[name]=fn};
 const location={protocol:'https:',hostname,origin:'https://'+hostname,pathname,hash,search,reload:()=>reloads++};
 const context={window,document,location,localStorage:{getItem:()=>JSON.stringify(choice)},L:(s)=>s,requestAnimationFrame:fn=>fn(),Date,console};
 Object.assign(context,window);context.window=context;
 vm.runInNewContext(code,context);
 return {sources,window:context,events,location,get reloads(){return reloads;},allow(){choice.analytics=true;events['aura:cookie-consent']();},withdraw(){choice.analytics=false;events['aura:cookie-consent']();}};
}
assert.equal(boot({enabled:false,analytics:true}).sources.length,0,'prelaunch stays off');
assert.equal(boot({analytics:true,hostname:'localhost'}).sources.length,0,'previews stay off');
assert.equal(boot({analytics:true,hash:'#/member/private-id'}).sources.length,0,'private pages stay off');
const site=boot();assert.equal(site.sources.length,0,'no scripts before consent');
site.allow();assert.equal(site.sources.length,3,'three providers load after consent');
site.allow();assert.equal(site.sources.length,3,'no duplicate scripts');
site.withdraw();assert.equal(site.reloads,1,'withdrawal unloads trackers');
console.log('Analytics checks passed: disabled, hostname, private routes, consent, deduplication and withdrawal.');

for(const pathname of ['/member/purchases','/checkout/REQ-test','/enrol/partnered','/backstage','/content-studio.html','/login','/api/request'])assert.equal(boot({analytics:true,hash:'',pathname}).sources.length,0,'No analytics on '+pathname);
const journal=boot({analytics:true,hash:'',pathname:'/journal/article'});assert.equal(journal.window.dataLayer.find(x=>x.event==='aura_page_view').page_location,'https://auratango.example/journal');console.log('PASS: clean private URLs excluded; public analytics paths omit query strings and identifiers.');

assert.equal(boot({analytics:true,search:'?cms=1'}).sources.length,0,'Editor previews stay off');
const clarity=boot({analytics:true});assert.equal(clarity.window.clarity.q[0][1].ad_Storage,'denied');clarity.withdraw();assert.equal(clarity.window.clarity.q.at(-1)[1].analytics_Storage,'denied');
const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');assert(html.indexOf('/site-analytics.js')>html.indexOf('/site-runtime-4.js'),'Consent controls must initialize after legacy cookie functions');

assert.equal(clarity.window['ga-disable-G-TEST123'],true,'Withdrawal disables GA before unloading');
const gaConsent=clarity.window.dataLayer.filter(x=>x[0]==='consent').at(-1);assert.equal(gaConsent[2].analytics_storage,'denied');assert.equal(gaConsent[2].ad_storage,'denied');
