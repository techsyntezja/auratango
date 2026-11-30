begin;
set local role anon;
do $$
declare v_data jsonb;v_result jsonb;v_job jsonb;
begin
 v_data:=jsonb_build_object('submission_id',gen_random_uuid(),'name','Receipt rollback fixture','email','request-receipt-fixture@example.invalid','reason','cooperation','message','Rollback-only test','language','uk');
 v_result:=public.website_submit_request('contact',v_data);v_job:=v_result->'job';
 assert v_result->'result'->>'saved'='true','Request must persist';
 assert v_job->>'kind'='request','Receipt must be separate from booking/payment';
 assert v_job->'template'->>'language'='uk','Contact receipt must use website language';
 assert not(public.website_submit_request('contact',v_data)?'job'),'Duplicate submission must not resend';
 begin
  perform public.website_finish_request_email((v_job->>'id')::uuid,gen_random_uuid(),'forged',null);
  raise exception 'Wrong claim accepted';
 exception when insufficient_privilege then null;end;
 perform public.website_finish_request_email((v_job->>'id')::uuid,(v_job->>'claim_token')::uuid,null,'Fixture provider failure');
 begin
  perform public.website_finish_request_email((v_job->>'id')::uuid,(v_job->>'claim_token')::uuid,'replayed',null);
  raise exception 'Replayed claim accepted';
 exception when insufficient_privilege then null;end;
 v_data:=jsonb_set(v_data,'{submission_id}',to_jsonb(gen_random_uuid()));
 assert not(public.website_submit_request('contact',v_data)?'job'),'Recent recipient must not receive another receipt';
 v_data:=jsonb_build_object('submission_id',gen_random_uuid(),'name','Trial rollback fixture','email','trial-receipt-fixture@example.invalid','consent',true,'contact_method','Email','language','pl');
 v_result:=public.website_submit_request('trial',v_data);
 assert v_result->'job'->'template'->>'language'='pl','Trial email validation/language must work';
end $$;
reset role;
select 'PASS: public intake, language, idempotency, one-use claims and receipt throttling' as result;
rollback;
