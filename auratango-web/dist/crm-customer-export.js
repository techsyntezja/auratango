import {groupStudentsByClass} from './crm-student-groups.js?v=1';
// Quote every field, preserve Polish characters and neutralise spreadsheet formulas.
export function customerCsv(rows){
 const cell=value=>{let text=String(value??'');if(/^[\s\uFEFF]*[=+\-@]/.test(text)||/^[\t\r\n]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
 return '\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
export function leadCustomerRows(profiles){return [['Name','Email','Phone','Classes','Booking type','New / continuing','Lead status','Package','Package expires','Expiry status','Follow-up','Source'],...profiles.map(p=>[p.lead.name,p.lead.email,p.lead.phone,p.classes.join(' / ')||p.lead.preference,p.kinds.join(' / '),p.stage,p.lead.status,p.membership?.plan,p.membership?.expires_on,p.expired?'Expired':p.urgent?'Expiring within 7 days':p.renewal?'Renewed':'',p.lead.follow_up,p.lead.source])];}
export function studentCustomerRows(data,students,today){
 const groups=groupStudentsByClass(data,students);
 return [['Name','Email','Phone','Classes','Packages','Package expiry dates','Remaining credits'],...students.map(s=>{const passes=(data.memberships||[]).filter(m=>m.student_id===s.id&&m.starts_on<=today&&m.expires_on>=today);return [s.name,s.email,s.phone,groups.filter(g=>g.students.some(p=>p.id===s.id)).map(g=>g.label).join(' / '),passes.map(m=>m.plan).join(' / '),passes.map(m=>m.plan+': '+m.expires_on).join(' / '),passes.reduce((sum,m)=>sum+Number(m.remaining_sessions||0),0)];})];
}
export function downloadCustomerCsv(rows,filename){
 const url=URL.createObjectURL(new Blob([customerCsv(rows)],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
 link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
