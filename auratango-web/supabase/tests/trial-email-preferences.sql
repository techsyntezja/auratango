begin;
-- Synthetic intake and receipt verification only; transaction is rolled back.
do $test$
declare result jsonb; context jsonb; submission uuid:=gen_random_uuid();
begin
 result:=public.website_submit_request('trial',jsonb_build_object('submission_id',submission,'name','Synthetic trial email','email','trial-'||submission::text||'@example.invalid','phone','48123456789','consent',true,'contact_method','Email','offer','partnered','party','couple','date','2026-12-26','time','16:15–17:30','studio','solec','language','ru'));
 context:=result->'job'->'context';
 if context->>'date' is distinct from '2026-12-26' or context->>'time' is distinct from '16:15–17:30' or context->>'studio' is distinct from 'Solec · ul. Solec 38, Warszawa' or context->>'offer' is distinct from 'partnered' or context->>'purchase_kind' is distinct from 'trial' or context->>'participants' is distinct from '2' then raise exception 'Selected trial details missing: %',context;end if;
 if public.website_submit_request('trial',jsonb_build_object('submission_id',submission,'name','Synthetic trial email','email','trial-'||submission::text||'@example.invalid','phone','48123456789','consent',true)) ? 'job' then raise exception 'Duplicate receipt queued';end if;
end $test$;

rollback;

