const email=v=>String(v||'').trim().toLowerCase();
const offerLabel=w=>w.offer==='ladies'?'Ladies’ Solo':w.offer==='private'?'Private classes'+(w.teacher?' · '+w.teacher:''):'Partner groups';
const isTrial=m=>/trial|próbn/i.test(m.plan||'');
// Read-only summaries: enquiries retain their individual records and actions.
export function leadOverview(data,leads,today){
 const students=data.students||[],orders=data.website_checkouts||[],bookings=data.bookings||[],classes=new Map((data.classes||[]).map(c=>[c.id,c]));
 return leads.map(lead=>{
  const matches=students.filter(s=>email(lead.email)&&email(s.email)===email(lead.email));
  const student=students.find(s=>s.id===lead.student_id)||(matches.length===1?matches[0]:null);
  const ownOrders=orders.filter(w=>w.lead_id===lead.id&&w.status!=='Declined');
  const ownBookings=bookings.filter(b=>b.lead_id===lead.id&&b.status==='Booked'&&!classes.get(b.class_id)?.cancelled);
  const labels=new Set(ownBookings.map(b=>classes.get(b.class_id)?.group_name).filter(Boolean));
  if(!labels.size)ownOrders.forEach(w=>labels.add(offerLabel(w)));
  if(!labels.size){const preference=String(lead.preference||'');if(/private|prywat|indywidual|индивидуал|індивідуал/i.test(preference))labels.add('Private classes'+(/rick/i.test(preference)?' · Rick':/anna/i.test(preference)?' · Anna':''));else if(/ladies|solo|solowe/i.test(preference))labels.add('Ladies’ Solo');else if(/partner|couple|parach|pary|парн/i.test(preference))labels.add('Partner groups');}
  if(!labels.size&&student?.group_name)labels.add(student.group_name);
  const memberships=(data.memberships||[]).filter(m=>student&&m.student_id===student.id);
  const current=memberships.filter(m=>m.starts_on<=today).sort((a,b)=>b.expires_on.localeCompare(a.expires_on));
  const scope=m=>{const w=orders.find(w=>w.membership_id===m.id);return w?w.offer+(w.offer==='private'?'|'+(w.teacher||''):''):m.plan;};
  const latest=new Map();for(const m of current.filter(m=>!isTrial(m)))if(!latest.has(scope(m)))latest.set(scope(m),m);
  const packages=[...latest.values()].sort((a,b)=>a.expires_on.localeCompare(b.expires_on));
  // A paid renewal covering the old end date suppresses the old expiry warning.
  const hasRenewal=old=>memberships.some(m=>!isTrial(m)&&m.id!==old.id&&scope(m)===scope(old)&&m.starts_on>today&&m.starts_on<=new Date(Date.parse(old.expires_on+'T12:00:00Z')+86400000).toISOString().slice(0,10)&&m.expires_on>old.expires_on);
  const membership=packages.find(m=>!hasRenewal(m))||packages[0]||null;
  const renewal=membership&&hasRenewal(membership);
  const days=membership?Math.round((Date.parse(membership.expires_on+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000):null;
  const urgent=!!membership&&!renewal&&days>=0&&days<=7,expired=!!membership&&!renewal&&days<0;
  const paidBefore=orders.some(w=>w.status!=='Declined'&&(w.status==='Confirmed by staff'||w.payment_status==='paid')&&((student&&w.student_id===student.id)||(email(lead.email)&&email(w.email)===email(lead.email)))&&w.lead_id!==lead.id&&w.created_at&&lead.created_at&&w.created_at<lead.created_at);
  const attendedBefore=bookings.some(b=>b.attendance==='Present'&&student&&b.student_id===student.id&&classes.get(b.class_id)?.starts_at<lead.created_at);
  const kinds=new Set(ownOrders.map(w=>w.purchase_kind==='trial'?'trial':w.purchase_kind==='package'?'package':'private'));
  if(!kinds.size){if(ownBookings.some(b=>!b.membership_id)||/trial/i.test(lead.source||''))kinds.add('trial');else if(current[0])kinds.add(isTrial(current[0])?'trial':'package');else kinds.add('enquiry');}
  return {lead,classes:[...labels].sort(),kinds:[...kinds],stage:paidBefore||attendedBefore?'continuing':'new',membership,urgent,expired,days,renewal:!!renewal};
 });
}
