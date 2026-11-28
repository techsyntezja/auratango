export function warsawClassDay(value){
 const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(part=>[part.type,part.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
}
export function scheduleClasses(classes,date=''){
 return classes.filter(item=>!item.cancelled&&(!date||warsawClassDay(item.starts_at)===date)).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
}
export function calendarMonthDays(month,classes=[]){
 const first=new Date(month+'-01T12:00:00Z');if(!/^\d{4}-\d{2}$/.test(month)||!Number.isFinite(first.getTime())||first.toISOString().slice(0,7)!==month)return [];
 const counts=new Map();for(const row of scheduleClasses(classes)){const date=warsawClassDay(row.starts_at);counts.set(date,(counts.get(date)||0)+1);}
 const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
 return [...Array((first.getUTCDay()+6)%7).fill(null),...Array.from({length:last.getUTCDate()},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0');return {date,number:i+1,count:counts.get(date)||0};})];
}
