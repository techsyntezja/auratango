create function school_crm.record_booking_marketing(p_data jsonb) returns void language plpgsql security definer set search_path='' as $$
declare l school_crm.leads;
begin
 if p_data->'marketing_opt_in' is distinct from 'true'::jsonb then return;end if;
 select * into l from school_crm.leads where submission_id=(p_data->>'submission_id')::uuid;
 if l.id is null or nullif(l.email,'') is null then return;end if;
 insert into school_crm.marketing_contacts(email,name,subscribed,consented_at,source) values(lower(trim(l.email)),l.name,true,now(),'Optional booking form checkbox · '||l.submission_id)
 on conflict(email) do update set name=excluded.name,subscribed=true,consented_at=now(),unsubscribed_at=null,source=excluded.source,recorded_by=null;
end $$;
revoke all on function school_crm.record_booking_marketing(jsonb) from public,anon,authenticated;
alter function public.website_checkout_inquiry(jsonb) rename to website_checkout_before_marketing;
revoke all on function public.website_checkout_before_marketing(jsonb) from public,anon,authenticated,service_role;
create function public.website_checkout_inquiry(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;existing boolean;
begin
 select exists(select 1 from school_crm.website_checkouts where id=(p_data->>'submission_id')::uuid) or exists(select 1 from school_crm.leads where submission_id=(p_data->>'submission_id')::uuid) into existing;
 result:=public.website_checkout_before_marketing(p_data);
 if not existing then perform school_crm.record_booking_marketing(p_data);end if;return result;
end $$;
revoke all on function public.website_checkout_inquiry(jsonb) from public,anon,authenticated;
grant execute on function public.website_checkout_inquiry(jsonb) to service_role;
alter function public.crm_trial_inquiry(jsonb) rename to crm_trial_before_marketing;
revoke all on function public.crm_trial_before_marketing(jsonb) from public,anon,authenticated,service_role;
create function public.crm_trial_inquiry(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;existing boolean;
begin
 select exists(select 1 from school_crm.leads where submission_id=(p_data->>'submission_id')::uuid) into existing;
 result:=public.crm_trial_before_marketing(p_data);
 if not existing then perform school_crm.record_booking_marketing(p_data);end if;return result;
end $$;
revoke all on function public.crm_trial_inquiry(jsonb) from public,anon,authenticated;
grant execute on function public.crm_trial_inquiry(jsonb) to service_role;
