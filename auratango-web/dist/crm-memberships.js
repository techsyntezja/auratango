// Renewal defaults are suggestions only; an administrator must review and save.
import {shiftDay} from './crm-analytics.js';
export function membershipRenewalDefaults(memberships,studentId,today){
 const previous=memberships.filter(m=>m.student_id===studentId).slice().sort((a,b)=>String(b.created_at||b.starts_on).localeCompare(String(a.created_at||a.starts_on))||String(b.expires_on).localeCompare(String(a.expires_on)))[0];
 if(!previous)return {plan:'',starts_on:today,expires_on:'',total_sessions:4,remaining_sessions:4,previous:null};
 const duration=Math.round((Date.parse(previous.expires_on+'T12:00:00Z')-Date.parse(previous.starts_on+'T12:00:00Z'))/86400000)+1;
 const starts_on=previous.expires_on>=today?shiftDay(previous.expires_on,1):today;
 const sessions=Number(previous.total_sessions)||4;
 return {plan:previous.plan,starts_on,expires_on:shiftDay(starts_on,Number.isFinite(duration)&&duration>0?duration-1:27),total_sessions:sessions,remaining_sessions:sessions,previous};
}
