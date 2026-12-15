-- Stripe sandbox payments remain separate from staff confirmation of class availability.
alter table school_crm.website_checkouts drop constraint website_checkouts_payment_mode_check;
alter table school_crm.website_checkouts add constraint website_checkouts_payment_mode_check check(payment_mode in ('preview','stripe_sandbox'));
alter table school_crm.website_checkouts add column if not exists payment_status text not null default 'due_at_venue' check(payment_status in ('due_at_venue','pending','paid','failed'));
alter table school_crm.website_checkouts add column if not exists preferred_schedule_selected boolean not null default true;
alter table school_crm.website_checkouts add column if not exists stripe_session_id text unique;
alter table school_crm.website_checkouts add column if not exists stripe_paid_at timestamptz;
create table if not exists stripe_sandbox.discount_reservations(code text primary key,checkout_id uuid not null references school_crm.website_checkouts(id),created_at timestamptz not null default now());
alter table stripe_sandbox.discount_reservations enable row level security;
revoke all on stripe_sandbox.discount_reservations from public,anon,authenticated;
create or replace function public.website_prepare_stripe_checkout(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;w school_crm.website_checkouts;
begin
 result:=public.website_checkout_inquiry(p_data);
 select * into w from school_crm.website_checkouts where id=(result->>'id')::uuid for update;
 if w.status<>'Pending review' then raise exception 'This order is already reviewed; contact the studio';end if;
 if w.payment_status='paid' then raise exception 'This order is already paid';end if;
 if w.discount_code is not null then
  perform pg_advisory_xact_lock(hashtextextended('stripe-discount:'||w.discount_code,0));
  if exists(select 1 from school_crm.discounts where code=w.discount_code and used_at is not null and used_checkout is distinct from w.id) then raise exception 'This discount has already been used';end if;
  insert into stripe_sandbox.discount_reservations(code,checkout_id) values(w.discount_code,w.id) on conflict(code) do nothing;
  if not exists(select 1 from stripe_sandbox.discount_reservations where code=w.discount_code and checkout_id=w.id) then raise exception 'This discount is reserved by another checkout';end if;
 end if;
 update school_crm.website_checkouts set payment_mode='stripe_sandbox',payment_status='pending',preferred_schedule_selected=coalesce((p_data->>'schedule_selected')::boolean,true) where id=w.id returning * into w;
 return jsonb_build_object('id',w.id,'total',w.total,'reference',w.reference,'email',w.email,'offer',w.offer,'kind',w.purchase_kind,'sessions',w.sessions,'people',case w.party when 'couple' then 2 else 1 end,'session_id',w.stripe_session_id);
end $$;
create or replace function public.website_attach_stripe_session(p_id uuid,p_session jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare w school_crm.website_checkouts;
begin
 select * into w from school_crm.website_checkouts where id=p_id for update;
 if not found or w.payment_mode<>'stripe_sandbox' or w.payment_status='paid' or p_session->>'client_reference_id' is distinct from w.id::text or coalesce(p_session->>'id','') not like 'cs_test_%' or p_session->>'currency' is distinct from 'pln' or (p_session->>'amount_total')::bigint is distinct from round(w.total*100)::bigint or p_session->>'livemode' is distinct from 'false' then raise exception 'Checkout session mismatch';end if;
 if w.stripe_session_id is not null and w.stripe_session_id<>p_session->>'id' then raise exception 'A checkout session already exists';end if;
 update school_crm.website_checkouts set stripe_session_id=p_session->>'id' where id=w.id;
 return jsonb_build_object('saved',true);
end $$;
create or replace function public.website_apply_stripe_session(p_session jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare w school_crm.website_checkouts;t school_crm.email_templates;context jsonb;
begin
 select * into w from school_crm.website_checkouts where stripe_session_id=p_session->>'id' for update;
 if not found then return jsonb_build_object('matched',false);end if;
 if p_session->>'livemode' is distinct from 'false' or p_session->>'mode' is distinct from 'payment' or p_session->>'client_reference_id' is distinct from w.id::text or p_session->'metadata'->>'checkout_id' is distinct from w.id::text or p_session->>'currency' is distinct from 'pln' or (p_session->>'amount_total')::bigint is distinct from round(w.total*100)::bigint then raise exception 'Payment verification mismatch';end if;
 if p_session->>'status'='expired' or p_session->>'event_type'='checkout.session.async_payment_failed' then
  if w.payment_status<>'paid' then update school_crm.website_checkouts set payment_status='failed' where id=w.id;delete from stripe_sandbox.discount_reservations where checkout_id=w.id;end if;
 end if;
 if p_session->>'payment_status' in ('paid','no_payment_required') and p_session->>'status'='complete' then
  if w.payment_status<>'paid' then
   if w.discount_code is not null then
    update school_crm.discounts set used_at=now(),used_checkout=w.id where code=w.discount_code and (used_at is null or used_checkout=w.id);
    if not found then raise exception 'Discount payment needs review';end if;
   end if;
   update school_crm.website_checkouts set payment_status='paid',stripe_paid_at=now() where id=w.id;
   insert into school_crm.history(lead_id,event,detail) values(w.lead_id,'Stripe sandbox payment verified',w.reference||' · '||w.total||' PLN. Test payment only; class details still require staff confirmation.');
  end if;
  context:=school_crm.request_email_details(w.lead_id,w.id)||jsonb_build_object('payment_mode','stripe_sandbox','payment_status','paid');
  select * into t from school_crm.email_templates where kind='payment' and language=coalesce((select email_language from school_crm.leads where id=w.lead_id),'en');
  if t.kind is not null then insert into school_crm.email_outbox(kind,entity_id,recipient,language,context,template,status)
  values('payment',w.id,w.email,t.language,context,to_jsonb(t),case when t.enabled then 'pending' else 'skipped' end) on conflict(kind,entity_id) do nothing;end if;
 end if;
 select * into w from school_crm.website_checkouts where id=w.id;
 return jsonb_build_object('matched',true,'id',w.id,'reference',w.reference,'status',w.payment_status,'total',w.total,'offer',w.offer,'kind',w.purchase_kind,'date',case when w.preferred_schedule_selected then w.starts_on end,'time',case when w.preferred_schedule_selected then w.preferred_time end,'studio',w.studio,'sessions',w.sessions);
end $$;
revoke all on function public.website_prepare_stripe_checkout(jsonb),public.website_attach_stripe_session(uuid,jsonb),public.website_apply_stripe_session(jsonb) from public,anon,authenticated;
grant execute on function public.website_prepare_stripe_checkout(jsonb),public.website_attach_stripe_session(uuid,jsonb),public.website_apply_stripe_session(jsonb) to service_role;
-- Preserve email detail fields and label Stripe payments independently of staff approval.
do $patch$ declare d text;anchor text:=' return jsonb_strip_nulls(details);';begin
 d:=pg_get_functiondef('school_crm.request_email_details(uuid,uuid)'::regprocedure);
 if position('w.payment_mode=''stripe_sandbox''' in d)=0 then
 if position(anchor in d)=0 then raise exception 'Unknown email summary version';end if;
 execute replace(d,anchor,' if w.id is not null and w.payment_mode=''stripe_sandbox'' then details:=details||jsonb_build_object(''payment_mode'',w.payment_mode,''payment_status'',w.payment_status,''purchased_at'',coalesce(w.stripe_paid_at,w.created_at));if not w.preferred_schedule_selected then details:=details||jsonb_build_object(''date'',null,''time'',null);end if;end if;'||anchor);
 end if;
 d:=pg_get_functiondef('public.crm_emails(text,jsonb)'::regprocedure);
 anchor:='if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then';
 if position('auth.role()=''service_role''' in d)=0 then
 if position(anchor in d)=0 then raise exception 'Unknown email service version';end if;
 execute replace(d,anchor,'if not (auth.role()=''service_role'' and p_action in (''claim'',''prepare'',''finish'')) and (auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid())) then');
 end if;
end $patch$;
grant execute on function public.crm_emails(text,jsonb) to service_role;

-- Staff still confirms availability, but cannot declare an unpaid Stripe order paid manually.
do $staff$ declare d text;begin
 d:=pg_get_functiondef('public.crm_staff(text,jsonb)'::regprocedure);
 if position('Stripe payment has not been verified' in d)=0 then
  if position('Confirm that payment was received outside this preview' in d)=0 then raise exception 'Unknown staff checkout version';end if;
  d:=replace(d,'if coalesce(p_data->>''payment_confirmed'',''false'')<>''true'' then','if w.payment_mode=''stripe_sandbox'' and w.payment_status<>''paid'' then raise exception ''Stripe payment has not been verified'';end if; if w.payment_mode<>''stripe_sandbox'' and coalesce(p_data->>''payment_confirmed'',''false'')<>''true'' then');
  d:=replace(d,'if w.discount_code is not null then','if w.discount_code is not null and w.payment_mode<>''stripe_sandbox'' then');
  d:=replace(d,'(w.created_at at time zone ''Europe/Warsaw'')','(coalesce(w.stripe_paid_at,w.created_at) at time zone ''Europe/Warsaw'')');
  execute d;
 end if;
end $staff$;

do $trial$ declare d text;begin
 d:=pg_get_functiondef('public.crm_trial_inquiry(jsonb)'::regprocedure);
 if position('''payment_mode'',''stripe_sandbox''' in d)=0 then execute replace(d,'''purchase_kind'',''trial'',''sessions'',1','''purchase_kind'',''trial'',''payment_mode'',case when p_data->>''payment_mode''=''stripe_sandbox'' then ''stripe_sandbox'' else null end,''sessions'',1');end if;
 d:=pg_get_functiondef('public.website_record_stripe_sandbox_event(jsonb)'::regprocedure);
 if position('checkout.session.expired' in d)=0 then execute replace(d,'''checkout.session.completed''','''checkout.session.expired'',''checkout.session.completed''');end if;
end $trial$;

create or replace function public.website_release_stripe_draft(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform 1 from school_crm.website_checkouts where id=p_id and payment_mode='stripe_sandbox' and payment_status<>'paid' and stripe_session_id is null for update;
 if found then delete from stripe_sandbox.discount_reservations where checkout_id=p_id;update school_crm.website_checkouts set payment_status='failed' where id=p_id;end if;
 return jsonb_build_object('saved',true);
end $$;
revoke all on function public.website_release_stripe_draft(uuid) from public,anon,authenticated;
grant execute on function public.website_release_stripe_draft(uuid) to service_role;
