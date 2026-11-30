-- All fixtures and template edits roll back. No external email is sent.
begin;
do $$
declare admin_id uuid;lead_id uuid:=gen_random_uuid();class_id uuid:=gen_random_uuid();booking_id uuid:=gen_random_uuid();checkout_id uuid:=gen_random_uuid();job jsonb;frozen jsonb;
begin
 select user_id into admin_id from public.cms_admins limit 1;
 if admin_id is null then raise exception 'A staff admin is required for this test';end if;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 if jsonb_array_length(public.crm_emails('list')->'templates')<>12 then raise exception 'Admin template list failed';end if;
 insert into school_crm.leads(id,name,email,source,email_language) values(lead_id,'Email test','transaction-email-test@example.invalid','Test','uk');
 insert into school_crm.classes(id,group_name,class_type,instructor,room,starts_at,ends_at,capacity) values(class_id,'Test private lesson','Private class','Anna Daniel','Solec',now()+interval '10 days',now()+interval '10 days 1 hour',10);
 insert into school_crm.bookings(id,class_id,lead_id) values(booking_id,class_id,lead_id);
 insert into school_crm.website_checkouts(id,lead_id,reference,email,name,offer,purchase_kind,party,months,sessions,starts_on,studio,teacher,base_price,total) values(checkout_id,lead_id,'TEST-EMAIL','transaction-email-test@example.invalid','Email test','private','private','solo',0,1,current_date+10,'solec','anna',200,200);
 if exists(select 1 from school_crm.email_outbox where kind='payment' and entity_id=checkout_id) then raise exception 'Preview must not send payment email';end if;
 update school_crm.website_checkouts set status='Confirmed by staff' where id=checkout_id;
 update school_crm.website_checkouts set status='Confirmed by staff' where id=checkout_id;
 if (select count(*) from school_crm.email_outbox where entity_id in(booking_id,checkout_id))<>2 then raise exception 'Confirmation deduplication failed';end if;
 if exists(select 1 from school_crm.email_outbox where entity_id in(booking_id,checkout_id) and language<>'uk') then raise exception 'Wrong email language';end if;
 job:=public.crm_emails('claim',jsonb_build_object('entities',jsonb_build_array(booking_id)));
 if job->>'kind'<>'booking' or job->>'recipient'<>'transaction-email-test@example.invalid' then raise exception 'Wrong outbox job';end if;
 frozen:=public.crm_emails('prepare',jsonb_build_object('id',job->>'id','claim',job->>'claim_token','message',jsonb_build_object('subject','First','html','First','text','First')));
 frozen:=public.crm_emails('prepare',jsonb_build_object('id',job->>'id','claim',job->>'claim_token','message',jsonb_build_object('subject','Changed')));
 if frozen->>'subject'<>'First' then raise exception 'Retry payload must remain frozen';end if;
 perform public.crm_emails('finish',jsonb_build_object('id',job->>'id','claim',job->>'claim_token','provider_id','fixture-only'));
 if public.crm_emails('claim',jsonb_build_object('entities',jsonb_build_array(booking_id)))<>'null'::jsonb then raise exception 'Sent job must not be sent twice';end if;
 update school_crm.bookings set status='Cancelled' where id=booking_id;
 perform set_config('request.jwt.claim.sub','',true);
 begin perform public.crm_emails('list');raise exception 'Anonymous request was accepted';exception when insufficient_privilege then null;end;
end $$;
rollback;
