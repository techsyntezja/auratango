-- Customer-declared acquisition channel, separate from the form/submission route.
alter table school_crm.leads add column if not exists discovery_source text check(discovery_source in ('website','instagram','event','referral','returning'));
do $migration$
declare name text; definition text; original text; route text;
begin
 foreach name in array array['crm_trial_inquiry','website_checkout_inquiry'] loop
  original:=pg_get_functiondef(format('public.%I(jsonb)',name)::regprocedure);
  if position('discovery_source' in original)>0 then continue;end if;
  route:=case when name='crm_trial_inquiry' then 'Website trial' else 'Website checkout' end;
  definition:=replace(original,'submission_id,name,email,phone,contact_method,preference,source)','submission_id,name,email,phone,contact_method,preference,source,discovery_source)');
  definition:=replace(definition,quote_literal(route)||') returning id',quote_literal(route)||',case when p_data->>''discovery_source'' in (''website'',''instagram'',''event'',''referral'',''returning'') then p_data->>''discovery_source'' else null end) returning id');
  if definition=original or position('source,discovery_source)' in definition)=0 or position('else null end) returning id' in definition)=0 then raise exception 'Unexpected intake function definition: %',name;end if;
  execute definition;
 end loop;
end $migration$;
