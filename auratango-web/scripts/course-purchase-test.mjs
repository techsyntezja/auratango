import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync('dist/site-runtime-2.js','utf8');
const packages={one:{name:'First Embrace',months:1,lessons:4,description:'First'},three:{name:'Finding the Flow',months:3,lessons:12,description:'Flow'},six:{name:'Your Tango Voice',months:6,lessons:24,description:'Voice'}};
let opened;
const context={GROUP_PACKAGES:packages,L:en=>en,q:value=>value,courseIntroduction:()=>'',courseBloom:()=>'',vatPriceNote:()=>'',packageHighlight:()=>'',packageRibbon:()=>'',packageDurationLabel:p=>(p.validityDays??p.months*28)+" days",classCountPhrase:n=>n+' classes',formatPriceAmount:String,groupPackagePrice:()=>260,I:()=>'',openTimetableTrial:(...args)=>opened=args};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('function courseCard('),source.indexOf('function updateCourseTotal(')),context);
vm.runInContext(source.slice(source.indexOf('function chooseSelectedCoursePackage('),source.indexOf('function ladiesPackageCard(')),context);
for(const [offer,party]of [['partnered','solo'],['partnered','couple'],['ladies','solo']]){
 const html=context.courseCard(offer,party);
 const shared=context.courseCard(offer,party,true);
 assert(!shared.includes('<form'));assert(!shared.includes('type="submit"'));
 assert(shared.includes('data-course-offer="'+offer+'"'));assert(shared.includes('data-course-party="'+party+'"'));
 assert.equal((html.match(/type="submit"/g)||[]).length,1);
 assert.equal((html.match(/type="radio" name="package"/g)||[]).length,3);
 assert(!html.includes('selectPackageForPurchase'));
 for(const id of Object.keys(packages)){
  const form={reportValidity:()=>true,elements:{package:{value:id}}};
  context.chooseCoursePackage({preventDefault(){},currentTarget:form},offer,party);
  assert.deepEqual(opened,[offer,id,party]);
  opened=null;context.chooseSelectedCoursePackage({preventDefault(){},currentTarget:{reportValidity:()=>true,querySelector:()=>({value:id,dataset:{courseOffer:offer,courseParty:party}})}});assert.deepEqual(opened,[offer,id,party]);
 }
 opened=null;
 context.chooseCoursePackage({preventDefault(){},currentTarget:{reportValidity:()=>false}},offer,party);
 assert.equal(opened,null);
}
assert(source.includes('form class="course-selection"'));
console.log('PASS: one purchase action per customer option; every selected package reaches checkout unchanged; no selection cannot submit.');
