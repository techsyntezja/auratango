import assert from 'node:assert/strict';
import {membershipRenewalDefaults as defaults} from '../dist/crm-memberships.js';
const previous={student_id:'one',plan:'Finding the Flow',starts_on:'2026-11-01',expires_on:'2027-01-23',total_sessions:12,remaining_sessions:2,created_at:'2026-10-20T12:00:00Z'};
let result=defaults([previous], 'one','2026-11-28');assert.equal(result.plan,'Finding the Flow');assert.equal(result.starts_on,'2027-01-24');assert.equal(result.expires_on,'2027-04-17');assert.equal(result.remaining_sessions,12);assert.equal(previous.remaining_sessions,2);
result=defaults([previous], 'one','2027-02-01');assert.equal(result.starts_on,'2027-02-01');assert.equal(result.expires_on,'2027-04-25');
assert.equal(defaults([previous], 'two','2026-11-28').plan,'');assert.equal(defaults([], 'one','2026-11-28').expires_on,'');
const newer={...previous,plan:'Your Tango Voice',total_sessions:24,created_at:'2026-11-25T12:00:00Z'};assert.equal(defaults([previous,newer], 'one','2026-11-28').total_sessions,24);
console.log('PASS: previous package renewal, full session allowance, inclusive duration, expiry boundary, latest purchase and per-student isolation.');
