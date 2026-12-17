-- Called only by the trusted server after verified Stripe payment.
alter table school_crm.website_checkouts add column confirmed_automatically boolean not null default false,
 add column confirmation_review_reason text,add column auto_confirmation_attempted_at timestamptz;
alter table school_crm.classes add column generated_from_website boolean not null default false;

-- Generated roster rows must not freeze the administrator's studio/date limits.
do $$ declare d text;begin
 d:=pg_get_functiondef('school_crm.slot_capacity(text,text,date,time)'::regprocedure);
 if position('where not cancelled and' in d)=0 then raise exception 'Unexpected capacity function';end if;
 execute replace(d,'where not cancelled and','where not cancelled and not generated_from_website and');
 -- Payment must remain recorded even if availability changed while Stripe was open.
 d:=pg_get_functiondef('school_crm.enforce_checkout_attendance()'::regprocedure);
 d:=replace(d,'begin',E'begin\n if tg_op=''UPDATE'' and new.payment_status=''paid'' and new.payment_mode in (''stripe_live'',''stripe_sandbox'') then\n  if old.payment_status<>''paid'' or (new.offer,new.studio,new.starts_on,new.preferred_time,new.party,new.preferred_schedule_selected) is not distinct from (old.offer,old.studio,old.starts_on,old.preferred_time,old.party,old.preferred_schedule_selected) then return new;end if;\n end if;');
 execute d;
 -- Keep lock order consistent with staff confirmation and slot reservation.
 d:=pg_get_functiondef('public.website_apply_stripe_session(jsonb)'::regprocedure);
 execute replace(d,E'begin\n select * into w',E'begin\n perform pg_advisory_xact_lock(82734621);\n select * into w');
end $$;

create function public.website_auto_confirm_checkout(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare w school_crm.website_checkouts;c school_crm.classes;v_student uuid;v_membership uuid;v_booking uuid;
 v_start timestamptz;v_end timestamptz;v_expiry date;v_seats integer;v_capacity integer;v_matches integer;v_reason text;v_plan text;v_error text;
begin
 perform pg_advisory_xact_lock(82734621);
 select * into w from school_crm.website_checkouts where id=p_id for update;
 if not found then return jsonb_build_object('booking_status','not_found');end if;
 if w.status='Confirmed by staff' then return jsonb_build_object('booking_status','confirmed','booking_id',w.booking_id,'confirmed_automatically',w.confirmed_automatically);end if;
 if w.status<>'Pending review' then return jsonb_build_object('booking_status','manual_review','review_reason','BOOKING_CLOSED');end if;
 if w.payment_status<>'paid' or w.payment_mode not in ('stripe_live','stripe_sandbox') or w.stripe_session_id is null then return jsonb_build_object('booking_status','awaiting_payment');end if;
 -- Subtransaction: a failed roster/pass write never loses the verified payment.
 begin
  if w.offer='private' or w.purchase_kind='private' then raise exception 'PRIVATE_MANUAL';end if;
  if w.purchase_kind not in ('trial','package') or w.offer not in ('partnered','ladies') then raise exception 'SESSION_NOT_AVAILABLE';end if;
  if not w.preferred_schedule_selected or w.preferred_time is null then raise exception 'MISSING_SESSION';end if;
  v_start:=(w.starts_on+w.preferred_time) at time zone 'Europe/Warsaw';
  if v_start<=now() then raise exception 'SESSION_PAST';end if;
  v_seats:=case when w.party='couple' then 2 else 1 end;
  select count(*) into v_matches from school_crm.classes x where
   (x.starts_at at time zone 'Europe/Warsaw')::date=w.starts_on and (x.starts_at at time zone 'Europe/Warsaw')::time=w.preferred_time
   and lower(x.class_type) not like '%private%' and (case when lower(x.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer
   and (case when lower(x.room) like '%solec%' then 'solec' else 'goclaw' end)=w.studio;
  if v_matches>1 then raise exception 'AMBIGUOUS_SESSION';end if;
  if v_matches=1 then
   select * into c from school_crm.classes x where (x.starts_at at time zone 'Europe/Warsaw')::date=w.starts_on and (x.starts_at at time zone 'Europe/Warsaw')::time=w.preferred_time
    and lower(x.class_type) not like '%private%' and (case when lower(x.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer
    and (case when lower(x.room) like '%solec%' then 'solec' else 'goclaw' end)=w.studio for update;
   if c.cancelled then raise exception 'SESSION_CANCELLED';end if;
   if not c.published then raise exception 'SESSION_NOT_AVAILABLE';end if;
  elsif not ((w.offer='partnered' and extract(dow from w.starts_on)=6 and w.preferred_time in ('15:00'::time,'16:15'::time,'17:30'::time))
   or (w.offer='ladies' and extract(dow from w.starts_on) in (0,6) and w.preferred_time='10:00'::time)) then raise exception 'SESSION_NOT_AVAILABLE';end if;
  v_capacity:=school_crm.slot_capacity(w.offer,w.studio,w.starts_on,w.preferred_time);
  if v_capacity<=0 or school_crm.slot_occupancy(w.offer,w.studio,w.starts_on,w.preferred_time,w.id)+v_seats>v_capacity then raise exception 'CLASS_FULL';end if;
  if c.id is null then
   insert into school_crm.classes(group_name,class_type,instructor,room,starts_at,ends_at,capacity,published,generated_from_website)
   values(case when w.offer='ladies' then 'Ladies’ Solo' else 'Partner groups' end,case when w.offer='ladies' then 'Ladies’ Solo' else 'Partner groups' end,
    case when w.offer='ladies' then 'Anna Daniel' else 'Rick Daniel' end,case when w.studio='solec' then 'Solec' else 'Gocław' end,
    v_start,v_start+case when w.offer='ladies' then interval '120 minutes' else interval '75 minutes' end,v_capacity,true,true) returning * into c;
  elsif c.generated_from_website and c.capacity<>v_capacity then update school_crm.classes set capacity=v_capacity where id=c.id returning * into c;end if;
  if coalesce((select sum(seats) from school_crm.bookings where class_id=c.id and status='Booked'),0)+v_seats>c.capacity then raise exception 'CLASS_FULL';end if;
  v_end:=c.ends_at;
  perform pg_advisory_xact_lock(hashtextextended('student:'||w.email,0));
  if (select count(*) from school_crm.students where lower(email)=w.email or (w.phone is not null and regexp_replace(coalesce(phone,''),'[^0-9]','','g')=w.phone))>1
   or exists(select 1 from school_crm.students where w.phone is not null and regexp_replace(coalesce(phone,''),'[^0-9]','','g')=w.phone and nullif(trim(email),'') is not null and lower(email)<>w.email) then raise exception 'CONTACT_CONFLICT';end if;
  select id into v_student from school_crm.students where lower(email)=w.email or (nullif(trim(email),'') is null and w.phone is not null and regexp_replace(coalesce(phone,''),'[^0-9]','','g')=w.phone) limit 1;
  if exists(select 1 from school_crm.bookings b join school_crm.classes x on x.id=b.class_id left join school_crm.leads l on l.id=b.lead_id
   where b.status='Booked' and not x.cancelled and x.starts_at<v_end and x.ends_at>v_start and (b.student_id=v_student or lower(l.email)=w.email)) then raise exception 'OVERLAPPING_BOOKING';end if;
  v_expiry:=case when w.purchase_kind='trial' then (coalesce(w.stripe_paid_at,w.created_at) at time zone 'Europe/Warsaw')::date+29
   else w.starts_on+coalesce((w.package_snapshot->>'validity_days')::integer,w.months*28)-1 end;
  if w.starts_on>v_expiry then raise exception 'VALIDITY_CONFLICT';end if;
  if v_student is null then insert into school_crm.students(name,email,phone,group_name) values(w.name,w.email,w.phone,c.group_name) returning id into v_student;
  else update school_crm.students set email=w.email where id=v_student and nullif(trim(email),'') is null;end if;
  v_plan:=case when w.purchase_kind='trial' then 'Trial class' else coalesce(w.package_snapshot->>'name',case w.months when 1 then 'First Embrace' when 3 then 'Finding the Flow' else 'Your Tango Voice' end) end;
  insert into school_crm.memberships(student_id,plan,starts_on,expires_on,total_sessions,remaining_sessions)
   values(v_student,v_plan,case when w.purchase_kind='trial' then (coalesce(w.stripe_paid_at,w.created_at) at time zone 'Europe/Warsaw')::date else w.starts_on end,v_expiry,w.sessions,w.sessions) returning id into v_membership;
  insert into school_crm.bookings(class_id,lead_id,student_id,membership_id,seats) values(c.id,w.lead_id,v_student,v_membership,v_seats) returning id into v_booking;
  update school_crm.leads set student_id=v_student,status=case when w.purchase_kind='trial' then 'Trial Booked' else 'Converted' end,updated_at=now() where id=w.lead_id;
  update school_crm.website_checkouts set status='Confirmed by staff',confirmed_automatically=true,confirmation_review_reason=null,auto_confirmation_attempted_at=now(),
   student_id=v_student,membership_id=v_membership,booking_id=v_booking,reviewed_at=now() where id=w.id;
  update school_crm.email_outbox set context=context||jsonb_build_object('booking_confirmed',true) where kind='payment' and entity_id=w.id and status in ('pending','failed') and message is null;
  insert into school_crm.history(lead_id,student_id,event,detail) values(w.lead_id,v_student,'Class confirmed automatically','Verified Stripe payment; membership and class roster recorded.');
  return jsonb_build_object('booking_status','confirmed','booking_id',v_booking,'confirmed_automatically',true);
 exception when others then
  v_error:=sqlerrm;
  v_reason:=case when v_error in ('PRIVATE_MANUAL','MISSING_SESSION','SESSION_PAST','AMBIGUOUS_SESSION','SESSION_CANCELLED','SESSION_NOT_AVAILABLE','CLASS_FULL','CONTACT_CONFLICT','OVERLAPPING_BOOKING','VALIDITY_CONFLICT') then v_error else 'SYSTEM_REVIEW' end;
 end;
 update school_crm.website_checkouts set confirmation_review_reason=v_reason,auto_confirmation_attempted_at=now() where id=w.id;
 if w.confirmation_review_reason is distinct from v_reason then insert into school_crm.history(lead_id,event,detail) values(w.lead_id,'Automatic confirmation needs review',v_reason||case when v_reason='SYSTEM_REVIEW' then ' · '||left(v_error,300) else '' end);end if;
 return jsonb_build_object('booking_status','manual_review','review_reason',v_reason);
end $$;
revoke all on function public.website_auto_confirm_checkout(uuid) from public,anon,authenticated;
grant execute on function public.website_auto_confirm_checkout(uuid) to service_role;

-- Reconcile generated roster capacities after administrator changes.
alter function public.crm_capacity(text,jsonb) rename to crm_capacity_before_automatic;
revoke all on function public.crm_capacity_before_automatic(text,jsonb) from public,anon,authenticated;
create function public.crm_capacity(p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;begin
 result:=public.crm_capacity_before_automatic(p_action,p_data);
 if p_action<>'capacity_list' then
  update school_crm.classes c set capacity=greatest(1,school_crm.slot_capacity(case when lower(c.class_type) like '%ladies%' then 'ladies' else 'partnered' end,
   case when lower(c.room) like '%solec%' then 'solec' else 'goclaw' end,(c.starts_at at time zone 'Europe/Warsaw')::date,(c.starts_at at time zone 'Europe/Warsaw')::time))
   where c.generated_from_website and not c.cancelled and c.starts_at>now();
 end if;
 return result;
end $$;
revoke all on function public.crm_capacity(text,jsonb) from public,anon;
grant execute on function public.crm_capacity(text,jsonb) to authenticated;
