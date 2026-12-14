import assert from 'node:assert/strict';
import {renderEmail,defaultEmailTemplates} from '../dist/email-templates.js';
const data={name:'Synthetic guest',email:'guest@example.invalid',phone:'+48123456789',offer:'partnered',months:3,sessions:12,participants:2,date:'2026-12-19',time:'16:15',studio:'Solec · ul. Solec 38, Warszawa',teacher:'Rick Daniel',base_price:'1320 PLN',discount:'− 120 PLN',amount:'1200 PLN',reference:'AT-EXAMPLE',payment_status:'due_at_venue',valid_from:'2026-12-19',valid_through:'2027-03-12'};
for(const language of ['en','pl','ru','uk'])for(const kind of ['request','booking']){
 const template=defaultEmailTemplates.find(t=>t.language===language&&t.kind===kind);const email=renderEmail(template,data);
 for(const value of ['guest@example.invalid','+48123456789','Finding the Flow','12','2','2026-12-19','16:15','Solec','Rick Daniel','1320 PLN','120 PLN','1200 PLN','AT-EXAMPLE','2027-03-12']){assert(email.html.includes(value),value);assert(email.text.includes(value),value);}
 assert(email.html.includes('alt="AuraTango"'));assert(!email.text.includes('undefined'));
}
const t=defaultEmailTemplates.find(t=>t.language==='en'&&t.kind==='request');
const contact=renderEmail(t,{name:'Synthetic organiser',class:'Event invitation',is_contact:true,preferences:'My event <script>bad</script>',email:'organiser@example.invalid'});
assert(contact.text.includes('My event'));assert(!contact.text.includes('Pay your teacher'));assert(contact.html.includes('&lt;script&gt;'));
assert(renderEmail(t,{name:'Guest',class:'Trial class request'}).text.includes('To be confirmed'));
console.log('PASS: complete request/booking summaries in HTML and plain text in four languages; venue payment, validity, unknown details, contact messages and escaping.');
