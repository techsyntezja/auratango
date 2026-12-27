import assert from 'node:assert/strict';
import {customerCsv,leadCustomerRows,studentCustomerRows} from '../dist/crm-customer-export.js';
const csv=customerCsv([['Name','Phone'],['Łucja; "Example"','+48123456789'],['=HYPERLINK("unsafe")','\t=1+1']]);
assert(csv.startsWith('\uFEFF'));assert(csv.includes('"Łucja; ""Example"""'));assert(csv.includes('"\'+48123456789"'));assert(csv.includes('"\'=HYPERLINK'));assert(csv.includes('"\'\t=1+1"'));
const profile={lead:{name:'Example',email:'one@example.invalid'},classes:['Ladies’ Solo'],kinds:['trial'],stage:'new',urgent:true,membership:{plan:'Four classes',expires_on:'2027-01-27'}};
const rows=leadCustomerRows([profile]);assert.equal(rows.length,2);assert.equal(rows[1][3],'Ladies’ Solo');assert.equal(rows[1][9],'Expiring within 7 days');assert.equal(leadCustomerRows([]).length,1);
const student={id:'one',name:'Student',group_name:'Partner groups'},other={id:'two',name:'Excluded'};const data={students:[student,other],memberships:[{student_id:'one',plan:'Package',starts_on:'2027-01-01',expires_on:'2027-02-01',remaining_sessions:3},{student_id:'one',plan:'Old',starts_on:'2026-01-01',expires_on:'2026-02-01',remaining_sessions:4}]};
const exported=studentCustomerRows(data,[student],'2027-01-20');assert.equal(exported.length,2,'exports only supplied filtered students');assert.equal(exported[1][3],'Partner groups');assert.equal(exported[1][4],'Package');assert.equal(exported[1][6],3);
console.log('PASS: filtered customer exports, class/package details, Polish characters, CSV escaping and spreadsheet formula protection.');
