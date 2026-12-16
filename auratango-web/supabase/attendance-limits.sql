-- Shared attendance limits for public checkout and staff bookings.
create table school_crm.studio_attendance_limits(studio text primary key check(studio in ('goclaw','solec')),capacity integer not null check(capacity between 1 and 200));
insert into school_crm.studio_attendance_limits values('goclaw',12),('solec',15);
create table school_crm.attendance_overrides(offer text not null check(offer in ('partnered','ladies')),studio text not null references school_crm.studio_attendance_limits(studio),class_date date not null,class_time time not null,capacity integer not null check(capacity between 0 and 200),primary key(offer,studio,class_date,class_time));
alter table school_crm.studio_attendance_limits enable row level security;
alter table school_crm.attendance_overrides enable row level security;
revoke all on school_crm.studio_attendance_limits,school_crm.attendance_overrides from public,anon,authenticated;

create function school_crm.slot_capacity(p_offer text,p_studio text,p_date date,p_time time) returns integer language sql volatile set search_path='' as $$
 select coalesce((select capacity from school_crm.attendance_overrides where offer=p_offer and studio=p_studio and class_date=p_date and class_time=p_time),
 (select min(capacity) from school_crm.classes c where not cancelled and (case when lower(c.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=p_offer and lower(c.class_type) not like '%private%' and (case when lower(c.room) like '%solec%' then 'solec' else 'goclaw' end)=p_studio and (c.starts_at at time zone 'Europe/Warsaw')::date=p_date and (c.starts_at at time zone 'Europe/Warsaw')::time=p_time),
 (select capacity from school_crm.studio_attendance_limits where studio=p_studio),0);
$$;
create function school_crm.slot_occupancy(p_offer text,p_studio text,p_date date,p_time time,p_checkout uuid default null,p_booking uuid default null,p_lead uuid default null) returns integer language sql volatile set search_path='' as $$
 select ((select coalesce(sum(case when w.party='couple' then 2 else 1 end),0) from school_crm.website_checkouts w
 where w.offer=p_offer and w.studio=p_studio and w.starts_on=p_date and w.preferred_time=p_time and w.preferred_schedule_selected and w.status<>'Declined' and w.booking_id is null
 and (p_checkout is null or w.id<>p_checkout) and (p_lead is null or w.lead_id<>p_lead)
 and (w.payment_status='paid' or w.payment_status='pending' and (w.stripe_session_id is not null or w.created_at>now()-interval '5 minutes')))
 + (select coalesce(sum(b.seats),0) from school_crm.bookings b join school_crm.classes c on c.id=b.class_id where b.status='Booked' and not c.cancelled and (p_booking is null or b.id<>p_booking)
 and lower(c.class_type) not like '%private%' and (case when lower(c.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=p_offer and (case when lower(c.room) like '%solec%' then 'solec' else 'goclaw' end)=p_studio and (c.starts_at at time zone 'Europe/Warsaw')::date=p_date and (c.starts_at at time zone 'Europe/Warsaw')::time=p_time))::integer;
$$;
create function school_crm.enforce_checkout_attendance() returns trigger language plpgsql set search_path='' as $$
declare cap integer; used integer;
begin
 if new.offer not in ('partnered','ladies') or new.status='Declined' or new.payment_status='failed' or not new.preferred_schedule_selected then return new;end if;
 if new.preferred_time is null and new.payment_status='due_at_venue' then return new;end if;
 if new.preferred_time is null then raise exception 'Choose a class date and time' using errcode='P0001';end if;
 if not ((new.offer='partnered' and extract(dow from new.starts_on)=6 and new.preferred_time in ('15:00'::time,'16:15'::time,'17:30'::time)) or (new.offer='ladies' and extract(dow from new.starts_on) in (0,6) and new.preferred_time='10:00'::time))
 and not exists(select 1 from school_crm.classes c where not c.cancelled and c.published and (c.starts_at at time zone 'Europe/Warsaw')::date=new.starts_on and (c.starts_at at time zone 'Europe/Warsaw')::time=new.preferred_time and (case when lower(c.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=new.offer and (case when lower(c.room) like '%solec%' then 'solec' else 'goclaw' end)=new.studio) then raise exception 'Choose a valid scheduled class';end if;
 perform pg_advisory_xact_lock(82734621);
 cap:=school_crm.slot_capacity(new.offer,new.studio,new.starts_on,new.preferred_time);
 used:=school_crm.slot_occupancy(new.offer,new.studio,new.starts_on,new.preferred_time,new.id,null,null);
 if new.booking_id is null and used+(case when new.party='couple' then 2 else 1 end)>cap then raise exception 'CLASS_FULL' using errcode='P0001';end if;
 return new;
end $$;
create trigger website_attendance_guard before insert or update on school_crm.website_checkouts for each row execute function school_crm.enforce_checkout_attendance();

create function school_crm.enforce_staff_attendance() returns trigger language plpgsql set search_path='' as $$
declare c school_crm.classes;o text;s text;d date;t time;
begin
 if new.status<>'Booked' then return new;end if;
 perform pg_advisory_xact_lock(82734621);
 select * into c from school_crm.classes where id=new.class_id;
 if lower(c.class_type) like '%private%' then return new;end if;
 o:=case when lower(c.class_type) like '%ladies%' then 'ladies' else 'partnered' end;s:=case when lower(c.room) like '%solec%' then 'solec' else 'goclaw' end;d:=(c.starts_at at time zone 'Europe/Warsaw')::date;t:=(c.starts_at at time zone 'Europe/Warsaw')::time;
 if school_crm.slot_occupancy(o,s,d,t,null,new.id,new.lead_id)+new.seats>school_crm.slot_capacity(o,s,d,t) then raise exception 'CLASS_FULL' using errcode='P0001';end if;
 return new;
end $$;
create trigger staff_attendance_guard before insert or update on school_crm.bookings for each row execute function school_crm.enforce_staff_attendance();

create function school_crm.enforce_class_attendance() returns trigger language plpgsql set search_path='' as $$
declare o text;s text;d date;t time;
begin
 if new.cancelled or lower(new.class_type) like '%private%' then return new;end if;
 perform pg_advisory_xact_lock(82734621);
 o:=case when lower(new.class_type) like '%ladies%' then 'ladies' else 'partnered' end;s:=case when lower(new.room) like '%solec%' then 'solec' else 'goclaw' end;d:=(new.starts_at at time zone 'Europe/Warsaw')::date;t:=(new.starts_at at time zone 'Europe/Warsaw')::time;
 if school_crm.slot_occupancy(o,s,d,t)>school_crm.slot_capacity(o,s,d,t) or school_crm.slot_occupancy(o,s,d,t)>new.capacity then raise exception 'The limit cannot be below occupied or reserved places';end if;
 return new;
end $$;
create trigger class_attendance_guard after insert or update on school_crm.classes for each row execute function school_crm.enforce_class_attendance();

create function public.website_booking_availability(p_offer text,p_studio text,p_month date) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_offer not in ('partnered','ladies') or p_studio not in ('goclaw','solec') or p_month is null or p_month<date_trunc('month',now())::date-interval '1 month' or p_month>current_date+interval '2 years' then raise exception 'Invalid availability request';end if;
 select coalesce(jsonb_agg(jsonb_build_object('date',d::date,'time',t::time,'capacity',cap,'remaining',greatest(0,cap-used)) order by d,t),'[]') into result
 from generate_series(date_trunc('month',p_month)::date,(date_trunc('month',p_month)+interval '1 month - 1 day')::date,interval '1 day') d
 cross join lateral unnest(case when p_offer='partnered' then array['15:00','16:15','17:30'] else array['10:00'] end) t
 cross join lateral (select school_crm.slot_capacity(p_offer,p_studio,d::date,t::time) cap,school_crm.slot_occupancy(p_offer,p_studio,d::date,t::time) used) counts
 where extract(dow from d)=6 or p_offer='ladies' and extract(dow from d)=0;
 return result;
end $$;
revoke all on function public.website_booking_availability(text,text,date) from public;
grant execute on function public.website_booking_availability(text,text,date) to anon,authenticated,service_role;

create function public.crm_capacity(p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare r record;cap integer;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(82734621);
 if p_action='capacity_default_save' then
  update school_crm.studio_attendance_limits set capacity=(p_data->>'capacity')::integer where studio=p_data->>'studio';if not found then raise exception 'Choose a studio';end if;
 elsif p_action='capacity_override_save' then
  insert into school_crm.attendance_overrides values(p_data->>'offer',p_data->>'studio',(p_data->>'date')::date,(p_data->>'time')::time,(p_data->>'capacity')::integer) on conflict(offer,studio,class_date,class_time) do update set capacity=excluded.capacity;
 elsif p_action='capacity_override_remove' then
  delete from school_crm.attendance_overrides where offer=p_data->>'offer' and studio=p_data->>'studio' and class_date=(p_data->>'date')::date and class_time=(p_data->>'time')::time;
 elsif p_action<>'capacity_list' then raise exception 'Invalid action';end if;
 -- Never reduce a limit below already occupied/held places.
 if p_action<>'capacity_list' then
  for r in select distinct offer,studio,starts_on d,preferred_time t from school_crm.website_checkouts where offer in ('partnered','ladies') and starts_on>=current_date and preferred_schedule_selected
   union select case when lower(class_type) like '%ladies%' then 'ladies' else 'partnered' end,case when lower(room) like '%solec%' then 'solec' else 'goclaw' end,(starts_at at time zone 'Europe/Warsaw')::date,(starts_at at time zone 'Europe/Warsaw')::time from school_crm.classes where not cancelled and starts_at>=now() and lower(class_type) not like '%private%'
  loop
   if school_crm.slot_occupancy(r.offer,r.studio,r.d,r.t)>school_crm.slot_capacity(r.offer,r.studio,r.d,r.t) then raise exception 'The limit cannot be below occupied or reserved places';end if;
  end loop;
 end if;
 return jsonb_build_object('defaults',(select jsonb_agg(to_jsonb(x) order by studio) from school_crm.studio_attendance_limits x),'overrides',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('occupied',school_crm.slot_occupancy(offer,studio,class_date,class_time)) order by class_date,class_time) from school_crm.attendance_overrides x where class_date>=current_date),'[]'));
end $$;
revoke all on function public.crm_capacity(text,jsonb) from public,anon;
grant execute on function public.crm_capacity(text,jsonb) to authenticated;
revoke all on function school_crm.slot_capacity(text,text,date,time),school_crm.slot_occupancy(text,text,date,time,uuid,uuid,uuid),school_crm.enforce_checkout_attendance(),school_crm.enforce_staff_attendance(),school_crm.enforce_class_attendance() from public,anon,authenticated;

