-- Run against the migrated database; does not return customer data or persist changes.
begin;
do $test$
declare staff_id uuid;result jsonb;
begin
 select user_id into staff_id from public.cms_admins limit 1;
 if staff_id is null then raise exception 'A configured staff account is required';end if;
 perform set_config('request.jwt.claim.sub',staff_id::text,true);
 result:=public.crm_staff('load','{}');
 if jsonb_typeof(result->'website_checkouts') is distinct from 'array' or jsonb_typeof(result->'memberships') is distinct from 'array' or jsonb_typeof(result->'students') is distinct from 'array' then raise exception 'Invalid dashboard load response';end if;
 perform public.crm_discounts('discount_list','{}');
end $test$;
rollback;
