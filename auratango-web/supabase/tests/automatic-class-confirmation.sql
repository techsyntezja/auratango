begin;
do $test$
declare d date:=(now() at time zone 'Europe/Warsaw')::date+14;c uuid;v_id uuid;first_id uuid;input jsonb;prepared jsonb;s jsonb;result jsonb;w school_crm.website_checkouts;
 scenario text;v_email text:='auto-'||gen_random_uuid()||'@example.invalid';n integer;first_booking uuid;
begin
 insert into school_crm.classes(group_name,class_type,instructor,room,starts_at,ends_at,capacity,published)
 values('Synthetic automatic confirmation','Partner groups','Rick Daniel','Solec',(d+'12:30'::time) at time zone 'Europe/Warsaw',(d+'13:45'::time) at time zone 'Europe/Warsaw',5,true) returning id into c;
 foreach scenario in array array['trial','package','couple','unpaid','unscheduled','private','full'] loop
  v_id:=gen_random_uuid();input:=jsonb_build_object('submission_id',v_id,'reference','SYNTHETIC-AUTO','name','Synthetic automatic guest','email',case when scenario='trial' then v_email else 'auto-'||v_id||'@example.invalid' end,
   'offer',case when scenario='private' then 'private' else 'partnered' end,'kind',case when scenario in ('package','unscheduled') then 'package' when scenario='private' then 'private' else 'trial' end,
   'party',case when scenario='couple' then 'couple' else 'solo' end,'months',case when scenario in ('package','unscheduled') then 1 else 0 end,'date',d,'time',case when scenario='private' then '08:30' else '12:30' end,
   'schedule_selected',scenario<>'unscheduled','studio','solec','teacher','anna','payment_mode','stripe_sandbox');
  prepared:=public.website_prepare_stripe_checkout(input);
  s:=jsonb_build_object('id','cs_test_'||replace(v_id::text,'-',''),'mode','payment','livemode',false,'client_reference_id',v_id,'metadata',jsonb_build_object('checkout_id',v_id),'currency','pln','amount_total',((prepared->>'total')::numeric*100)::bigint,'payment_status','unpaid','status','open');
  perform public.website_attach_stripe_session(v_id,s);
  result:=public.website_auto_confirm_checkout(v_id);if result->>'booking_status'<>'awaiting_payment' then raise exception 'Unpaid booking confirmed';end if;
  if scenario='unpaid' then perform public.website_apply_stripe_session(s||'{"status":"expired"}');continue;end if;
  -- Last place disappears while payment is in flight. Payment must still be recorded.
  if scenario='full' then insert into school_crm.attendance_overrides values('partnered','solec',d,'12:30',4);end if;
  s:=s||'{"payment_status":"paid","status":"complete"}';perform public.website_apply_stripe_session(s);
  result:=public.website_auto_confirm_checkout(v_id);select * into w from school_crm.website_checkouts where id=v_id;
  if w.payment_status<>'paid' then raise exception 'Verified payment lost';end if;
  if scenario in ('trial','package','couple') then
   if result->>'booking_status'<>'confirmed' or w.booking_id is null or w.membership_id is null or not w.confirmed_automatically then raise exception 'Automatic booking failed: %',result;end if;
   if (select seats from school_crm.bookings where id=w.booking_id)<>(case when scenario='couple' then 2 else 1 end) then raise exception 'Incorrect seats';end if;
   if scenario='trial' then first_id:=v_id;first_booking:=w.booking_id;end if;
   perform public.website_apply_stripe_session(s);perform public.website_auto_confirm_checkout(v_id);
   if (select count(*) from school_crm.bookings where lead_id=w.lead_id)<>1 then raise exception 'Duplicate roster row';end if;
   if (select count(*) from school_crm.email_outbox where kind='booking' and entity_id=w.booking_id)<>1 then raise exception 'Duplicate or missing booking email';end if;
  else
   if result->>'booking_status'<>'manual_review' or w.booking_id is not null or w.membership_id is not null then raise exception 'Manual review failed: %',result;end if;
   if result->>'review_reason'<>(case scenario when 'full' then 'CLASS_FULL' when 'private' then 'PRIVATE_MANUAL' else 'MISSING_SESSION' end) then raise exception 'Incorrect review reason: %',result;end if;
  end if;
 end loop;
 if (select coalesce(sum(seats),0) from school_crm.bookings where class_id=c and status='Booked')<>4 then raise exception 'Overbooking or double counting';end if;
 if has_function_privilege('anon','public.website_auto_confirm_checkout(uuid)','execute') or has_function_privilege('authenticated','public.website_auto_confirm_checkout(uuid)','execute') then raise exception 'Public confirmation permission';end if;
 -- Cancellation after payment remains a staff decision, never a replacement class.
 update school_crm.website_checkouts set status='Declined' where id=v_id;
 delete from school_crm.attendance_overrides where offer='partnered' and studio='solec' and class_date=d and class_time='12:30';
 v_id:=gen_random_uuid();insert into school_crm.leads(submission_id,name,email) values(v_id,'Synthetic cancelled guest','auto-'||v_id||'@example.invalid');
 insert into school_crm.website_checkouts(id,lead_id,reference,email,name,offer,purchase_kind,party,months,sessions,starts_on,preferred_time,studio,base_price,discount_amount,total,payment_mode,payment_status,stripe_session_id)
 select v_id,id,'SYNTHETIC-CANCEL',email,name,'partnered','trial','solo',0,1,d,'12:30','solec',29,0,29,'stripe_sandbox','paid','cs_test_'||replace(v_id::text,'-','') from school_crm.leads where submission_id=v_id;
 update school_crm.classes set cancelled=true where id=c;
 result:=public.website_auto_confirm_checkout(v_id);if result->>'review_reason'<>'SESSION_CANCELLED' then raise exception 'Cancelled session confirmed';end if;
end $test$;
do $generated$
declare d date;v_id uuid:=gen_random_uuid();v_lead uuid;result jsonb;w school_crm.website_checkouts;c school_crm.classes;admin_id uuid;
begin
 select day::date into d from generate_series(current_date+1,current_date+28,interval '1 day') day
 where extract(dow from day)=6 and not exists(select 1 from school_crm.classes where (starts_at at time zone 'Europe/Warsaw')::date=day::date and (starts_at at time zone 'Europe/Warsaw')::time='10:00' and lower(room) like '%solec%') order by day limit 1;
 if d is null then raise exception 'No empty recurring date for synthetic test';end if;
 insert into school_crm.leads(submission_id,name,email) values(v_id,'Synthetic generated roster','auto-'||v_id||'@example.invalid') returning id into v_lead;
 insert into school_crm.website_checkouts(id,lead_id,reference,email,name,offer,purchase_kind,party,months,sessions,starts_on,preferred_time,studio,base_price,discount_amount,total,payment_mode,payment_status,stripe_session_id,stripe_paid_at)
 values(v_id,v_lead,'SYNTHETIC-GENERATED','auto-'||v_id||'@example.invalid','Synthetic generated roster','ladies','trial','solo',0,1,d,'10:00','solec',29,0,29,'stripe_sandbox','paid','cs_test_'||replace(v_id::text,'-',''),now());
 result:=public.website_auto_confirm_checkout(v_id);select * into w from school_crm.website_checkouts where id=v_id;
 if result->>'booking_status'<>'confirmed' then raise exception 'Recurring session did not confirm: %',result;end if;
 select x.* into c from school_crm.classes x join school_crm.bookings b on b.class_id=x.id where b.id=w.booking_id;
 if not c.generated_from_website or c.ends_at-c.starts_at<>interval '120 minutes' then raise exception 'Generated class differs from public timetable';end if;
 if (select context->>'booking_confirmed' from school_crm.email_outbox where kind='payment' and entity_id=w.id) is distinct from 'true' then raise exception 'Receipt does not reflect confirmation';end if;
 select user_id into admin_id from public.cms_admins limit 1;perform set_config('request.jwt.claim.sub',admin_id::text,true);
 begin perform public.crm_capacity('capacity_override_save',jsonb_build_object('offer','ladies','studio','solec','date',d,'time','10:00','capacity',0));raise exception 'Occupied session was closed';exception when others then if sqlerrm='Occupied session was closed' then raise;end if;end;
 update school_crm.bookings set status='Cancelled' where id=w.booking_id;
 perform public.crm_capacity('capacity_override_save',jsonb_build_object('offer','ladies','studio','solec','date',d,'time','10:00','capacity',0));
 if school_crm.slot_capacity('ladies','solec',d,'10:00')<>0 then raise exception 'Empty generated session cannot be closed';end if;
end $generated$;
rollback;
select 'Paid group/trial/couple confirmation, idempotency, email uniqueness, full/cancelled/manual/unpaid handling and service-only access passed' as result;
