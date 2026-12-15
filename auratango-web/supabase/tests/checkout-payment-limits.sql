begin;
do $test$
declare input jsonb;result jsonb;v_email text:='limit-'||gen_random_uuid()||'@example.invalid';
begin
input:=jsonb_build_object('name','Synthetic limit test','email',v_email,'offer','partnered','party','solo','months',1,'kind','package','date',((now() at time zone 'Europe/Warsaw')::date+10)::text,'time','16:15','studio','solec');
for i in 1..10 loop perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',gen_random_uuid()));end loop;
perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',gen_random_uuid(),'kind','trial','months',0));
begin
perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',gen_random_uuid()));
raise exception 'Missing per-type limit';
exception when others then if sqlerrm<>'Too many requests. Contact the studio.' then raise;end if;end;
update school_crm.website_checkouts set payment_status='paid' where website_checkouts.email=v_email and purchase_kind='package';
perform public.website_prepare_stripe_checkout(input||jsonb_build_object('submission_id',gen_random_uuid()));
end $test$;
rollback;
