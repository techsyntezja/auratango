-- Preserve structured trial choices in private CRM history, before the receipt is queued.
do $migration$
declare definition text; anchor text;
begin
 definition:=pg_get_functiondef('public.crm_trial_inquiry(jsonb)'::regprocedure);
 anchor:=' insert into school_crm.history(lead_id,event,detail) values(v_id,''Inquiry received'',''Public trial form submitted; terms and privacy acknowledged. A preferred date is not a reservation.'');';
 if position('''Trial preferences''' in definition)=0 then
  if position(anchor in definition)=0 then raise exception 'Unexpected trial intake definition';end if;
  definition:=replace(definition,anchor,anchor||$patch$
 insert into school_crm.history(lead_id,event,detail) values(v_id,'Trial preferences',jsonb_strip_nulls(jsonb_build_object(
 'offer',case when p_data->>'offer' in ('partnered','ladies','private') then p_data->>'offer' end,
 'purchase_kind','trial','sessions',1,'participants',case when p_data->>'party'='couple' then 2 else 1 end,
 'date',case when p_data->>'date' ~ '^\d{4}-\d{2}-\d{2}$' then p_data->>'date' end,
 'time',nullif(left(p_data->>'time',80),''),
 'studio',case p_data->>'studio' when 'solec' then 'Solec · ul. Solec 38, Warszawa' when 'goclaw' then 'Gocław · ul. Abrahama 12, Warszawa' else nullif(left(p_data->>'studio',250),'') end,
 'teacher',case p_data->>'teacher' when 'rick' then 'Rick Daniel' when 'anna' then 'Anna Daniel' when 'either' then null else nullif(left(p_data->>'teacher',120),'') end
 ))::text);
$patch$);
  execute definition;
 end if;
 definition:=pg_get_functiondef('school_crm.request_email_details(uuid,uuid)'::regprocedure);
 anchor:=' return jsonb_strip_nulls(details);';
 if position('''Trial preferences''' in definition)=0 then
  if position(anchor in definition)=0 then raise exception 'Unexpected email detail definition';end if;
  definition:=replace(definition,anchor,$patch$
 if l.source='Website trial' and not exists(select 1 from school_crm.website_checkouts where id=p_submission and lead_id=l.id) then
  select detail into message from school_crm.history where lead_id=l.id and event='Trial preferences' order by created_at desc limit 1;
  if message is not null then details:=details||message::jsonb;end if;
 end if;
$patch$||anchor);
  execute definition;
 end if;
end $migration$;
