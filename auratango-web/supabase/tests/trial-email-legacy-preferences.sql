begin;
do $test$
declare submission uuid:=gen_random_uuid();result jsonb;context jsonb;
begin
 result:=public.website_submit_request('trial',jsonb_build_object('submission_id',submission,'name','Synthetic older trial client','email','legacy-'||submission::text||'@example.invalid','phone','48123456789','consent',true,'contact_method','Email','preference','Ladies’ Solo · One person · goclaw · 2026-12-26 · ladies-sat','language','ru'));
 context:=result->'job'->'context';
 if context->>'date' is distinct from '2026-12-26' or context->>'time' is distinct from '10:00–12:00' or context->>'studio' is distinct from 'Gocław · ul. Abrahama 12, Warszawa' or context->>'offer' is distinct from 'ladies' then raise exception 'Legacy choices missing: %',context;end if;
end $test$;
rollback;
