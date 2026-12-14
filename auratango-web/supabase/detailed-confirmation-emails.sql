-- Build email summaries from persisted records; never from browser-supplied prices.
create or replace function school_crm.request_email_details(p_lead uuid,p_submission uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare l school_crm.leads;w school_crm.website_checkouts;details jsonb;message text;
begin
 select * into l from school_crm.leads where id=p_lead;
 if not found then return '{}'::jsonb;end if;
 details:=jsonb_build_object('name',l.name,'email',l.email,'phone',l.phone,'reference',p_submission::text,'preferences',l.preference);
 select * into w from school_crm.website_checkouts where id=p_submission and lead_id=l.id;
 if found then
  details:=details||jsonb_build_object('reference',w.reference,'purchase_kind',w.purchase_kind,'purchased_at',w.created_at,'offer',w.offer,'class',case w.offer when 'ladies' then 'Ladies’ Solo' when 'private' then 'Private class' else 'Partnered tango' end,'months',w.months,'sessions',w.sessions,'participants',case w.party when 'couple' then 2 else 1 end,'date',w.starts_on::text,'time',to_char(w.preferred_time,'HH24:MI'),'studio',case w.studio when 'solec' then 'Solec · ul. Solec 38, Warszawa' when 'goclaw' then 'Gocław · ul. Abrahama 12, Warszawa' else w.studio end,'teacher',case w.teacher when 'anna' then 'Anna Daniel' when 'rick' then 'Rick Daniel' else null end,'base_price',w.base_price::text||' PLN','discount','− '||w.discount_amount::text||' PLN','amount',w.total::text||' PLN','payment_status',case when w.status='Confirmed by staff' then 'paid' else 'due_at_venue' end);
 else
  select detail into message from school_crm.history where lead_id=l.id and event='Contact request received' order by created_at limit 1;
  details:=details||jsonb_build_object('class',case when l.source='Website trial' then 'Trial class request' else l.source end,'is_contact',l.source in ('Event invitation','Cooperation'),'preferences',coalesce(message,l.preference));
 end if;
 return jsonb_strip_nulls(details);
end $$;
revoke all on function school_crm.request_email_details(uuid,uuid) from public,anon,authenticated;

create or replace function school_crm.booking_email_details(p_booking uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare b school_crm.bookings;w school_crm.website_checkouts;m school_crm.memberships;details jsonb;
begin
 select * into b from school_crm.bookings where id=p_booking;
 if not found then return '{}'::jsonb;end if;
 select * into w from school_crm.website_checkouts where booking_id=b.id or (b.lead_id is not null and lead_id=b.lead_id) order by (booking_id=b.id) desc nulls last,created_at desc limit 1;
 if found then details:=school_crm.request_email_details(w.lead_id,w.id);else
  select jsonb_strip_nulls(jsonb_build_object('name',coalesce(s.name,l.name),'email',coalesce(s.email,l.email),'phone',coalesce(s.phone,l.phone))) into details
  from school_crm.bookings x left join school_crm.students s on s.id=x.student_id left join school_crm.leads l on l.id=x.lead_id where x.id=b.id;
 end if;
 if b.membership_id is not null then
  select * into m from school_crm.memberships where id=b.membership_id;
  if found then details:=details||jsonb_build_object('valid_from',m.starts_on::text,'valid_through',m.expires_on::text,'sessions',m.total_sessions,'package',m.plan);end if;
 end if;
 return details||jsonb_build_object('participants',b.seats);
end $$;
revoke all on function school_crm.booking_email_details(uuid) from public,anon,authenticated;

do $migration$
declare definition text;updated text;
begin
 select pg_get_functiondef('request_delivery.submit(text,jsonb)'::regprocedure) into definition;
 updated:=replace(definition,'v_existing boolean;v_submission uuid;','v_existing boolean;v_submission uuid;v_email_entity uuid;');
 -- A trial review can already have created a lead. Its final checkout needs its
 -- own complete receipt, while replaying a completed checkout stays idempotent.
 updated:=replace(updated,'select exists(select 1 from school_crm.leads where submission_id=v_submission) or exists(select 1 from school_crm.website_checkouts where id=v_submission) into v_existing;',
 'select case when p_kind=''checkout'' then exists(select 1 from school_crm.website_checkouts where id=v_submission) else exists(select 1 from school_crm.leads where submission_id=v_submission) end into v_existing;');
 updated:=replace(updated,'insert into school_crm.email_outbox(kind,entity_id,recipient,language,context,template,status,error)',
 'v_email_entity:=case when p_kind=''checkout'' then gen_random_uuid() else v_submission end; insert into school_crm.email_outbox(kind,entity_id,recipient,language,context,template,status,error)');
 updated:=replace(updated,'values(''request'',v_submission,v_lead.email,v_lead.email_language,jsonb_build_object(''name'',v_lead.name,''reference'',v_submission::text),to_jsonb(v_template),',
 'values(''request'',v_email_entity,v_lead.email,v_lead.email_language,school_crm.request_email_details(v_lead.id,v_submission),to_jsonb(v_template),');
 -- Distinct legitimate requests each receive their details. Submission-ID
 -- replay protection above prevents duplicate messages for the same request.
 updated:=replace(updated,'when exists(select 1 from school_crm.email_outbox where kind=''request'' and recipient=v_lead.email and created_at>now()-interval ''15 minutes'' and status<>''skipped'') then ''skipped'' ', '');
 updated:=replace(updated,'when exists(select 1 from school_crm.email_outbox where kind=''request'' and recipient=v_lead.email and created_at>now()-interval ''15 minutes'' and status<>''skipped'') then ''A recent request receipt already exists'' ', '');
 if position('school_crm.request_email_details(v_lead.id,v_submission)' in updated)=0 or position('v_email_entity:=' in updated)=0 then raise exception 'Unexpected request email function';end if;
 execute updated;
 select pg_get_functiondef('school_crm.queue_confirmation_email()'::regprocedure) into definition;
 updated:=replace(definition,'select * into t from school_crm.email_templates where kind=v_kind',
 'if v_kind=''booking'' then v_context:=school_crm.booking_email_details(new.id)||v_context; else v_context:=school_crm.request_email_details(new.lead_id,new.id)||v_context;end if; select * into t from school_crm.email_templates where kind=v_kind');
 updated:=replace(updated,'''studio'',c.room','''studio'',case when lower(c.room)=''solec'' then ''Solec · ul. Solec 38, Warszawa'' when lower(c.room) in (''goclaw'',''gocław'') then ''Gocław · ul. Abrahama 12, Warszawa'' else c.room end');
 if updated=definition then raise exception 'Unexpected booking email function';end if;
 execute updated;
end $migration$;
