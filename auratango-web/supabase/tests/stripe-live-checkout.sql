begin;
do $test$
declare input jsonb;result jsonb;session jsonb;state jsonb;v_id uuid;v_mode text;
begin
 foreach v_mode in array array['stripe_sandbox','stripe_live'] loop
  v_id:=gen_random_uuid();
  input:=jsonb_build_object('submission_id',v_id,'name','Synthetic mode test','email','mode-'||v_id||'@example.invalid','offer','partnered','party','solo','kind','trial','months',0,'date',((now() at time zone 'Europe/Warsaw')::date+10)::text,'time','16:15','studio','solec','payment_mode',v_mode);
  result:=public.website_prepare_stripe_checkout(input);
  if result->>'payment_mode'<>v_mode or (result->>'total')::numeric<>29 then raise exception 'Incorrect mode or total';end if;
  session:=jsonb_build_object('id',case v_mode when 'stripe_live' then 'cs_live_' else 'cs_test_' end||replace(v_id::text,'-',''),'livemode',v_mode='stripe_live','client_reference_id',v_id,'metadata',jsonb_build_object('checkout_id',v_id),'currency','pln','amount_total',2900,'mode','payment','status','complete','payment_status','paid');
  begin
   perform public.website_attach_stripe_session(v_id,session||jsonb_build_object('livemode',v_mode<>'stripe_live'));
   raise exception 'Accepted wrong environment';
  exception when others then if sqlerrm='Accepted wrong environment' then raise;end if;end;
  perform public.website_attach_stripe_session(v_id,session);
  begin
   perform public.website_apply_stripe_session(session||jsonb_build_object('livemode',v_mode<>'stripe_live'));
   raise exception 'Accepted wrong payment environment';
  exception when others then if sqlerrm='Accepted wrong payment environment' then raise;end if;end;
  state:=public.website_apply_stripe_session(session);
  perform public.website_apply_stripe_session(session);
  if state->>'status'<>'paid' or state->>'payment_mode'<>v_mode then raise exception 'Payment not reconciled';end if;
  if (select context->>'payment_mode' from school_crm.email_outbox where entity_id=v_id and kind='payment')<>v_mode then raise exception 'Incorrect email mode';end if;
  if (select count(*) from school_crm.email_outbox where entity_id=v_id and kind='payment')<>1 then raise exception 'Duplicate email';end if;
 end loop;
 if has_function_privilege('anon','public.website_prepare_stripe_checkout(jsonb)','execute') then raise exception 'Public checkout preparation';end if;
end $test$;
rollback;
