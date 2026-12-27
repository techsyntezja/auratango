process.on('uncaughtException',e=>{console.error(e.message,e.where||'',e.position||'',e.query?.slice(Math.max(0,Number(e.position)-100),Number(e.position)+100)||'');process.exit(1)});
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {participantCounts,classGroupParticipants} from '../dist/class-participants.js';
const {PGlite}=await import('@electric-sql/pglite').catch(()=>import('../tmp/package-booking-test/package/dist/index.js'));
// PGlite is test-only; install with npm install --no-save @electric-sql/pglite.
const db=new PGlite();
await db.exec(`create role service_role;create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table public.cms_admins(user_id uuid);
`);
const crm=await fs.readFile('supabase/crm.sql','utf8');await db.exec(crm.slice(0,crm.indexOf('alter table school_crm.students enable'))||'');
const integration=await fs.readFile('supabase/website-crm-integration.sql','utf8');
await db.exec(`alter table school_crm.classes add published boolean default true,add generated_from_website boolean default false;alter table school_crm.bookings add seats integer default 1;alter table school_crm.leads add email_language text default 'en';`);
await db.exec(integration.slice(integration.indexOf('create table school_crm.website_checkouts'),integration.indexOf('create index website_checkouts_email')));
await db.exec(`alter table school_crm.website_checkouts add stripe_session_id text,add payment_status text default 'paid',add preferred_schedule_selected boolean default true;create table school_crm.customer_profiles(user_id uuid primary key,photo text,updated_at timestamptz default now());
create function public.crm_staff(text,jsonb) returns jsonb language sql as $$select '{}'::jsonb$$;`);
await db.exec(await fs.readFile('supabase/member-contact-details.sql','utf8'));
const limits=await fs.readFile('supabase/attendance-limits.sql','utf8');await db.exec(limits.slice(0,limits.indexOf('create function school_crm.enforce_class_attendance')));
const mail=await fs.readFile('supabase/transactional-emails.sql','utf8');await db.exec(mail.slice(0,mail.indexOf('do $migration$')));
const queueStart=mail.indexOf('create or replace function school_crm.queue_confirmation_email');
await db.exec(mail.slice(queueStart,mail.indexOf('create or replace function public.crm_emails')));
await db.exec(`insert into school_crm.email_templates(kind,language,subject,heading,body,button_label,footer) values('booking','en','Booking confirmed','Confirmed','Your class is confirmed','My purchases','AuraTango');`);
await db.exec(await fs.readFile('supabase/member-package-bookings.sql','utf8'));
await db.exec(await fs.readFile('supabase/member-booking-calendar.sql','utf8'));
await db.exec(`create function public.website_checkout_inquiry(jsonb) returns jsonb language sql as $$select '{}'::jsonb$$;create function public.crm_trial_inquiry(jsonb) returns jsonb language sql as $$select '{}'::jsonb$$;`);
await db.exec(await fs.readFile('supabase/class-participant-genders.sql','utf8'));
const user='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',student='20000000-0000-4000-8000-000000000001',lead='30000000-0000-4000-8000-000000000001',membership='40000000-0000-4000-8000-000000000001';
await db.exec(`insert into auth.users values('${user}','test@example.invalid',now()),('${other}','other@example.invalid',now());insert into public.cms_admins values('${user}');select set_config('request.jwt.claim.sub','${user}',false);
insert into school_crm.students(id,name,email) values('${student}','Package test','test@example.invalid');insert into school_crm.leads(id,name,email) values('${lead}','Package test','test@example.invalid');
insert into school_crm.memberships(id,student_id,plan,starts_on,expires_on,total_sessions,remaining_sessions) values('${membership}','${student}','Package',current_date,current_date+180,24,24);
insert into school_crm.website_checkouts(id,lead_id,reference,email,name,offer,purchase_kind,party,months,sessions,starts_on,studio,base_price,total,status,student_id,membership_id,preferred_schedule_selected) values(gen_random_uuid(),'${lead}','TEST','test@example.invalid','Package test','partnered','package','couple',6,24,current_date,'goclaw',2640,2640,'Confirmed by staff','${student}','${membership}',false);`);
const call=async(action,payload={})=>(await db.query('select public.member_portal($1,$2::jsonb) result',[action,JSON.stringify(payload)])).rows[0].result;
const balance=async()=>Number((await db.query('select remaining_sessions from school_crm.memberships where id=$1',[membership])).rows[0].remaining_sessions);
let offered=await call('package_slots',{membership_id:membership});assert(offered.slots.length>100,'all package dates, not only next eight weeks');
const choices=offered.slots.filter(s=>s.studio==='solec'&&s.time==='15:00'&&s.bookable&&new Date(s.date+'T15:00:00Z')>Date.now()+172800000).slice(0,3).map(({date,time,studio})=>({date,time,studio}));assert.equal(choices.length,3);
// Exercise a single real couple reservation and cancellation in isolation.
await db.exec('begin');
await db.query("update school_crm.website_checkouts set participant_genders='[\"male\",\"female\"]' where membership_id=$1",[membership]);
const snapshot=async()=>{const result={};for(const table of ['leads','students','classes','bookings','memberships','history','website_checkouts'])result[table]=(await db.query('select * from school_crm.'+table)).rows;return result;};
const genderCounts=data=>({leads:classGroupParticipants(data,'Partner groups'),roster:participantCounts(data.bookings)});
assert.deepEqual(genderCounts(await snapshot()),{leads:{men:0,women:0,unspecified:0,total:0},roster:{men:0,women:0,unspecified:0,total:0}});
const couple=await call('package_book',{membership_id:membership,request_id:crypto.randomUUID(),slots:[choices[0]]});
const beforeCancel=await snapshot();assert.deepEqual(genderCounts(beforeCancel),{leads:{men:1,women:1,unspecified:0,total:2},roster:{men:1,women:1,unspecified:0,total:2}});
assert.equal(await balance(),23);const cancelledCouple=await call('package_cancel',{booking_id:couple.booking_ids[0]});assert.equal(cancelledCouple.refunded,true);assert.equal(await balance(),24);
const afterCancel=await snapshot();assert.deepEqual(genderCounts(afterCancel),{leads:{men:0,women:0,unspecified:0,total:0},roster:{men:0,women:0,unspecified:0,total:0}});
await call('package_cancel',{booking_id:couple.booking_ids[0]});assert.deepEqual(genderCounts(await snapshot()),genderCounts(afterCancel),'cancellation retries cannot subtract participants twice');
if(process.env.PARTICIPANT_UI_SNAPSHOTS==='1'){await fs.mkdir('tmp',{recursive:true});await fs.writeFile('tmp/couple-counts-booked.json',JSON.stringify(beforeCancel));await fs.writeFile('tmp/couple-counts-cancelled.json',JSON.stringify(afterCancel));}
console.log('PASS: real couple booking -> Leads 1 man / 1 woman, roster 1 man / 1 woman; cancellation -> both 0 / 0, two places released, package credit restored.');
await db.exec('rollback');
const batch={membership_id:membership,request_id:crypto.randomUUID(),slots:choices};let booked=await call('package_book',batch);assert.equal(booked.booked,3);assert.equal((await call('history')).bookings.length,3);assert.equal(await balance(),21);
assert.deepEqual(await call('package_book',batch),booked);assert.equal(await balance(),21,'retry does not debit twice');
assert.equal((await db.query('select sum(seats)::int n from school_crm.bookings')).rows[0].n,6,'couple reserves two places');
assert.equal((await db.query("select count(*)::int n from school_crm.email_outbox where kind='booking' and status='pending'")).rows[0].n,3,'each booking queues confirmation email');
await assert.rejects(call('package_book',{...batch,request_id:crypto.randomUUID()}),/CLASS_UNAVAILABLE|OVERLAPPING/);assert.equal(await balance(),21);
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);await assert.rejects(call('package_slots',{membership_id:membership}),/PACKAGE_NOT_FOUND/);await assert.rejects(call('package_reschedule',{booking_id:booked.booking_ids[0],request_id:crypto.randomUUID(),slot:choices[1]}),/BOOKING_NOT_FOUND/);await assert.rejects(call('package_cancel',{booking_id:booked.booking_ids[0]}),/BOOKING_NOT_FOUND/);
await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
await db.query("select public.crm_staff('attendance',$1::jsonb)",[JSON.stringify({booking_id:booked.booking_ids[0],attendance:'Present'})]);assert.equal(await balance(),21,'attendance must not debit again');
await db.query("select public.crm_staff('attendance',$1::jsonb)",[JSON.stringify({booking_id:booked.booking_ids[0],attendance:'Pending'})]);assert.equal(await balance(),21,'attendance reversal must not refund reserved class');
let cancel=await call('package_cancel',{booking_id:booked.booking_ids[0]});assert.equal(cancel.refunded,true);assert.equal(await balance(),22);await call('package_cancel',{booking_id:booked.booking_ids[0]});assert.equal(await balance(),22);
// Rebook a released place with a fresh operation ID.
await call('package_book',{membership_id:membership,request_id:crypto.randomUUID(),slots:[choices[0]]});assert.equal(await balance(),21);
// Late cancellation releases the place but keeps the class spent.
await db.query('update school_crm.classes set starts_at=now()+interval \'23 hours\',ends_at=now()+interval \'24 hours\' where id=(select class_id from school_crm.bookings where id=$1)',[booked.booking_ids[1]]);
const lateOccupancy=async()=>Number((await db.query("select school_crm.slot_occupancy('partnered','solec',(c.starts_at at time zone 'Europe/Warsaw')::date,(c.starts_at at time zone 'Europe/Warsaw')::time) n from school_crm.classes c join school_crm.bookings b on b.class_id=c.id where b.id=$1",[booked.booking_ids[1]])).rows[0].n);
const lateBalance=await balance(),lateSeats=await lateOccupancy();assert.equal(lateSeats,2,'the couple holds two places before cancellation');
cancel=await call('package_cancel',{booking_id:booked.booking_ids[1]});assert.equal(cancel.refunded,false);assert.equal(await balance(),lateBalance,'late cancellation must not return a class');
assert.equal(await lateOccupancy(),lateSeats-2,'late cancellation releases both places in the availability calculation');
const lateHistory=(await call('history')).bookings.find(b=>b.id===booked.booking_ids[1]);assert.equal(lateHistory.status,'Cancelled');assert.equal(lateHistory.package_refunded,false);
const lateRetry=await call('package_cancel',{booking_id:booked.booking_ids[1]});assert.equal(lateRetry.already_cancelled,true);assert.equal(lateRetry.refunded,false);assert.equal(await balance(),lateBalance);assert.equal(await lateOccupancy(),0);
console.log(`PASS: cancellation 23 hours before class releases ${lateSeats} places; balance stays ${lateBalance}; cancellation history and retries preserve no-refund status.`);
// An unavailable selection rolls back the entire batch, including successful earlier inserts.
const more=(await call('package_slots',{membership_id:membership})).slots.filter(s=>s.bookable&&s.studio==='goclaw'&&s.time==='16:15').slice(4,6).map(({date,time,studio})=>({date,time,studio}));
const rescheduleRequest={booking_id:booked.booking_ids[2],request_id:crypto.randomUUID(),slot:more[1]};
const unchanged=await balance();const moved=await call('package_reschedule',rescheduleRequest);assert.equal(await balance(),unchanged);assert.equal(moved.rescheduled_from,booked.booking_ids[2]);assert.deepEqual(await call('package_reschedule',rescheduleRequest),moved);assert.equal(await balance(),unchanged,'rescheduling retry never charges twice');
const oldStatus=(await call('history')).bookings.find(b=>b.id===booked.booking_ids[2]);assert.equal(oldStatus.status,'Cancelled');booked.booking_ids[2]=moved.booking_ids[0];
await assert.rejects(call('package_reschedule',{booking_id:booked.booking_ids[2],request_id:crypto.randomUUID(),slot:{date:'2099-01-01',time:'15:00',studio:'solec'}}),/CLASS_UNAVAILABLE/);assert.equal((await call('history')).bookings.find(b=>b.id===booked.booking_ids[2]).status,'Booked');assert.equal(await balance(),unchanged,'failed move retains original balance');
await db.exec('begin');await db.exec('update school_crm.memberships set remaining_sessions=0');await call('package_reschedule',{booking_id:booked.booking_ids[2],request_id:crypto.randomUUID(),slot:more[0]});assert.equal(await balance(),0,'an exhausted package can move an existing booking');await db.exec('rollback');
await db.exec('begin');await db.query("update school_crm.classes set starts_at=now()+interval '23 hours',ends_at=now()+interval '24 hours' where id=(select class_id from school_crm.bookings where id=$1)",[booked.booking_ids[2]]);await assert.rejects(call('package_reschedule',{booking_id:booked.booking_ids[2],request_id:crypto.randomUUID(),slot:more[0]}),/RESCHEDULE_DEADLINE/);await db.exec('rollback');
const before=await balance();await assert.rejects(call('package_book',{membership_id:membership,request_id:crypto.randomUUID(),slots:[more[0],{date:'2099-01-01',time:'15:00',studio:'solec'}]}),/CLASS_UNAVAILABLE/);assert.equal(await balance(),before);
await db.exec("update school_crm.memberships set remaining_sessions=0");await assert.rejects(call('package_book',{membership_id:membership,request_id:crypto.randomUUID(),slots:[more[0]]}),/NO_CLASSES_LEFT/);
// Exactly 24 hours qualifies; the same cancellation can never refund twice.
await db.exec('begin');
await db.query("update school_crm.classes set starts_at=now()+interval '24 hours',ends_at=now()+interval '25 hours' where id=(select class_id from school_crm.bookings where id=$1)",[booked.booking_ids[2]]);
assert.equal((await call('package_cancel',{booking_id:booked.booking_ids[2]})).refunded,true);
await db.exec('rollback');
await db.exec('update school_crm.memberships set remaining_sessions=10');
const free=(await call('package_slots',{membership_id:membership})).slots.find(s=>s.bookable&&s.studio==='solec'&&s.time==='17:30');
await db.query("insert into school_crm.attendance_overrides values('partnered','solec',$1,'17:30',1)",[free.date]);
const closed=(await call('package_slots',{membership_id:membership})).slots.find(s=>s.date===free.date&&s.time===free.time&&s.studio===free.studio);assert.equal(closed.bookable,false,'a couple cannot use the last single place');await assert.rejects(call('package_reschedule',{booking_id:booked.booking_ids[2],request_id:crypto.randomUUID(),slot:{date:free.date,time:free.time,studio:free.studio}}),/CLASS_UNAVAILABLE/);assert.equal((await call('history')).bookings.find(b=>b.id===booked.booking_ids[2]).status,'Booked');
await assert.rejects(call('package_book',{membership_id:membership,request_id:crypto.randomUUID(),slots:[{date:free.date,time:free.time,studio:free.studio}]}),/CLASS_UNAVAILABLE/);assert.equal(await balance(),10);
const futureBooking=(await db.query("select b.id,b.class_id from school_crm.bookings b join school_crm.classes c on c.id=b.class_id where b.status='Booked' and c.starts_at>now()+interval '48 hours' limit 1")).rows[0];
if(futureBooking){const count=await balance();await db.query('update school_crm.classes set cancelled=true where id=$1',[futureBooking.class_id]);assert.equal(await balance(),count+1,'studio cancellation returns the package class');}
await db.exec("update school_crm.memberships set starts_on=current_date-100,expires_on=current_date-1");assert.equal((await call('package_slots',{membership_id:membership})).slots.length,0);
// Exercise the real paid-checkout confirmation function with the reservation trigger.
await db.exec("alter table school_crm.website_checkouts drop constraint website_checkouts_payment_mode_check;alter table school_crm.website_checkouts add package_snapshot jsonb,add stripe_paid_at timestamptz,add confirmed_automatically boolean default false,add confirmation_review_reason text,add auto_confirmation_attempted_at timestamptz;");
const automatic=await fs.readFile('supabase/automatic-class-confirmation.sql','utf8');await db.exec(automatic.slice(automatic.indexOf('create function public.website_auto_confirm_checkout'),automatic.indexOf('revoke all on function public.website_auto_confirm_checkout')));
await db.exec(await fs.readFile('supabase/automatic-package-series.sql','utf8'));
const autoLead=crypto.randomUUID(),autoCheckout=crypto.randomUUID();const autoDay=choices[2].date;
await db.query("insert into school_crm.leads(id,name,email) values($1,'First class','first-class@example.invalid')",[autoLead]);
await db.query("insert into school_crm.website_checkouts(id,lead_id,reference,email,name,offer,purchase_kind,party,months,sessions,starts_on,preferred_time,studio,base_price,total,status,payment_mode,payment_status,stripe_session_id,package_snapshot) values($1,$2,'AUTO-TEST','first-class@example.invalid','First class','partnered','package','couple',1,4,$3,'17:30','goclaw',440,440,'Pending review','stripe_sandbox','paid','cs_test_fixture','{\"name\":\"First Embrace\",\"validity_days\":28}')",[autoCheckout,autoLead,autoDay]);
await db.query("insert into school_crm.attendance_overrides values('partnered','goclaw',$1::date+7,'17:30',1)",[autoDay]);
const auto=(await db.query('select public.website_auto_confirm_checkout($1) result',[autoCheckout])).rows[0].result;assert.equal(auto.booking_status,'confirmed',JSON.stringify(auto));
const first=(await db.query('select m.remaining_sessions,b.package_reserved,b.seats from school_crm.website_checkouts w join school_crm.memberships m on m.id=w.membership_id join school_crm.bookings b on b.id=w.booking_id where w.id=$1',[autoCheckout])).rows[0];assert.equal(first.remaining_sessions,0);assert.equal(first.package_reserved,true);assert.equal(first.seats,2);
const series=(await db.query('select automatic_booking_series from school_crm.website_checkouts where id=$1',[autoCheckout])).rows[0].automatic_booking_series;
assert.equal(series.slots.length,4);assert.equal(series.skipped_dates.length,1);assert.equal(series.booking_ids.length,4);
const repeat=(await db.query('select public.website_auto_confirm_checkout($1) result',[autoCheckout])).rows[0].result;assert.deepEqual(repeat.booking_ids,series.booking_ids);
const reserved=(await db.query('select count(*)::int n,sum(seats)::int seats from school_crm.bookings where id=any($1::uuid[])',[series.booking_ids])).rows[0];assert.equal(reserved.n,4);assert.equal(reserved.seats,8);
assert.equal((await db.query('select expires_on::text from school_crm.memberships where id=(select membership_id from school_crm.website_checkouts where id=$1)',[autoCheckout])).rows[0].expires_on,(await db.query('select ($1::date+34)::text expiry',[autoDay])).rows[0].expiry);
// A fully occupied starting Saturday shifts the entire series without double-extending validity.
async function seriesFixture(label){const lead=crypto.randomUUID(),checkout=crypto.randomUUID();await db.query("insert into school_crm.leads(id,name,email) values($1,$2,$3)",[lead,label,label+'@example.invalid']);await db.query("insert into school_crm.website_checkouts(id,lead_id,reference,email,name,offer,purchase_kind,party,months,sessions,starts_on,preferred_time,studio,base_price,total,status,payment_mode,payment_status,stripe_session_id,package_snapshot) values($1,$2,$3,$4,$3,'partnered','package','couple',1,4,$5,'17:30','goclaw',440,440,'Pending review','stripe_sandbox','paid',$6,'{\"validity_days\":28}')",[checkout,lead,label,label+'@example.invalid',autoDay,'cs_'+label]);return {lead,checkout};}
await db.exec('begin');
const shifted=await seriesFixture('shifted');
await db.query("insert into school_crm.attendance_overrides values('partnered','goclaw',$1,'17:30',0)",[autoDay]);const shiftedResult=(await db.query('select public.website_auto_confirm_checkout($1) result',[shifted.checkout])).rows[0].result;assert.equal(shiftedResult.booking_status,'confirmed',JSON.stringify(shiftedResult));assert.equal(shiftedResult.series.skipped_dates.length,2);assert.notEqual(shiftedResult.series.slots[0].date,autoDay);
assert.equal((await db.query('select expires_on::text from school_crm.memberships where id=(select membership_id from school_crm.website_checkouts where id=$1)',[shifted.checkout])).rows[0].expires_on,(await db.query('select ($1::date+41)::text expiry',[autoDay])).rows[0].expiry);
await db.exec('rollback');
// A failure after creating the first booking rolls back the complete series and pass.
const failed=await seriesFixture('rollback');
await db.exec(`create function school_crm.test_series_failure() returns trigger language plpgsql as $$begin if new.lead_id='${failed.lead}' and exists(select 1 from school_crm.bookings where lead_id=new.lead_id) then raise exception 'TEST_SERIES_FAILURE';end if;return new;end$$;create trigger zz_series_failure before insert on school_crm.bookings for each row execute function school_crm.test_series_failure();`);
const failure=(await db.query('select public.website_auto_confirm_checkout($1) result',[failed.checkout])).rows[0].result;assert.equal(failure.booking_status,'manual_review');assert.equal((await db.query('select count(*)::int n from school_crm.bookings where lead_id=$1',[failed.lead])).rows[0].n,0);assert.equal((await db.query('select membership_id from school_crm.website_checkouts where id=$1',[failed.checkout])).rows[0].membership_id,null);
await db.exec('drop trigger zz_series_failure on school_crm.bookings;drop function school_crm.test_series_failure()');
console.log('PASS: PostgreSQL package bulk/individual bookings, ownership, atomic rescheduling, 24-hour deadline, idempotency, couple seats, attendance, balance/refund policy, email queue and atomic failure.');await db.close();
// Boundary and full-date checks use PostgreSQL's transaction timestamp.
