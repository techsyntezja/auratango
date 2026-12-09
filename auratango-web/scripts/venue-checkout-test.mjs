import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
let language=0,originalCalled=false,navigated='';
const context={L:(...v)=>v[language],ESC:s=>String(s).replaceAll('<','&lt;'),I:()=>'',A:()=>'',money:n=>n+' PLN',itemTitle:()=> 'Partner groups',dateLabel:d=>d,studioAddressLink:s=>s,memberAuth:{user:null},U:{},V:{orders:[{id:'saved',total:260,target:'partnered',paymentMode:'at_venue'}],requests:[]},state:{member:false},GROUP_PACKAGES:{one:{name:'First Embrace'}},packageClientSummary:()=>'<p>Details</p>',packageDiscountControls:()=>'<input aria-label="Discount">',packagePriceBreakdown:()=>'<p>260 PLN</p>',renderTrialJourney(){},receiptPage(){originalCalled=true;return 'old';},clearTimeout(){},closeModal(){},saveV(){},navigate:s=>navigated=s,packageSuccessTimer:null};
vm.createContext(context);vm.runInContext(fs.readFileSync('dist/venue-checkout.js','utf8'),context);
for(language=0;language<4;language++){
 const review=context.packagePaymentPage({id:'request',registrationType:'one',quote:{price:260}});
 assert(review.includes('260 PLN'));assert(review.includes('venue-payment-summary'));assert(review.includes('0 PLN'));assert(!/BLIK|Apple Pay|f-outcome|payment-countdown/.test(review));
 const receipt=context.receiptPage('saved');assert(receipt.includes('260 PLN'));assert(!/demo|preview|charged/.test(receipt));assert(!originalCalled);
 const privateReview=context.privatePaymentPage({id:'private',directPrivate:true,quote:{price:200,teacher:'Anna',date:'2026-12-12',time:'12:00'}});assert(privateReview.includes('200 PLN'));assert(privateReview.includes('venue-payment-summary'));assert(privateReview.includes('0 PLN'));
}
context.showPostPaymentChoice('saved');assert.equal(navigated,'/receipt/saved');assert.equal(context.state.member,false);
assert.equal(context.packagePaymentTimer({}), '');assert(context.paymentTimeRemaining(0)>0);
console.log('PASS: four-language venue order reviews and confirmations, private review, no gateway or countdown, guest-safe navigation.');

language=0;for(const price of [29,58,200,234,260,1320]){const panel=context.venuePaymentSummary(price);assert(panel.includes('Pay your instructor in person when you attend.'));assert(panel.includes('0 PLN'));assert(panel.includes(price+' PLN'));}
console.log('PASS: zero due now and correct studio amounts for solo/couple trials, private lessons and discounted packages.');
