-- Atomic package rescheduling: release the old place only if the new booking succeeds.
-- Apply after member-package-bookings.sql.
alter function public.member_portal(text,jsonb) rename to member_portal_before_booking_calendar;
revoke all on function public.member_portal_before_booking_calendar(text,jsonb) from public,anon,authenticated;
create function public.member_portal(p_action text default 'history',p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();e text;b school_crm.bookings;c school_crm.classes;prior school_crm.member_booking_requests;
 req uuid;payload jsonb;result jsonb;cancelled jsonb;
begin
 if p_action<>'package_reschedule' then return public.member_portal_before_booking_calendar(p_action,p_data);end if;
 select lower(email) into e from auth.users where id=u and email_confirmed_at is not null;
 if e is null then raise exception 'Verified sign-in required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(82734621);
 req:=(p_data->>'request_id')::uuid;if req is null then raise exception 'REQUEST_ID_REQUIRED';end if;
 payload:=jsonb_build_object('action',p_action,'data',p_data);
 select * into prior from school_crm.member_booking_requests where user_id=u and request_id=req;
 if found then if prior.payload<>payload then raise exception 'REQUEST_CHANGED';end if;return prior.result;end if;
 select x.* into b from school_crm.bookings x join school_crm.students s on s.id=x.student_id where x.id=(p_data->>'booking_id')::uuid and lower(s.email)=e for update of x;
 if not found or not b.package_reserved or b.status<>'Booked' then raise exception 'BOOKING_NOT_FOUND' using errcode='42501';end if;
 select * into c from school_crm.classes where id=b.class_id;
 if c.starts_at<now()+interval '24 hours' then raise exception 'RESCHEDULE_DEADLINE';end if;
 if jsonb_typeof(p_data->'slot') is distinct from 'object' then raise exception 'CHOOSE_CLASSES';end if;
 cancelled:=school_crm.cancel_package_booking(b.id);
 if not (cancelled->>'refunded')::boolean then raise exception 'RESCHEDULE_DEADLINE';end if;
 result:=public.member_portal_before_booking_calendar('package_book',jsonb_build_object('membership_id',b.membership_id,'request_id',gen_random_uuid(),'slots',jsonb_build_array(p_data->'slot')));
 result:=result||jsonb_build_object('rescheduled_from',b.id);
 insert into school_crm.member_booking_requests(user_id,request_id,payload,result) values(u,req,payload,result);
 insert into school_crm.history(student_id,lead_id,event,detail,actor) values(b.student_id,b.lead_id,'Booking rescheduled','Booking '||b.id::text||' moved to '||(result->'booking_ids'->>0)||'; no additional package class used',u);
 return result;
end $$;
revoke all on function public.member_portal(text,jsonb) from public,anon;
grant execute on function public.member_portal(text,jsonb) to authenticated;
