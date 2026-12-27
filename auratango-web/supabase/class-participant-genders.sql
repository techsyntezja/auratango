-- Optional, self-reported details. Never infer gender from names or class type.
alter table school_crm.leads add participant_genders jsonb not null default '[]';
alter table school_crm.website_checkouts add participant_genders jsonb not null default '[]';
alter table school_crm.bookings add participant_genders jsonb not null default '[]';
create function school_crm.valid_participant_genders(values_json jsonb,people integer) returns jsonb language plpgsql immutable set search_path='' as $$
declare result jsonb:='[]';v text;
begin
 if jsonb_typeof(values_json)<>'array' or jsonb_array_length(values_json)>people then raise exception 'Invalid participant details';end if;
 for i in 0..people-1 loop
  v:=coalesce(values_json->>i,'unspecified');if v not in ('female','male','unspecified') then raise exception 'Invalid participant details';end if;
  result:=result||jsonb_build_array(v);
 end loop;return result;
end $$;
revoke all on function school_crm.valid_participant_genders(jsonb,integer) from public,anon,authenticated;
alter function public.website_checkout_inquiry(jsonb) rename to website_checkout_before_genders;
revoke all on function public.website_checkout_before_genders(jsonb) from public,anon,authenticated,service_role;
create function public.website_checkout_inquiry(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;values_json jsonb;existing boolean;
begin
 values_json:=school_crm.valid_participant_genders(coalesce(p_data->'participant_genders','[]'),case when p_data->>'party'='couple' then 2 else 1 end);
 select exists(select 1 from school_crm.website_checkouts where id=(p_data->>'submission_id')::uuid) into existing;
 result:=public.website_checkout_before_genders(p_data);
 if not existing then
  update school_crm.website_checkouts set participant_genders=values_json where id=(result->>'id')::uuid;
  update school_crm.leads set participant_genders=values_json where id=(select lead_id from school_crm.website_checkouts where id=(result->>'id')::uuid);
 end if;return result;
end $$;
revoke all on function public.website_checkout_inquiry(jsonb) from public,anon,authenticated;
grant execute on function public.website_checkout_inquiry(jsonb) to service_role;
alter function public.crm_trial_inquiry(jsonb) rename to crm_trial_before_genders;
revoke all on function public.crm_trial_before_genders(jsonb) from public,anon,authenticated,service_role;
create function public.crm_trial_inquiry(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;values_json jsonb;existing boolean;
begin
 values_json:=school_crm.valid_participant_genders(coalesce(p_data->'participant_genders','[]'),case when p_data->>'party'='couple' then 2 else 1 end);
 select exists(select 1 from school_crm.leads where submission_id=(p_data->>'submission_id')::uuid) into existing;
 result:=public.crm_trial_before_genders(p_data);
 if not existing then update school_crm.leads set participant_genders=values_json where submission_id=(p_data->>'submission_id')::uuid;end if;
 return result;
end $$;
revoke all on function public.crm_trial_inquiry(jsonb) from public,anon,authenticated;
grant execute on function public.crm_trial_inquiry(jsonb) to service_role;
create function school_crm.booking_participant_genders() returns trigger language plpgsql security definer set search_path='' as $$
declare details jsonb;
begin
 if new.participant_genders='[]' then
  select w.participant_genders into details from school_crm.website_checkouts w where (new.membership_id is not null and w.membership_id=new.membership_id) or (new.lead_id is not null and w.lead_id=new.lead_id) order by w.created_at desc limit 1;
  if details is null or details='[]' then select l.participant_genders into details from school_crm.leads l where l.id=new.lead_id;end if;
  new.participant_genders:=school_crm.valid_participant_genders(coalesce(details,'[]'),coalesce(new.seats,1));
 else new.participant_genders:=school_crm.valid_participant_genders(new.participant_genders,coalesce(new.seats,1));end if;return new;
end $$;
revoke all on function school_crm.booking_participant_genders() from public,anon,authenticated;
-- Run after the reservation trigger assigns the couple's two seats.
create trigger zz_booking_participant_genders before insert or update of participant_genders on school_crm.bookings for each row execute function school_crm.booking_participant_genders();
alter function public.crm_staff(text,jsonb) rename to crm_staff_before_genders;
revoke all on function public.crm_staff_before_genders(text,jsonb) from public,anon,authenticated;
create function public.crm_staff(p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare b school_crm.bookings;details jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 if p_action='booking_genders' then
  select * into b from school_crm.bookings where id=(p_data->>'booking_id')::uuid for update;if not found then raise exception 'Booking not found';end if;
  details:=school_crm.valid_participant_genders(coalesce(p_data->'participant_genders','[]'),b.seats);
  update school_crm.bookings set participant_genders=details where id=b.id;
  return jsonb_build_object('id',b.id);
 end if;return public.crm_staff_before_genders(p_action,p_data);
end $$;
revoke all on function public.crm_staff(text,jsonb) from public,anon;
grant execute on function public.crm_staff(text,jsonb) to authenticated;
