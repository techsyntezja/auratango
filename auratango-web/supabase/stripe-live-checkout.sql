-- Preserve sandbox records while accepting verified live payments independently.
alter table school_crm.website_checkouts drop constraint website_checkouts_payment_mode_check;
alter table school_crm.website_checkouts add constraint website_checkouts_payment_mode_check check(payment_mode in ('preview','stripe_sandbox','stripe_live'));
alter table stripe_sandbox.events add column livemode boolean not null default false;
do $patch$
declare d text;signature text;
begin
 foreach signature in array array['public.website_prepare_stripe_checkout(jsonb)','public.website_attach_stripe_session(uuid,jsonb)','public.website_apply_stripe_session(jsonb)','public.website_release_stripe_draft(uuid)','public.website_checkout_inquiry(jsonb)','school_crm.request_email_details(uuid,uuid)','public.crm_staff(text,jsonb)'] loop
  d:=pg_get_functiondef(signature::regprocedure);
  d:=replace(d,'payment_mode=''stripe_sandbox''','payment_mode in (''stripe_sandbox'',''stripe_live'')');
  d:=replace(d,'payment_mode<>''stripe_sandbox''','payment_mode not in (''stripe_sandbox'',''stripe_live'')');
  if signature='public.website_prepare_stripe_checkout(jsonb)' then
   d:=replace(d,'payment_mode in (''stripe_sandbox'',''stripe_live''),payment_status=','payment_mode=case when p_data->>''payment_mode''=''stripe_live'' then ''stripe_live'' else ''stripe_sandbox'' end,payment_status=');
   d:=replace(d,'''session_id'',w.stripe_session_id','''session_id'',w.stripe_session_id,''payment_mode'',w.payment_mode');
   d:=replace(d,'if w.payment_status=''paid'' then','if w.stripe_session_id is not null and w.payment_mode is distinct from coalesce(p_data->>''payment_mode'',''stripe_sandbox'') then raise exception ''Stripe environment mismatch'';end if; if w.payment_status=''paid'' then');
  end if;
  d:=replace(d,'coalesce(p_session->>''id'','''') not like ''cs_test_%''','not (case when w.payment_mode=''stripe_live'' then coalesce(p_session->>''id'','''') like ''cs_live_%'' else coalesce(p_session->>''id'','''') like ''cs_test_%'' end)');
  d:=replace(d,'p_session->>''livemode'' is distinct from ''false''','p_session->>''livemode'' is distinct from (w.payment_mode=''stripe_live'')::text');
  d:=replace(d,'''payment_mode'',''stripe_sandbox'',''payment_status'',''paid''','''payment_mode'',w.payment_mode,''payment_status'',''paid''');
  d:=replace(d,'''Stripe sandbox payment verified''','case when w.payment_mode=''stripe_live'' then ''Stripe payment verified'' else ''Stripe sandbox payment verified'' end');
  d:=replace(d,'Test payment only; class details still require staff confirmation.','Class details still require staff confirmation.');
  d:=replace(d,'''status'',w.payment_status,','''status'',w.payment_status,''payment_mode'',w.payment_mode,');
  execute d;
 end loop;
 d:=pg_get_functiondef('public.website_record_stripe_sandbox_event(jsonb)'::regprocedure);
 d:=replace(d,'object_id,account_id)','object_id,account_id,livemode)');
 d:=replace(d,'left(p_event->>''account_id'',200))','left(p_event->>''account_id'',200),coalesce((p_event->>''livemode'')::boolean,false))');
 execute d;
end $patch$;
