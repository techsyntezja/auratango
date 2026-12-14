-- Service-only, idempotent sandbox event inbox. No payment or booking mutations.
create schema if not exists stripe_sandbox;
revoke all on schema stripe_sandbox from public,anon,authenticated;
grant usage on schema stripe_sandbox to service_role;
create table if not exists stripe_sandbox.events(
 id text primary key check(id ~ '^evt_[a-zA-Z0-9]+$'),
 event_type text not null,
 stripe_created bigint not null,
 object_id text not null,
 account_id text,
 received_at timestamptz not null default now()
);
alter table stripe_sandbox.events enable row level security;
revoke all on stripe_sandbox.events from public,anon,authenticated;
grant insert,select on stripe_sandbox.events to service_role;
create or replace function public.website_record_stripe_sandbox_event(p_event jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if p_event->>'type' not in ('checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','payment_intent.succeeded','payment_intent.payment_failed','charge.refunded') then raise exception 'Unsupported sandbox event';end if;
 insert into stripe_sandbox.events(id,event_type,stripe_created,object_id,account_id)
 values(p_event->>'id',p_event->>'type',(p_event->>'created')::bigint,left(p_event->>'object_id',200),left(p_event->>'account_id',200)) on conflict(id) do nothing;
 return jsonb_build_object('received',true);
end $$;
revoke all on function public.website_record_stripe_sandbox_event(jsonb) from public,anon,authenticated;
grant execute on function public.website_record_stripe_sandbox_event(jsonb) to service_role;
