-- Package sessions are reserved at booking, not deducted again at attendance.
-- Apply after automatic-class-confirmation.sql and member-contact-details.sql.
alter table school_crm.bookings add column package_reserved boolean not null default false,
 add column package_refunded boolean not null default false;
create table school_crm.member_booking_requests (
 user_id uuid not null references auth.users(id),request_id uuid not null,payload jsonb not null,result jsonb not null,
 created_at timestamptz not null default now(),primary key(user_id,request_id)
);
alter table school_crm.member_booking_requests enable row level security;
revoke all on school_crm.member_booking_requests from public,anon,authenticated;

-- Reconcile existing website package bookings. Present bookings were already charged.
do $$ begin
 if exists(select 1 from school_crm.memberships m where
  (select count(*) from school_crm.bookings b where b.membership_id=m.id and b.status='Booked' and b.attendance<>'Present')>m.remaining_sessions
  and exists(select 1 from school_crm.website_checkouts w where w.membership_id=m.id and w.purchase_kind='package')) then
  raise exception 'Existing package bookings exceed remaining classes; reconcile before applying';end if;
 update school_crm.memberships m set remaining_sessions=remaining_sessions-(select count(*) from school_crm.bookings b where b.membership_id=m.id and b.status='Booked' and b.attendance<>'Present')
 where exists(select 1 from school_crm.website_checkouts w where w.membership_id=m.id and w.purchase_kind='package');
 update school_crm.bookings b set package_reserved=true where b.status='Booked' and exists(select 1 from school_crm.website_checkouts w where w.membership_id=b.membership_id and w.purchase_kind='package');
end $$;

create function school_crm.reserve_package_class() returns trigger language plpgsql set search_path='' as $$
declare w school_crm.website_checkouts;m school_crm.memberships;c school_crm.classes;
begin
 if new.status<>'Booked' or new.membership_id is null then return new;end if;
 select * into w from school_crm.website_checkouts where purchase_kind='package' and
  (membership_id=new.membership_id or (new.lead_id is not null and lead_id=new.lead_id)) order by created_at desc limit 1;
 if not found then return new;end if;
 if w.payment_status<>'paid' and w.status<>'Confirmed by staff' then raise exception 'PACKAGE_NOT_READY';end if;
 perform pg_advisory_xact_lock(82734621);
 select * into m from school_crm.memberships where id=new.membership_id for update;
 select * into c from school_crm.classes where id=new.class_id;
 if m.student_id is distinct from new.student_id or c.cancelled or c.starts_at<=now() then raise exception 'SESSION_NOT_AVAILABLE';end if;
 if (c.starts_at at time zone 'Europe/Warsaw')::date not between m.starts_on and m.expires_on then raise exception 'PACKAGE_EXPIRED';end if;
 if lower(c.class_type) like '%private%' or (case when lower(c.class_type) like '%ladies%' then 'ladies' else 'partnered' end)<>w.offer then raise exception 'WRONG_CLASS_TYPE';end if;
 if new.seats<>(case when w.party='couple' then 2 else 1 end) then raise exception 'INVALID_PARTY_SIZE';end if;
 if m.remaining_sessions<1 then raise exception 'NO_CLASSES_LEFT';end if;
 update school_crm.memberships set remaining_sessions=remaining_sessions-1 where id=m.id;
 new.package_reserved:=true;return new;
end $$;
create trigger package_reservation before insert on school_crm.bookings for each row execute function school_crm.reserve_package_class();
revoke all on function school_crm.reserve_package_class() from public,anon,authenticated;

create function school_crm.cancel_package_booking(p_id uuid) returns jsonb language plpgsql set search_path='' as $$
declare b school_crm.bookings;c school_crm.classes;refund boolean;
begin
 perform pg_advisory_xact_lock(82734621);
 select * into b from school_crm.bookings where id=p_id for update;
 select * into c from school_crm.classes where id=b.class_id;
 if b.status='Cancelled' then return jsonb_build_object('id',b.id,'refunded',b.package_refunded,'already_cancelled',true);end if;
 if not b.package_reserved or c.starts_at<=now() then raise exception 'CANCELLATION_UNAVAILABLE';end if;
 refund:=c.cancelled or c.starts_at>=now()+interval '24 hours';
 if refund then update school_crm.memberships set remaining_sessions=least(total_sessions,remaining_sessions+1) where id=b.membership_id;end if;
 update school_crm.bookings set status='Cancelled',package_refunded=refund where id=b.id;
 insert into school_crm.history(student_id,lead_id,event,detail,actor) values(b.student_id,b.lead_id,'Booking cancelled',case when refund then 'Package class returned; place released' else 'Less than 24 hours: class used; place released' end,auth.uid());
 return jsonb_build_object('id',b.id,'refunded',refund);
end $$;
revoke all on function school_crm.cancel_package_booking(uuid) from public,anon,authenticated;

-- Keep existing CRM permissions; prevent a second debit or an attendance reversal refund.
alter function public.crm_staff(text,jsonb) rename to crm_staff_before_package_booking;
revoke all on function public.crm_staff_before_package_booking(text,jsonb) from public,anon,authenticated;
create function public.crm_staff(p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare b school_crm.bookings;
begin
 if p_action in ('cancel','attendance') then
  if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
  perform pg_advisory_xact_lock(82734621);
  select * into b from school_crm.bookings where id=(p_data->>'booking_id')::uuid for update;
  if b.package_reserved then
   if p_action='cancel' then return school_crm.cancel_package_booking(b.id);end if;
   if b.status<>'Booked' or p_data->>'attendance' not in ('Pending','Present','Absent','No-show') then raise exception 'Invalid attendance';end if;
   update school_crm.bookings set attendance=p_data->>'attendance' where id=b.id;
   insert into school_crm.history(student_id,lead_id,event,detail,actor) values(b.student_id,b.lead_id,'attendance','Attendance: '||(p_data->>'attendance')||'; package class already reserved',auth.uid());
   return jsonb_build_object('id',b.id);
  end if;
 end if;
 return public.crm_staff_before_package_booking(p_action,p_data);
end $$;
revoke all on function public.crm_staff(text,jsonb) from public,anon;
grant execute on function public.crm_staff(text,jsonb) to authenticated;

create function school_crm.package_slots(p_membership uuid,p_email text) returns jsonb language plpgsql set search_path='' as $$
declare m school_crm.memberships;w school_crm.website_checkouts;result jsonb;
begin
 select x.* into m from school_crm.memberships x join school_crm.students s on s.id=x.student_id where x.id=p_membership and lower(s.email)=p_email;
 select * into w from school_crm.website_checkouts where membership_id=m.id and email=p_email and purchase_kind='package' and status='Confirmed by staff';
 if w.id is null then raise exception 'PACKAGE_NOT_FOUND' using errcode='42501';end if;
 -- List every date through the purchased package expiry.
 with candidates as (
  select d::date as day,t::time as time,s as studio from generate_series(greatest(m.starts_on,(now() at time zone 'Europe/Warsaw')::date)::timestamp,m.expires_on::timestamp,interval '1 day') d
  cross join unnest(case when w.offer='ladies' then array['10:00'] else array['15:00','16:15','17:30'] end) t cross join unnest(array['goclaw','solec']) s
  where (w.offer='ladies' and extract(dow from d) in (0,6)) or (w.offer='partnered' and extract(dow from d)=6)
  union
  select (c.starts_at at time zone 'Europe/Warsaw')::date,(c.starts_at at time zone 'Europe/Warsaw')::time,case when lower(c.room) like '%solec%' then 'solec' else 'goclaw' end
  from school_crm.classes c where c.published and not c.cancelled and lower(c.class_type) not like '%private%' and (case when lower(c.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer
  and (c.starts_at at time zone 'Europe/Warsaw')::date between greatest(m.starts_on,(now() at time zone 'Europe/Warsaw')::date) and m.expires_on
 ), slots as (
 select day,time,studio,school_crm.slot_capacity(w.offer,studio,day,time)-school_crm.slot_occupancy(w.offer,studio,day,time) as available,
 exists(select 1 from school_crm.bookings b join school_crm.classes c on c.id=b.class_id where b.student_id=m.student_id and b.status='Booked' and not c.cancelled
 and c.starts_at<((day+time) at time zone 'Europe/Warsaw')+case when w.offer='ladies' then interval '120 minutes' else interval '75 minutes' end and c.ends_at>((day+time) at time zone 'Europe/Warsaw')) as is_overlapping
 from candidates where ((day+time) at time zone 'Europe/Warsaw')>now() and not exists(select 1 from school_crm.classes c where (c.starts_at at time zone 'Europe/Warsaw')::date=day and (c.starts_at at time zone 'Europe/Warsaw')::time=time
 and (case when lower(c.room) like '%solec%' then 'solec' else 'goclaw' end)=studio and (case when lower(c.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer and lower(c.class_type) not like '%private%' and (c.cancelled or not c.published))
 ) select coalesce(jsonb_agg(jsonb_build_object('date',day,'time',to_char(time,'HH24:MI'),'studio',studio,'available',greatest(0,available),'bookable',available>=(case when w.party='couple' then 2 else 1 end) and not is_overlapping,'overlaps',is_overlapping) order by day,time,studio),'[]') into result from slots;
 return jsonb_build_object('slots',result,'membership',to_jsonb(m),'seats',case when w.party='couple' then 2 else 1 end);
end $$;
revoke all on function school_crm.package_slots(uuid,text) from public,anon,authenticated;

alter function public.member_portal(text,jsonb) rename to member_portal_before_package_booking;
revoke all on function public.member_portal_before_package_booking(text,jsonb) from public,anon,authenticated;
create function public.member_portal(p_action text default 'history',p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare v_email text;uid uuid:=auth.uid();m school_crm.memberships;w school_crm.website_checkouts;c school_crm.classes;b school_crm.bookings;
 item jsonb;slots jsonb;selected jsonb;result jsonb;old school_crm.member_booking_requests;request uuid;booking uuid;ids jsonb:='[]';
 d date;t time;studio text;start_at timestamptz;finish_at timestamptz;cap integer;seats integer;history jsonb;
begin
 select lower(u.email) into v_email from auth.users u where u.id=uid and email_confirmed_at is not null;
 if v_email is null then raise exception 'Verified sign-in required' using errcode='42501';end if;
 if p_action='history' then
  history:=public.member_portal_before_package_booking(p_action,p_data);
  return history||jsonb_build_object('bookings',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('class',to_jsonb(cl),'refund_deadline',cl.starts_at-interval '24 hours','can_cancel',x.status='Booked' and x.package_reserved and cl.starts_at>now(),'refund_available',cl.starts_at>=now()+interval '24 hours') order by cl.starts_at)
   from school_crm.bookings x join school_crm.classes cl on cl.id=x.class_id left join school_crm.students s on s.id=x.student_id left join school_crm.leads l on l.id=x.lead_id where lower(s.email)=v_email or lower(l.email)=v_email),'[]'));
 elsif p_action not in ('package_slots','package_book','package_cancel') then return public.member_portal_before_package_booking(p_action,p_data);end if;
 if p_action='package_cancel' then
  perform pg_advisory_xact_lock(82734621);
  select x.* into b from school_crm.bookings x join school_crm.students s on s.id=x.student_id where x.id=(p_data->>'booking_id')::uuid and lower(s.email)=v_email for update of x;
  if not found or not b.package_reserved then raise exception 'BOOKING_NOT_FOUND' using errcode='42501';end if;
  return school_crm.cancel_package_booking(b.id);
 end if;
 if p_action='package_slots' then return school_crm.package_slots((p_data->>'membership_id')::uuid,v_email);end if;
 perform pg_advisory_xact_lock(82734621);
 request:=(p_data->>'request_id')::uuid;
 if request is null then raise exception 'REQUEST_ID_REQUIRED';end if;
 select * into old from school_crm.member_booking_requests where user_id=uid and request_id=request;
 if found then if old.payload<>p_data then raise exception 'REQUEST_CHANGED';end if;return old.result;end if;
 slots:=school_crm.package_slots((p_data->>'membership_id')::uuid,v_email);
 select * into m from school_crm.memberships where id=(p_data->>'membership_id')::uuid for update;
 select * into w from school_crm.website_checkouts where membership_id=m.id and email=v_email and purchase_kind='package' and status='Confirmed by staff' limit 1;
 selected:=p_data->'slots';
 if jsonb_typeof(selected) is distinct from 'array' then raise exception 'CHOOSE_CLASSES';end if;
 if jsonb_array_length(selected)<1 or jsonb_array_length(selected)>m.remaining_sessions then raise exception 'NO_CLASSES_LEFT';end if;
 seats:=case when w.party='couple' then 2 else 1 end;
 for item in select value from jsonb_array_elements(selected) order by value->>'date',value->>'time',value->>'studio' loop
  if not exists(select 1 from jsonb_array_elements(slots->'slots') s where s->>'date'=item->>'date' and s->>'time'=item->>'time' and s->>'studio'=item->>'studio' and (s->>'bookable')::boolean) then raise exception 'CLASS_UNAVAILABLE';end if;
  d:=(item->>'date')::date;t:=(item->>'time')::time;studio:=item->>'studio';start_at:=(d+t) at time zone 'Europe/Warsaw';
  cap:=school_crm.slot_capacity(w.offer,studio,d,t);
  if school_crm.slot_occupancy(w.offer,studio,d,t)+seats>cap then raise exception 'CLASS_FULL';end if;
  if (select count(*) from school_crm.classes x where (x.starts_at at time zone 'Europe/Warsaw')::date=d and (x.starts_at at time zone 'Europe/Warsaw')::time=t and (case when lower(x.room) like '%solec%' then 'solec' else 'goclaw' end)=studio and lower(x.class_type) not like '%private%' and (case when lower(x.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer)>1 then raise exception 'CLASS_UNAVAILABLE';end if;
  select * into c from school_crm.classes x where (x.starts_at at time zone 'Europe/Warsaw')::date=d and (x.starts_at at time zone 'Europe/Warsaw')::time=t and (case when lower(x.room) like '%solec%' then 'solec' else 'goclaw' end)=studio and lower(x.class_type) not like '%private%' and (case when lower(x.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer for update;
  if c.id is null then
   insert into school_crm.classes(group_name,class_type,instructor,room,starts_at,ends_at,capacity,published,generated_from_website) values(case when w.offer='ladies' then 'Ladies’ Solo' else 'Partner groups' end,case when w.offer='ladies' then 'Ladies’ Solo' else 'Partner groups' end,case when w.offer='ladies' then 'Anna Daniel' else 'Rick Daniel' end,case when studio='solec' then 'Solec' else 'Gocław' end,start_at,start_at+case when w.offer='ladies' then interval '120 minutes' else interval '75 minutes' end,cap,true,true) returning * into c;
  end if;
  if c.cancelled or not c.published then raise exception 'CLASS_UNAVAILABLE';end if;
  finish_at:=c.ends_at;
  if exists(select 1 from school_crm.bookings x join school_crm.classes y on y.id=x.class_id left join school_crm.leads l on l.id=x.lead_id where x.status='Booked' and not y.cancelled and y.starts_at<finish_at and y.ends_at>start_at and (x.student_id=m.student_id or lower(l.email)=v_email)) then raise exception 'OVERLAPPING_BOOKING';end if;
  insert into school_crm.bookings(class_id,lead_id,student_id,membership_id,seats) values(c.id,w.lead_id,m.student_id,m.id,seats) returning id into booking;
  ids:=ids||jsonb_build_array(booking);
  insert into school_crm.history(student_id,lead_id,event,detail,actor) values(m.student_id,w.lead_id,'Customer booked class',c.group_name||' · '||c.starts_at::text,uid);
 end loop;
 result:=jsonb_build_object('booking_ids',ids,'booked',jsonb_array_length(ids));
 insert into school_crm.member_booking_requests(user_id,request_id,payload,result) values(uid,request,p_data,result);
 return result;
end $$;
revoke all on function public.member_portal(text,jsonb) from public,anon;
grant execute on function public.member_portal(text,jsonb) to authenticated;
-- A studio cancellation releases future package bookings and returns their classes.
create function school_crm.refund_cancelled_package_class() returns trigger language plpgsql set search_path='' as $$
declare b school_crm.bookings;begin
 if new.cancelled and not old.cancelled and new.starts_at>now() then
  for b in select * from school_crm.bookings where class_id=new.id and status='Booked' and package_reserved order by id loop
   perform school_crm.cancel_package_booking(b.id);
  end loop;
 end if;return new;
end $$;
revoke all on function school_crm.refund_cancelled_package_class() from public,anon,authenticated;
create trigger refund_cancelled_package_class after update of cancelled on school_crm.classes for each row execute function school_crm.refund_cancelled_package_class();
