-- Run inside a transaction and ROLLBACK. No real emails or Stripe calls.
do $$
declare d date:=current_date+((6-extract(dow from current_date)::integer+7)%7)+371;
 input jsonb;w jsonb;first_id uuid:=gen_random_uuid();second_id uuid:=gen_random_uuid();class_id uuid;book_id uuid;lead uuid;admin uuid;used integer;
begin
 if (select capacity from school_crm.studio_attendance_limits where studio='solec')<>15 or (select capacity from school_crm.studio_attendance_limits where studio='goclaw')<>12 then raise exception 'Studio defaults mismatch';end if;
 insert into school_crm.attendance_overrides values('partnered','solec',d,'15:00',2);
 input:=jsonb_build_object('submission_id',first_id,'name','Synthetic capacity test','email',first_id||'@example.invalid','phone','48123456789','offer','partnered','kind','trial','party','couple','months',0,'date',d,'time','15:00','studio','solec','schedule_selected',true,'payment_mode','stripe_sandbox');
 w:=public.website_prepare_stripe_checkout(input);
 if school_crm.slot_occupancy('partnered','solec',d,'15:00')<>2 then raise exception 'Couple must occupy two seats';end if;
 begin perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',second_id,'email',second_id||'@example.invalid','party','solo'));raise exception 'Overflow accepted';exception when others then if sqlerrm<>'CLASS_FULL' then raise;end if;end;
 -- Retry is idempotent and does not consume extra seats.
 perform public.website_prepare_stripe_checkout(input);
 if school_crm.slot_occupancy('partnered','solec',d,'15:00')<>2 then raise exception 'Retry duplicated seats';end if;
 perform public.website_release_stripe_draft(first_id);
 if school_crm.slot_occupancy('partnered','solec',d,'15:00')<>0 then raise exception 'Failed checkout did not release';end if;
 perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',second_id,'email',second_id||'@example.invalid','party','solo'));
 begin perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',gen_random_uuid(),'email',gen_random_uuid()||'@example.invalid'));raise exception 'Couple used last single seat';exception when others then if sqlerrm<>'CLASS_FULL' then raise;end if;end;
 -- An attached Stripe session holds the seat until a verified expiry/failure.
 update school_crm.website_checkouts set stripe_session_id='cs_test_capacity_fixture',created_at=now()-interval '1 hour' where id=second_id;
 if school_crm.slot_occupancy('partnered','solec',d,'15:00')<>1 then raise exception 'Open checkout lost its seat';end if;
 update school_crm.website_checkouts set payment_status='failed' where id=second_id;
 perform public.website_prepare_stripe_checkout(input);
 update school_crm.website_checkouts set payment_status='paid' where id=first_id;
 -- Hand-off to the staff roster counts the same people once.
 insert into school_crm.classes(group_name,class_type,instructor,room,starts_at,ends_at,capacity) values('Synthetic capacity fixture','Couple group','Synthetic','Solec',(d+'15:00'::time) at time zone 'Europe/Warsaw',(d+'16:15'::time) at time zone 'Europe/Warsaw',2) returning id into class_id;
 select lead_id into lead from school_crm.website_checkouts where id=first_id;
 insert into school_crm.bookings(class_id,lead_id,seats) values(class_id,lead,2) returning id into book_id;
 update school_crm.website_checkouts set booking_id=book_id where id=first_id;
 if school_crm.slot_occupancy('partnered','solec',d,'15:00')<>2 then raise exception 'Staff confirmation counted twice';end if;
 begin update school_crm.classes set capacity=1 where id=class_id;raise exception 'Class capacity shrank below roster';exception when others then if sqlerrm='Class capacity shrank below roster' then raise;end if;end;
 select user_id into admin from public.cms_admins limit 1;
 if admin is null then raise exception 'Admin fixture missing';end if;
 perform set_config('request.jwt.claim.sub',admin::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',admin)::text,true);
 begin perform public.crm_capacity('capacity_override_save',jsonb_build_object('offer','partnered','studio','solec','date',d,'time','15:00','capacity',1));raise exception 'Admin reduced occupied limit';exception when others then if sqlerrm<>'The limit cannot be below occupied or reserved places' then raise;end if;end;
 update school_crm.bookings set status='Cancelled' where id=book_id;
 perform public.crm_capacity('capacity_override_save',jsonb_build_object('offer','partnered','studio','solec','date',d,'time','15:00','capacity',0));
 begin perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',gen_random_uuid(),'email',gen_random_uuid()||'@example.invalid','party','solo'));raise exception 'Closed date accepted booking';exception when others then if sqlerrm<>'CLASS_FULL' then raise;end if;end;
 if has_function_privilege('anon','public.crm_capacity(text,jsonb)','execute') or has_function_privilege('authenticated','school_crm.slot_occupancy(text,text,date,time,uuid,uuid,uuid)','execute') then raise exception 'Private capacity data exposed';end if;
 perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{}',true);
 begin perform public.crm_capacity('capacity_list');raise exception 'Anonymous admin access';exception when insufficient_privilege then null;end;
end $$;
select 'PASS: defaults, couples, overflow, retries, releases, staff hand-off, limit changes, closed dates and role isolation' as result;
