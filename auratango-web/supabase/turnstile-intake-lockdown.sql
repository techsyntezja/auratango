-- Apply ONLY after /api/request is deployed with SUPABASE_SECRET_KEY configured.
-- Required before enabling Turnstile: public RPCs must not bypass Siteverify.
begin;
revoke usage on schema request_delivery from public,anon,authenticated;
revoke execute on function request_delivery.submit(text,jsonb) from public,anon,authenticated;
revoke execute on function request_delivery.finish(uuid,uuid,text,text) from public,anon,authenticated;
grant usage on schema request_delivery to service_role;
grant execute on function request_delivery.submit(text,jsonb) to service_role;
grant execute on function request_delivery.finish(uuid,uuid,text,text) to service_role;
revoke execute on function public.crm_trial_inquiry(jsonb) from public,anon,authenticated;
revoke execute on function public.crm_contact_inquiry(jsonb) from public,anon,authenticated;
revoke execute on function public.website_checkout_inquiry(jsonb) from public,anon,authenticated;
revoke execute on function public.website_submit_request(text,jsonb) from public,anon,authenticated;
revoke execute on function public.website_finish_request_email(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.crm_trial_inquiry(jsonb) to service_role;
grant execute on function public.crm_contact_inquiry(jsonb) to service_role;
grant execute on function public.website_checkout_inquiry(jsonb) to service_role;
grant execute on function public.website_submit_request(text,jsonb) to service_role;
grant execute on function public.website_finish_request_email(uuid,uuid,text,text) to service_role;
commit;
