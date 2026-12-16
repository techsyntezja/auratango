-- One-hour private lessons reserve their teacher across both studios.
create function school_crm.private_time_busy(p_teacher text,p_start timestamp,p_exclude uuid default null)
returns boolean language sql volatile set search_path='' as $$
 select exists(select 1 from school_crm.website_checkouts w
 where w.offer='private' and w.teacher=p_teacher and w.id is distinct from p_exclude
 and w.status<>'Declined' and w.payment_status<>'failed'
 and (w.payment_status='paid' or w.payment_status='pending' and (w.stripe_session_id is not null or w.created_at>now()-interval '5 minutes')
 or w.payment_status='due_at_venue' and w.created_at>now()-interval '5 minutes')
 and tsrange(w.starts_on+w.preferred_time,w.starts_on+w.preferred_time+interval '1 hour','[)') && tsrange(p_start,p_start+interval '1 hour','[)'))
 or exists(select 1 from school_crm.classes c join school_crm.bookings b on b.class_id=c.id
 where b.status='Booked' and not c.cancelled and lower(c.class_type) like '%private%'
 and lower(c.instructor) like '%'||p_teacher||'%'
 and tstzrange(c.starts_at,c.ends_at,'[)') && tstzrange(p_start at time zone 'Europe/Warsaw',(p_start+interval '1 hour') at time zone 'Europe/Warsaw','[)'));
$$;
revoke all on function school_crm.private_time_busy(text,timestamp,uuid) from public,anon,authenticated;
create function school_crm.enforce_private_checkout() returns trigger language plpgsql set search_path='' as $$
begin
 if new.offer<>'private' or new.status='Declined' or new.payment_status='failed' then return new;end if;
 perform pg_advisory_xact_lock(82734621);
 if school_crm.private_time_busy(new.teacher,new.starts_on+new.preferred_time,new.id) then raise exception 'PRIVATE_SLOT_FULL' using errcode='P0001';end if;
 return new;
end $$;
create trigger private_checkout_guard before insert or update on school_crm.website_checkouts for each row execute function school_crm.enforce_private_checkout();
create function public.website_private_availability(p_teacher text,p_date date) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_teacher not in ('rick','anna') or p_date is null or p_date<current_date or p_date>current_date+730 then raise exception 'Invalid private date';end if;
 return (select jsonb_agg(jsonb_build_object('time',to_char(t,'HH24:MI'),'available',not school_crm.private_time_busy(p_teacher,t)))
 from generate_series(p_date+time '08:00',p_date+time '22:00',interval '30 minutes') t);
end $$;
revoke all on function public.website_private_availability(text,date) from public;
grant execute on function public.website_private_availability(text,date) to anon,authenticated,service_role;
