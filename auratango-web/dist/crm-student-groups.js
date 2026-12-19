const clean=value=>String(value||'').trim();
const offerForClass=c=>/private/i.test(c.class_type)?'private':/ladies|solo ladies/i.test(c.class_type)?'ladies':'partnered';
const offerLabel=w=>w.offer==='ladies'?'Ladies’ Solo':w.offer==='private'?'Private classes'+(w.teacher?' · '+({rick:'Rick Daniel',anna:'Anna'}[w.teacher]||w.teacher):''):'Partner groups';
export function groupStudentsByClass(data,students=data.students||[]){
 const groups=new Map(),classes=new Map((data.classes||[]).map(c=>[c.id,c])),leads=new Map((data.leads||[]).map(l=>[l.id,l]));
 for(const student of students){
  const chosen=new Map(),bookedOffers=new Set();
  const add=label=>{label=clean(label);if(label)chosen.set(label.toLocaleLowerCase(),label);};
  for(const b of data.bookings||[]){
   if(b.status!=='Booked'||(b.student_id!==student.id&&leads.get(b.lead_id)?.student_id!==student.id))continue;
   const c=classes.get(b.class_id);if(!c||c.cancelled)continue;
   const offer=offerForClass(c);bookedOffers.add(offer);
   let name=clean(c.group_name)||clean(c.class_type);
   if(offer==='private'&&clean(c.instructor)&&!name.toLowerCase().includes(clean(c.instructor).toLowerCase()))name+=' · '+clean(c.instructor);
   add(name);
  }
  for(const w of data.website_checkouts||[]){
   if(w.student_id!==student.id||w.status==='Declined'||!['partnered','ladies','private'].includes(w.offer)||bookedOffers.has(w.offer))continue;
   if(w.status==='Confirmed by staff'||w.payment_status==='paid')add(offerLabel(w));
  }
  if(!chosen.size)add(student.group_name);
  if(!chosen.size)chosen.set('unassigned','No class assigned');
  for(const [key,label]of chosen){if(!groups.has(key))groups.set(key,{key,label,students:[]});groups.get(key).students.push(student);}
 }
 return [...groups.values()].sort((a,b)=>(a.key==='unassigned')-(b.key==='unassigned')||a.label.localeCompare(b.label)).map(g=>({...g,students:g.students.slice().sort((a,b)=>clean(a.name).localeCompare(clean(b.name)))}));
}
