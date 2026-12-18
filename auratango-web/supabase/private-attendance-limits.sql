-- Private availability is teacher-wide, across both studios: one booking or closed.
create table school_crm.private_date_limits(
 teacher text not null check(teacher in ('rick','anna')),
 class_date date not null,class_time time not null,
 capacity integer not null check(capacity in (0,1)),
 primary key(teacher,class_date,class_time)
);
alter table school_crm.private_date_limits enable row level security;
revoke all on school_crm.private_date_limits from public,anon,authenticated;
alter function school_crm.private_time_busy(text,timestamp,uuid) rename to private_time_busy_before_date_limits;
create function school_crm.private_time_busy(p_teacher text,p_start timestamp,p_exclude uuid default null)
returns boolean language sql volatile set search_path='' as $$
 select school_crm.private_time_busy_before_date_limits(p_teacher,p_start,p_exclude)
 or exists(select 1 from school_crm.private_date_limits l where teacher=p_teacher and capacity=0
 and tsrange(l.class_date+l.class_time,l.class_date+l.class_time+interval '1 hour','[)') && tsrange(p_start,p_start+interval '1 hour','[)'));
$$;
revoke all on function school_crm.private_time_busy(text,timestamp,uuid) from public,anon,authenticated;
alter function public.crm_capacity(text,jsonb) rename to crm_capacity_before_private_limits;
revoke all on function public.crm_capacity_before_private_limits(text,jsonb) from public,anon,authenticated;
create function public.crm_capacity(p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;teacher_id text;d date;t time;cap integer;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(82734621);
 if p_data->>'offer' in ('private_rick','private_anna') then
  teacher_id:=replace(p_data->>'offer','private_','');d:=(p_data->>'date')::date;t:=(p_data->>'time')::time;
  if d is null or t is null then raise exception 'Choose a date and time';end if;
  if p_action='capacity_override_save' then
   cap:=(p_data->>'capacity')::integer;
   if cap is null or cap not in (0,1) then raise exception 'Private lessons allow one booking per teacher, or 0 to close the time.';end if;
   if cap=0 and school_crm.private_time_busy_before_date_limits(teacher_id,d+t) then raise exception 'This teacher already has a booking at this time. Cancel or reschedule it first.';end if;
   insert into school_crm.private_date_limits values(teacher_id,d,t,cap) on conflict(teacher,class_date,class_time) do update set capacity=excluded.capacity;
  elsif p_action='capacity_override_remove' then
   delete from school_crm.private_date_limits where teacher=teacher_id and class_date=d and class_time=t;
  else raise exception 'Invalid private limit action';end if;
  result:=public.crm_capacity_before_private_limits('capacity_list','{}');
 else result:=public.crm_capacity_before_private_limits(p_action,p_data);
 end if;
 return jsonb_set(result,'{overrides}',coalesce(result->'overrides','[]')||coalesce((select jsonb_agg(jsonb_build_object('offer','private_'||teacher,'studio','all','class_date',class_date,'class_time',class_time,'capacity',capacity,'occupied',case when school_crm.private_time_busy_before_date_limits(teacher,class_date+class_time) then 1 else 0 end) order by class_date,class_time) from school_crm.private_date_limits where class_date>=current_date),'[]'));
end $$;
revoke all on function public.crm_capacity(text,jsonb) from public,anon;
grant execute on function public.crm_capacity(text,jsonb) to authenticated;
