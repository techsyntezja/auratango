-- Website intake, staff review, protected customer history and published schedule.
alter table school_crm.discounts add column used_at timestamptz, add column used_checkout uuid;
alter table school_crm.discounts drop constraint discounts_class_type_check;
alter table school_crm.discounts add constraint discounts_class_type_check check(class_type in ('all','solo','couples','ladies','private','all_classes'));
alter table school_crm.classes add column published boolean not null default false;
alter table school_crm.bookings add column seats integer not null default 1 check(seats between 1 and 2);
create table school_crm.website_checkouts(
 id uuid primary key, lead_id uuid not null references school_crm.leads(id),
 reference text not null check(length(reference) between 1 and 120),
 email text not null, name text not null, phone text, offer text not null check(offer in ('partnered','ladies','private')),
 purchase_kind text not null check(purchase_kind in ('trial','package','private')),party text not null check(party in ('solo','couple')),
 months integer not null, sessions integer not null, starts_on date not null, preferred_time time, studio text not null, teacher text,
 base_price numeric(10,2) not null, discount_code text, discount_amount numeric(10,2) not null default 0,total numeric(10,2) not null,
 status text not null default 'Pending review' check(status in ('Pending review','Confirmed by staff','Declined')),
 payment_mode text not null default 'preview' check(payment_mode='preview'),
 student_id uuid references school_crm.students(id),membership_id uuid references school_crm.memberships(id),booking_id uuid references school_crm.bookings(id),
 created_at timestamptz not null default now(),reviewed_at timestamptz,reviewed_by uuid references auth.users(id)
);
create index website_checkouts_email on school_crm.website_checkouts(email);
create index website_checkouts_status on school_crm.website_checkouts(status);
alter table school_crm.website_checkouts enable row level security;
revoke all on school_crm.website_checkouts from public,anon,authenticated;
create table school_crm.customer_profiles(user_id uuid primary key references auth.users(id) on delete cascade,photo text check(length(photo)<=500000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),updated_at timestamptz not null default now());
alter table school_crm.customer_profiles enable row level security;
revoke all on school_crm.customer_profiles from public,anon,authenticated;

create or replace function public.validate_class_discount(p_code text,p_offer text,p_party text,p_months integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d school_crm.discounts;v_day date:=(now() at time zone 'Europe/Warsaw')::date;v_type text;v_base numeric;v_amount numeric;
begin
 if coalesce(length(p_code),0) not between 4 and 40 or p_offer is null or p_offer not in ('partnered','ladies','private') or p_party is null or p_party not in ('solo','couple') or p_months is null or (p_offer='private' and (p_months<>0 or p_party<>'solo')) or (p_offer<>'private' and p_months not in (1,3,6)) or (p_offer='ladies' and p_party<>'solo') then return jsonb_build_object('valid',false);end if;
 v_type:=case when p_offer='private' then 'private' when p_offer='ladies' then 'ladies' when p_party='couple' then 'couples' else 'solo' end;
 select * into d from school_crm.discounts where code=upper(trim(p_code)) and enabled and used_at is null and starts_on<=v_day and (ends_on is null or ends_on>=v_day) and (class_type in (v_type,'all_classes') or (v_type<>'private' and class_type='all')) and (months is null or p_offer='private' or months=p_months);
 if not found then return jsonb_build_object('valid',false);end if;
 v_base:=case when p_offer='private' then 200 else (case when p_party='couple' then 440 else 260 end)*p_months end;
 v_amount:=least(v_base,round(case when d.kind='percent' then v_base*d.value/100 else d.value end,2));
 return jsonb_build_object('valid',true,'code',d.code,'base',v_base,'amount',v_amount,'total',v_base-v_amount,'singleUse',true);
end $$;

create function public.website_checkout_inquiry(p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id uuid:=(p_data->>'submission_id')::uuid;v_lead uuid;v_email text:=lower(trim(p_data->>'email'));v_name text:=trim(p_data->>'name');v_phone text:=nullif(regexp_replace(coalesce(p_data->>'phone',''),'[^0-9]','','g'),'');
 v_offer text:=p_data->>'offer';v_kind text:=p_data->>'kind';v_party text:=p_data->>'party';v_months integer:=coalesce((p_data->>'months')::integer,0);v_sessions integer;v_base numeric;v_quote jsonb;v_date date:=(p_data->>'date')::date;v_time time:=nullif(p_data->>'time','')::time;v_code text:=nullif(upper(trim(p_data->>'discountCode')),'');old school_crm.website_checkouts;
begin
 if length(p_data::text)>10000 or v_id is null or coalesce(length(v_name),0) not between 1 and 120 or coalesce(v_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or length(v_email)>254 or v_phone is not null and length(v_phone) not between 7 and 15 or coalesce(p_data->>'website','')<>'' then raise exception 'Invalid checkout details';end if;
 if v_offer is null or v_offer not in ('partnered','ladies','private') or v_kind is null or v_kind not in ('trial','package','private') or v_party is null or v_party not in ('solo','couple') or v_offer in ('ladies','private') and v_party<>'solo' or (v_offer='private')<>(v_kind='private') or v_date is null or v_date<(now() at time zone 'Europe/Warsaw')::date or p_data->>'studio' is null or p_data->>'studio' not in ('goclaw','solec') then raise exception 'Choose valid class details';end if;
 if v_kind='package' and v_months not in (1,3,6) or v_kind<>'package' and v_months<>0 then raise exception 'Invalid package';end if;
 if v_kind='private' and (p_data->>'teacher' is null or p_data->>'teacher' not in ('anna','rick') or v_time is null or v_time<'08:00' or v_time>'22:00' or extract(minute from v_time)::integer not in (0,30) or extract(second from v_time)<>0) then raise exception 'Choose a valid private class time';end if;
 perform pg_advisory_xact_lock(hashtextextended('web-checkout:'||v_email,0));
 select * into old from school_crm.website_checkouts where id=v_id;
 if found then if old.email<>v_email then raise exception 'Invalid checkout reference';end if;return jsonb_build_object('saved',true,'id',v_id,'status',old.status,'total',old.total);end if;
 if (select count(*) from school_crm.website_checkouts where email=v_email and created_at>now()-interval '1 day')>=10 then raise exception 'Too many requests. Contact the studio.';end if;
 v_sessions:=case when v_kind='package' then v_months*4 else 1 end;
 v_base:=case when v_kind='private' then 200 when v_kind='trial' then case when v_party='couple' then 58 else 29 end else (case when v_party='couple' then 440 else 260 end)*v_months end;
 v_quote:=jsonb_build_object('valid',true,'amount',0,'total',v_base);
 if v_code is not null then if v_kind='trial' then raise exception 'Discounts apply to packages and private lessons';end if;v_quote:=public.validate_class_discount(v_code,v_offer,v_party,v_months);if not (v_quote->>'valid')::boolean then raise exception 'Discount unavailable';end if;end if;
 select id into v_lead from school_crm.leads where submission_id=v_id and lower(email)=v_email;
 if v_lead is null then insert into school_crm.leads(submission_id,name,email,phone,contact_method,preference,source) values(v_id,v_name,v_email,v_phone,'Email',concat_ws(' · ',v_offer,v_party,p_data->>'studio',v_date::text,v_time::text),'Website checkout') returning id into v_lead;end if;
 insert into school_crm.website_checkouts(id,lead_id,reference,email,name,phone,offer,purchase_kind,party,months,sessions,starts_on,preferred_time,studio,teacher,base_price,discount_code,discount_amount,total)
 values(v_id,v_lead,left(coalesce(p_data->>'reference',v_id::text),120),v_email,v_name,v_phone,v_offer,v_kind,v_party,v_months,v_sessions,v_date,v_time,p_data->>'studio',p_data->>'teacher',v_base,v_code,(v_quote->>'amount')::numeric,(v_quote->>'total')::numeric);
 insert into school_crm.history(lead_id,event,detail) values(v_lead,'Website checkout preview',concat(v_kind,' · ',v_sessions,' session(s) · ',v_quote->>'total',' PLN. Awaiting staff confirmation; no online payment was processed.'));
 return jsonb_build_object('saved',true,'id',v_id,'status','Pending review','total',(v_quote->>'total')::numeric);
end $$;
revoke all on function public.website_checkout_inquiry(jsonb) from public;
grant execute on function public.website_checkout_inquiry(jsonb) to anon,authenticated;

create function public.public_school_schedule() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'group_name',c.group_name,'class_type',c.class_type,'instructor',c.instructor,'room',c.room,'starts_at',c.starts_at,'ends_at',c.ends_at,'capacity',c.capacity,'booked',(select coalesce(sum(b.seats),0) from school_crm.bookings b where b.class_id=c.id and b.status='Booked')) order by c.starts_at),'[]') from school_crm.classes c where c.published and not c.cancelled and c.ends_at>now();
$$;
revoke all on function public.public_school_schedule() from public;
grant execute on function public.public_school_schedule() to anon,authenticated;

create function public.member_portal(p_action text default 'history',p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();v_email text;v_photo text;
begin
 select lower(email) into v_email from auth.users where id=v_uid and email_confirmed_at is not null;
 if v_email is null then raise exception 'Verified sign-in required' using errcode='42501';end if;
 if p_action='profile_save' then
 v_photo:=nullif(p_data->>'photo','');if v_photo is not null and (length(v_photo)>500000 or v_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then raise exception 'Choose a smaller JPEG profile photo';end if;
 insert into school_crm.customer_profiles(user_id,photo) values(v_uid,v_photo) on conflict(user_id) do update set photo=excluded.photo,updated_at=now();
 return jsonb_build_object('photo',v_photo);
 elsif p_action<>'history' then raise exception 'Unknown account action';end if;
 return jsonb_build_object('checkouts',coalesce((select jsonb_agg(c order by c.created_at desc) from school_crm.website_checkouts c where c.email=v_email),'[]'),
 'memberships',coalesce((select jsonb_agg(m) from school_crm.memberships m join school_crm.students s on s.id=m.student_id where lower(s.email)=v_email),'[]'),
 'bookings',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'status',b.status,'attendance',b.attendance,'class',jsonb_build_object('group_name',c.group_name,'starts_at',c.starts_at,'ends_at',c.ends_at,'room',c.room,'instructor',c.instructor))) from school_crm.bookings b join school_crm.classes c on c.id=b.class_id left join school_crm.students s on s.id=b.student_id left join school_crm.leads l on l.id=b.lead_id where lower(s.email)=v_email or lower(l.email)=v_email),'[]'),
 'requests',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'name',l.name,'source',l.source,'status',l.status,'preference',l.preference,'created_at',l.created_at)) from school_crm.leads l where lower(l.email)=v_email),'[]'),
 'photo',(select photo from school_crm.customer_profiles where user_id=v_uid));
end $$;
revoke all on function public.member_portal(text,jsonb) from public,anon;
grant execute on function public.member_portal(text,jsonb) to authenticated;

-- Keep the existing CRM workflow and its role checks; extend it with website review.
alter function public.crm_staff(text,jsonb) rename to crm_staff_core;
revoke all on function public.crm_staff_core(text,jsonb) from public,anon,authenticated;
create function public.crm_staff(p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;w school_crm.website_checkouts;c school_crm.classes;v_student uuid;v_membership uuid;v_booking uuid;v_class uuid;v_quote jsonb;v_start date;v_end date;v_seats integer;v_group text;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 if length(p_data::text)>20000 then raise exception 'Input too large';end if;
 if p_action='load' then return public.crm_staff_core('load',p_data)||jsonb_build_object('website_checkouts',coalesce((select jsonb_agg(checkout_row order by checkout_row.created_at desc) from school_crm.website_checkouts checkout_row),'[]'));
 elsif p_action='class_save' then
 result:=public.crm_staff_core(p_action,p_data);update school_crm.classes set published=coalesce(p_data->>'published','false') in ('true','on') where id=(result->>'id')::uuid;return result;
 elsif p_action in ('website_confirm','website_decline') then
 perform pg_advisory_xact_lock(82734621);
 select * into w from school_crm.website_checkouts where id=(p_data->>'id')::uuid for update;if not found then raise exception 'Website request not found';end if;
 if w.status='Confirmed by staff' then return jsonb_build_object('id',w.id,'student_id',w.student_id);end if;
 if w.status<>'Pending review' then raise exception 'Request is already closed';end if;
 if p_action='website_decline' then update school_crm.website_checkouts set status='Declined',reviewed_at=now(),reviewed_by=auth.uid() where id=w.id;update school_crm.leads set status='Closed' where id=w.lead_id;return jsonb_build_object('id',w.id);end if;
 if coalesce(p_data->>'payment_confirmed','false')<>'true' then raise exception 'Confirm that payment was received outside this preview';end if;
 v_start:=case when w.purchase_kind='trial' then (w.created_at at time zone 'Europe/Warsaw')::date else w.starts_on end;
 v_end:=case when w.purchase_kind='package' then v_start+w.months*28-1 when w.purchase_kind='trial' then v_start+29 else v_start end;
 v_class:=nullif(p_data->>'class_id','')::uuid;v_group:=coalesce(p_data->>'group_name','');v_seats:=case when w.party='couple' then 2 else 1 end;
 if v_class is not null then
 select * into c from school_crm.classes where id=v_class for update;
 if not found or c.cancelled or c.ends_at<now() then raise exception 'Choose an upcoming active class';end if;
 if c.capacity<(select coalesce(sum(seats),0)+v_seats from school_crm.bookings where class_id=c.id and status='Booked') then raise exception 'Class is full';end if;
 if (c.starts_at at time zone 'Europe/Warsaw')::date not between v_start and v_end then raise exception 'Class date must be within the pass validity';end if;
 if w.purchase_kind<>'trial' and (c.starts_at at time zone 'Europe/Warsaw')::date<>w.starts_on then raise exception 'Class date must match the requested start date';end if;
 if (w.offer='private')<>(lower(c.class_type) like '%private%') or (w.offer='ladies')<>(lower(c.class_type) like '%ladies%') then raise exception 'Choose the matching class type';end if;
 v_group:=c.group_name;
 end if;
 if w.discount_code is not null then
 perform 1 from school_crm.discounts where code=w.discount_code for update;
 v_quote:=public.validate_class_discount(w.discount_code,w.offer,w.party,w.months);
 if not (v_quote->>'valid')::boolean or (v_quote->>'total')::numeric<>w.total then raise exception 'Discount used, changed or expired; review the amount before confirming';end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('student:'||w.email,0));
 if (select count(*) from school_crm.students where lower(email)=w.email or (w.phone is not null and regexp_replace(coalesce(phone,''),'[^0-9]','','g')=w.phone))>1 then raise exception 'Contact matches different students; review before confirming';end if;
 if w.phone is not null and exists(select 1 from school_crm.students where regexp_replace(coalesce(phone,''),'[^0-9]','','g')=w.phone and nullif(trim(email),'') is not null and lower(email)<>w.email) then raise exception 'Phone belongs to a different email; review the student contact before confirming';end if;
 select id into v_student from school_crm.students where lower(email)=w.email or (nullif(trim(email),'') is null and w.phone is not null and regexp_replace(coalesce(phone,''),'[^0-9]','','g')=w.phone) limit 1;
 if v_student is null then insert into school_crm.students(name,email,phone,group_name) values(w.name,w.email,w.phone,v_group) returning id into v_student;else update school_crm.students set email=w.email where id=v_student and nullif(trim(email),'') is null;end if;
 if v_class is not null and exists(select 1 from school_crm.bookings b join school_crm.classes x on x.id=b.class_id left join school_crm.leads l on l.id=b.lead_id where b.status='Booked' and not x.cancelled and x.starts_at<c.ends_at and x.ends_at>c.starts_at and (b.student_id=v_student or lower(l.email)=w.email)) then raise exception 'Student already has an overlapping booking';end if;
 insert into school_crm.memberships(student_id,plan,starts_on,expires_on,total_sessions,remaining_sessions) values(v_student,case when w.purchase_kind='private' then 'Private class' when w.purchase_kind='trial' then 'Trial class' when w.months=1 then 'First Embrace' when w.months=3 then 'Finding the Flow' else 'Your Tango Voice' end,v_start,v_end,w.sessions,w.sessions) returning id into v_membership;
 if v_class is not null then insert into school_crm.bookings(class_id,lead_id,student_id,seats) values(v_class,w.lead_id,v_student,v_seats) returning id into v_booking;end if;
 update school_crm.leads set student_id=v_student,status=case when w.purchase_kind='trial' and v_class is not null then 'Trial Booked' else 'Converted' end,updated_at=now() where id=w.lead_id;
 update school_crm.website_checkouts set status='Confirmed by staff',student_id=v_student,membership_id=v_membership,booking_id=v_booking,reviewed_at=now(),reviewed_by=auth.uid() where id=w.id;
 if w.discount_code is not null then update school_crm.discounts set used_at=now(),used_checkout=w.id where code=w.discount_code;end if;
 insert into school_crm.history(lead_id,student_id,event,detail,actor) values(w.lead_id,v_student,'Website purchase confirmed','Staff verified payment outside the website preview; membership recorded'||case when v_booking is null then '; class scheduling still required' else '; class roster updated' end,auth.uid());
 return jsonb_build_object('id',w.id,'student_id',v_student,'membership_id',v_membership,'booking_id',v_booking);
 end if;
 return public.crm_staff_core(p_action,p_data);
end $$;
revoke all on function public.crm_staff(text,jsonb) from public,anon;
grant execute on function public.crm_staff(text,jsonb) to authenticated;
-- Capacity checks in the original workflow must include two-person bookings.
do $$declare definition text;begin
 select pg_get_functiondef('public.crm_staff_core(text,jsonb)'::regprocedure) into definition;
 definition:=replace(definition,'select count(*) from school_crm.bookings where class_id=', 'select coalesce(sum(seats),0) from school_crm.bookings where class_id=');
 execute definition;
end $$;
