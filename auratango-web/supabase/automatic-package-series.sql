-- New paid group packages reserve their complete weekly series atomically.
alter table school_crm.website_checkouts add column automatic_booking_series jsonb;
alter function public.website_auto_confirm_checkout(uuid) rename to website_auto_confirm_before_series;
revoke all on function public.website_auto_confirm_before_series(uuid) from public,anon,authenticated,service_role;
create function public.website_auto_confirm_checkout(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare w school_crm.website_checkouts;c school_crm.classes;result jsonb;slots jsonb:='[]';ids jsonb:='[]';skipped jsonb:='[]';item jsonb;
 d date;first_day date;last_day date;original_expiry date;cap integer;seats integer;matches integer;booking uuid;start_at timestamptz;finish_at timestamptz;reason text;
begin
 perform pg_advisory_xact_lock(82734621);
 select * into w from school_crm.website_checkouts where id=p_id for update;
 if not found then return jsonb_build_object('booking_status','not_found');end if;
 if w.automatic_booking_series is not null then return jsonb_build_object('booking_status','confirmed','booking_id',w.booking_id,'booking_ids',w.automatic_booking_series->'booking_ids','series',w.automatic_booking_series);end if;
 if w.purchase_kind<>'package' or w.offer not in ('partnered','ladies') or w.status<>'Pending review' or w.payment_status<>'paid'
  or w.payment_mode not in ('stripe_live','stripe_sandbox') or w.stripe_session_id is null or not w.preferred_schedule_selected or w.preferred_time is null then
  return public.website_auto_confirm_before_series(p_id);
 end if;
 begin
  if (w.starts_on+w.preferred_time) at time zone 'Europe/Warsaw'<=now() then raise exception 'SESSION_PAST';end if;
  if w.sessions not between 1 and 500 then raise exception 'INVALID_PACKAGE';end if;
  original_expiry:=w.starts_on+coalesce((w.package_snapshot->>'validity_days')::integer,w.months*28)-1;
  seats:=case when w.party='couple' then 2 else 1 end;
  for n in 0..(w.sessions+104) loop
   d:=w.starts_on+n*7;start_at:=(d+w.preferred_time) at time zone 'Europe/Warsaw';
   cap:=school_crm.slot_capacity(w.offer,w.studio,d,w.preferred_time);
   select count(*) into matches from school_crm.classes x where (x.starts_at at time zone 'Europe/Warsaw')::date=d and (x.starts_at at time zone 'Europe/Warsaw')::time=w.preferred_time
    and lower(x.class_type) not like '%private%' and (case when lower(x.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer
    and (case when lower(x.room) like '%solec%' then 'solec' else 'goclaw' end)=w.studio;
   c:=null;
   if matches=1 then select * into c from school_crm.classes x where (x.starts_at at time zone 'Europe/Warsaw')::date=d and (x.starts_at at time zone 'Europe/Warsaw')::time=w.preferred_time
    and lower(x.class_type) not like '%private%' and (case when lower(x.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer
    and (case when lower(x.room) like '%solec%' then 'solec' else 'goclaw' end)=w.studio;end if;
   finish_at:=coalesce(c.ends_at,start_at+case when w.offer='ladies' then interval '120 minutes' else interval '75 minutes' end);
   if matches>1 or coalesce(c.cancelled,false) or (c.id is not null and not c.published)
    or school_crm.slot_occupancy(w.offer,w.studio,d,w.preferred_time,w.id,null,w.lead_id)+seats>cap
    or (c.id is not null and (select coalesce(sum(b.seats),0) from school_crm.bookings b where b.class_id=c.id and b.status='Booked')+seats>case when c.generated_from_website then cap else c.capacity end)
    or exists(select 1 from school_crm.bookings b join school_crm.classes x on x.id=b.class_id left join school_crm.students s on s.id=b.student_id left join school_crm.leads l on l.id=b.lead_id
     where b.status='Booked' and not x.cancelled and x.starts_at<finish_at and x.ends_at>start_at and (lower(s.email)=lower(w.email) or lower(l.email)=lower(w.email))) then
     skipped:=skipped||jsonb_build_array(d);continue;
   end if;
   slots:=slots||jsonb_build_array(jsonb_build_object('date',d,'time',to_char(w.preferred_time,'HH24:MI'),'studio',w.studio));
   if jsonb_array_length(slots)=w.sessions then exit;end if;
  end loop;
  if jsonb_array_length(slots)<>w.sessions then raise exception 'SERIES_UNAVAILABLE';end if;
  first_day:=(slots->0->>'date')::date;last_day:=(slots->(w.sessions-1)->>'date')::date;
  update school_crm.website_checkouts set starts_on=first_day where id=w.id;
  result:=public.website_auto_confirm_before_series(w.id);
  if result->>'booking_status'<>'confirmed' then raise exception '%',coalesce(result->>'review_reason','SYSTEM_REVIEW');end if;
  select * into w from school_crm.website_checkouts x where x.id=p_id;
  update school_crm.memberships set expires_on=greatest(original_expiry+jsonb_array_length(skipped)*7,last_day) where id=w.membership_id;
  ids:=jsonb_build_array(w.booking_id);
  for item in select value from jsonb_array_elements(slots) with ordinality as s(value,i) where i>1 loop
   d:=(item->>'date')::date;start_at:=(d+w.preferred_time) at time zone 'Europe/Warsaw';cap:=school_crm.slot_capacity(w.offer,w.studio,d,w.preferred_time);
   c:=null;select * into c from school_crm.classes x where (x.starts_at at time zone 'Europe/Warsaw')::date=d and (x.starts_at at time zone 'Europe/Warsaw')::time=w.preferred_time
    and lower(x.class_type) not like '%private%' and (case when lower(x.class_type) like '%ladies%' then 'ladies' else 'partnered' end)=w.offer
    and (case when lower(x.room) like '%solec%' then 'solec' else 'goclaw' end)=w.studio for update;
   if c.id is null then
    insert into school_crm.classes(group_name,class_type,instructor,room,starts_at,ends_at,capacity,published,generated_from_website)
    values(case when w.offer='ladies' then 'Ladies’ Solo' else 'Partner groups' end,case when w.offer='ladies' then 'Ladies’ Solo' else 'Partner groups' end,
     case when w.offer='ladies' then 'Anna Daniel' else 'Rick Daniel' end,case when w.studio='solec' then 'Solec' else 'Gocław' end,start_at,start_at+case when w.offer='ladies' then interval '120 minutes' else interval '75 minutes' end,cap,true,true) returning * into c;
   elsif c.generated_from_website and c.capacity<>cap then update school_crm.classes set capacity=cap where id=c.id returning * into c;end if;
   insert into school_crm.bookings(class_id,lead_id,student_id,membership_id,seats) values(c.id,w.lead_id,w.student_id,w.membership_id,seats) returning id into booking;
   ids:=ids||jsonb_build_array(booking);
  end loop;
  update school_crm.website_checkouts set automatic_booking_series=jsonb_build_object('slots',slots,'booking_ids',ids,'skipped_dates',skipped) where id=w.id;
  insert into school_crm.history(lead_id,student_id,event,detail) values(w.lead_id,w.student_id,'Package series booked automatically',w.sessions||' weekly classes; '||jsonb_array_length(skipped)||' unavailable dates skipped.');
  return jsonb_build_object('booking_status','confirmed','booking_id',w.booking_id,'booking_ids',ids,'confirmed_automatically',true,'series',jsonb_build_object('slots',slots,'skipped_dates',skipped));
 exception when others then reason:=sqlerrm;end;
 update school_crm.website_checkouts set confirmation_review_reason='SERIES_UNAVAILABLE',auto_confirmation_attempted_at=now() where id=p_id;
 insert into school_crm.history(lead_id,event,detail) values(w.lead_id,'Package series needs review',left(reason,300));
 return jsonb_build_object('booking_status','manual_review','review_reason','SERIES_UNAVAILABLE');
end $$;
revoke all on function public.website_auto_confirm_checkout(uuid) from public,anon,authenticated;
grant execute on function public.website_auto_confirm_checkout(uuid) to service_role;
