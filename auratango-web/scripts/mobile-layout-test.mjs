import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync('dist/site-runtime-2.js','utf8');
const code=source.slice(source.indexOf('function packageOffersPage(){'));
const context={L:en=>en,GROUP_PACKAGES:{one:{months:1,name:'First Embrace',lessons:4},three:{months:3,name:'Finding the Flow',lessons:12},six:{months:6,name:'Your Tango Voice',lessons:24}},ESC:String,q:String,formatPriceAmount:n=>String(n),classCountPhrase:n=>n+' classes',groupPackagePrice:()=>260,A:(path,label)=>`<a href="${path}">${label}</a>`};vm.createContext(context);vm.runInContext(code,context);
const html=context.packageOffersPage();assert(html.includes('<h1>'));assert.equal((html.match(/class="stage-duration-card"/g)||[]).length,3);assert(!/rouge-hero|signature-people|home-finder-paths/.test(html));assert(html.includes('choosePackageActivity'));
assert(!source.includes("if(p==='packages')requestAnimationFrame"));
console.log('PASS: package destination contains all three offers and selection actions without homepage sections or delayed auto-scroll.');
const animation=fs.readFileSync('dist/star-carpet.js','utf8');let allocated=false;
const phoneWindow={addEventListener(){}};phoneWindow.parent=phoneWindow;
vm.runInNewContext(animation,{window:phoneWindow,location:{search:''},matchMedia:()=>({matches:true}),MutationObserver:class{observe(){}},document:{getElementById:()=>null,createElement(){allocated=true},querySelector:()=>null}});assert(!allocated);
assert(fs.readFileSync('dist/site-runtime-1.js','utf8').includes("matchMedia('(max-width: 700px)').matches || !document.startViewTransition"));
console.log('PASS: phone navigation bypasses snapshot transitions.');

