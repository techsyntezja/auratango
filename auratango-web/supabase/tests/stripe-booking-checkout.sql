begin;
-- Synthetic checkout/payment reconciliation. No requests or emails leave the database.
do $test$
declare input jsonb;result jsonb;session jsonb;status jsonb;kind text;amount numeric;v_id uuid;mode text;count_emails integer;
begin
 foreach kind in array array['trial','package','private'] loop
  v_id:=gen_random_uuid();input:=jsonb_build_object('submission_id',v_id,'reference','AT-STRIPE-SYNTHETIC','name','Synthetic Stripe guest','email','stripe-'||v_id::text||'@example.invalid','phone','48123456789','offer',case kind when 'private' then 'private' else 'partnered' end,'kind',kind,'party','solo','months',case kind when 'package' then 3 else 0 end,'date',((now() at time zone 'Europe/Warsaw')::date+10)::text,'time','16:30','studio','solec','teacher','anna','language','en','total',1);
  result:=public.website_prepare_stripe_checkout(input);amount:=case kind when 'trial' then 29 when 'private' then 200 else 780 end;
  if (result->>'total')::numeric<>amount then raise exception 'Untrusted total accepted';end if;
  session:=jsonb_build_object('id','cs_test_'||replace(v_id::text,'-',''),'mode','payment','livemode',false,'client_reference_id',v_id,'metadata',jsonb_build_object('checkout_id',v_id),'currency','pln','amount_total',amount*100,'payment_status','unpaid','status','open');
  perform public.website_attach_stripe_session(v_id,session);
  status:=public.website_apply_stripe_session(session);if status->>'status'<>'pending' then raise exception 'Unpaid checkout fulfilled';end if;
  begin perform public.website_apply_stripe_session(session||jsonb_build_object('amount_total',1,'payment_status','paid','status','complete'));raise exception 'Tampered amount accepted';exception when others then if sqlerrm='Tampered amount accepted' then raise;end if;end;
  begin perform public.website_apply_stripe_session((session-'currency')||jsonb_build_object('payment_status','paid','status','complete'));raise exception 'Missing currency accepted';exception when others then if sqlerrm='Missing currency accepted' then raise;end if;end;
  session:=session||jsonb_build_object('payment_status','paid','status','complete');
  perform public.website_apply_stripe_session(session);perform public.website_apply_stripe_session(session);
  if (select payment_status<>'paid' or website_checkouts.status<>'Pending review' from school_crm.website_checkouts where website_checkouts.id=v_id) then raise exception 'Payment and booking states conflated';end if;
  select count(*) into count_emails from school_crm.email_outbox where entity_id=v_id and email_outbox.kind='payment';if count_emails<>1 then raise exception 'Duplicate or missing payment email';end if;
  if (select context->>'payment_mode'<>'stripe_sandbox' or context->>'payment_status'<>'paid' from school_crm.email_outbox where entity_id=v_id and email_outbox.kind='payment') then raise exception 'Incorrect receipt context';end if;
 end loop;
 if has_function_privilege('anon','public.website_prepare_stripe_checkout(jsonb)','execute') or has_function_privilege('authenticated','public.website_apply_stripe_session(jsonb)','execute') then raise exception 'Public payment mutation access';end if;
end $test$;

do $discount_test$
declare v_id uuid:=gen_random_uuid();v_other uuid:=gen_random_uuid();v_owner uuid;v_code text:='CHK_'||upper(replace(gen_random_uuid()::text,'-',''));input jsonb;result jsonb;session jsonb;
begin
 select user_id into v_owner from public.cms_admins limit 1;
 insert into school_crm.discounts(code,kind,value,class_type,starts_on,created_by) values(v_code,'fixed',10,'all',(now() at time zone 'Europe/Warsaw')::date,v_owner);
 input:=jsonb_build_object('submission_id',v_id,'name','Synthetic discount guest','email','stripe-'||v_id::text||'@example.invalid','offer','partnered','kind','package','party','solo','months',1,'date',((now() at time zone 'Europe/Warsaw')::date+10)::text,'time','16:15','studio','solec','discountCode',v_code);
 result:=public.website_prepare_stripe_checkout(input);if (result->>'total')::numeric<>250 then raise exception 'Discount total mismatch';end if;
 begin perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',v_other));raise exception 'Discount reservation bypassed';exception when others then if sqlerrm='Discount reservation bypassed' then raise;end if;end;
 session:=jsonb_build_object('id','cs_test_'||replace(v_id::text,'-',''),'mode','payment','livemode',false,'client_reference_id',v_id,'metadata',jsonb_build_object('checkout_id',v_id),'currency','pln','amount_total',25000,'payment_status','unpaid','status','expired');
 perform public.website_attach_stripe_session(v_id,session);perform public.website_apply_stripe_session(session);
 if exists(select 1 from stripe_sandbox.discount_reservations where checkout_id=v_id) then raise exception 'Expired reservation retained';end if;
 result:=public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',v_other));
 session:=session||jsonb_build_object('id','cs_test_'||replace(v_other::text,'-',''),'client_reference_id',v_other,'metadata',jsonb_build_object('checkout_id',v_other),'status','complete','payment_status','paid');
 perform public.website_attach_stripe_session(v_other,session);perform public.website_apply_stripe_session(session);
 if not exists(select 1 from school_crm.discounts where code=v_code and used_checkout=v_other and used_at is not null) then raise exception 'Paid discount was not consumed';end if;
end $discount_test$;


rollback;
