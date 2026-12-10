-- Synthetic records and history are always rolled back. No email service is called.
begin;
do $test$
declare
 v_email text:='quota-'||gen_random_uuid()::text||'@example.invalid';
 v_phone text:='481'||lpad((floor(random()*1000000000))::bigint::text,9,'0');
 trial_id uuid:=gen_random_uuid(); contact_id uuid:=gen_random_uuid(); payload jsonb; blocked boolean;
begin
 insert into school_crm.leads(name,email,phone,source)
 select 'Synthetic quota test',v_email,v_phone,'Website checkout' from generate_series(1,12);
 -- Bookings must not consume either enquiry allowance.
 payload:=jsonb_build_object('submission_id',trial_id,'name','Synthetic quota test','phone',v_phone,'contact_method','Phone','consent',true);
 perform public.crm_trial_inquiry(payload);
 for i in 2..5 loop
  perform public.crm_trial_inquiry(payload||jsonb_build_object('submission_id',gen_random_uuid()));
 end loop;
 -- Replaying an existing submission is still allowed at the limit.
 perform public.crm_trial_inquiry(payload);
 blocked:=false;
 begin
  perform public.crm_trial_inquiry(payload||jsonb_build_object('submission_id',gen_random_uuid()));
 exception when others then
  if sqlerrm<>'Too many inquiries. Please contact the studio directly.' then raise; end if;
  blocked:=true;
 end;
 if not blocked then raise exception 'Trial abuse limit no longer enforced'; end if;
 -- Trial enquiries must not consume the contact allowance either.
 payload:=jsonb_build_object('submission_id',contact_id,'name','Synthetic quota test','email',v_email,'phone',v_phone,'reason','cooperation','message','Synthetic transactional quota test');
 perform public.crm_contact_inquiry(payload);
 for i in 2..5 loop
  perform public.crm_contact_inquiry(payload||jsonb_build_object('submission_id',gen_random_uuid(),'reason','event','venue','Synthetic test venue'));
 end loop;
 perform public.crm_contact_inquiry(payload);
 blocked:=false;
 begin
  perform public.crm_contact_inquiry(payload||jsonb_build_object('submission_id',gen_random_uuid()));
 exception when others then
  if sqlerrm<>'Too many inquiries. Please contact the studio directly.' then raise; end if;
  blocked:=true;
 end;
 if not blocked then raise exception 'Contact abuse limit no longer enforced'; end if;
 update school_crm.leads set created_at=now()-interval '25 hours'
 where name='Synthetic quota test' and submission_id in (trial_id,contact_id);
 -- One expired record frees one slot in each flow.
 perform public.crm_trial_inquiry(jsonb_build_object('submission_id',gen_random_uuid(),'name','Synthetic quota test','phone',v_phone,'contact_method','Phone','consent',true));
 perform public.crm_contact_inquiry(payload||jsonb_build_object('submission_id',gen_random_uuid()));
end $test$;
rollback;

