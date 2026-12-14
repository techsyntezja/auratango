import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {emailDetails} from '../dist/email-details.js';
const source=fs.readFileSync('dist/site-runtime-2.js','utf8');
const dates=source.slice(source.indexOf('function trialValidityDates('),source.indexOf('\nfunction trialValiditySummary('));
const cards=source.slice(source.indexOf('function serverCheckoutCards('),source.indexOf('\nconst browserMemberPurchases='));
const c={Intl,Date,state:{lang:'en'},memberAuth:{portal:{checkouts:[{purchase_kind:'trial',offer:'partnered',sessions:1,created_at:'2026-12-31T23:30:00Z',starts_on:'2027-01-09',reference:'AT-TEST',total:29,status:'Pending review'}]}},L:x=>x,ESC:String,itemTitle:()=> 'Partnered tango',checkoutCustomerStatus:x=>x,dateLabel:x=>x,studioAddressLink:()=> 'Solec',money:x=>String(x),trialValiditySummary:x=>JSON.stringify(c.trialValidityDates(x))};
vm.createContext(c);vm.runInContext(dates+'\n'+cards,c);
const html=c.serverCheckoutCards();assert(html.includes('Trial class'));assert(html.includes('2027-01-01'));assert(html.includes('2027-01-30'));
for(const language of ['en','pl','ru','uk']){
 const result=emailDetails('request',{offer:'partnered',purchase_kind:'trial',purchased_at:'2026-12-31T23:30:00Z'},language);
 assert(result.text.includes('2027-01-01'));assert(result.text.includes('2027-01-30'));
}
assert(emailDetails('request',{offer:'partnered',purchase_kind:'trial'},'en').text.includes('Trial class'));
console.log('PASS: trial purchase label and 30-day Warsaw validity in member account and all email languages.');
