-- Queue only, no external email delivery; all synthetic records are rolled back.
begin;
do $test$
declare submission uuid:=gen_random_uuid(); email text:='email-details-'||gen_random_uuid()::text||'@example.invalid';result jsonb;lead uuid;class uuid;booking uuid;context jsonb;
begin
 result:=public.website_submit_request('checkout',jsonb_build_object('submission_id',submission,'reference','AT-SYNTHETIC','name','Synthetic email guest','email',email,'phone','48123456789','offer','partnered','kind','package','party','couple','months',3,'date',((now() at time zone 'Europe/Warsaw')::date+10)::text,'time','16:15','studio','solec','language','en'));
 context:=result->'job'->'context';
 if split_part(context->>'amount',' ',1)::numeric<>1320 or context->>'participants'<>'2' or context->>'sessions'<>'12' or context->>'reference'<>'AT-SYNTHETIC' or context->>'studio'<>'Solec · ul. Solec 38, Warszawa' then raise exception 'Incomplete request context: %',context;end if;
 if public.website_submit_request('checkout',jsonb_build_object('submission_id',submission,'name','Synthetic email guest','email',email,'phone','48123456789','offer','partnered','kind','package','party','couple','months',3,'date',((now() at time zone 'Europe/Warsaw')::date+10)::text,'time','16:15','studio','solec')) ? 'job' then raise exception 'Replayed order produced duplicate email';end if;
 result:=public.website_submit_request('contact',jsonb_build_object('submission_id',gen_random_uuid(),'name','Synthetic organiser','email',email,'reason','event','venue','Synthetic venue','message','Synthetic event requirements'));
 if result->'job' is null or result->'job'->'context'->>'preferences' not like '%Synthetic event requirements%' then raise exception 'Distinct request was suppressed or message omitted';end if;
 select lead_id into lead from school_crm.website_checkouts where id=submission;
 insert into school_crm.classes(group_name,class_type,instructor,room,starts_at,ends_at,capacity) values('Synthetic group','Partnered tango','Rick Daniel','Solec',now()+interval '10 days',now()+interval '10 days 75 minutes',10) returning id into class;
 insert into school_crm.bookings(class_id,lead_id,seats) values(class,lead,2) returning id into booking;
 select o.context into context from school_crm.email_outbox o where entity_id=booking and kind='booking';
 if context->>'teacher'<>'Rick Daniel' or split_part(context->>'amount',' ',1)::numeric<>1320 or context->>'email'<>email or context->>'participants'<>'2' or context->>'studio'<>'Solec · ul. Solec 38, Warszawa' then raise exception 'Incomplete booking context: %',context;end if;
end $test$;
rollback;
