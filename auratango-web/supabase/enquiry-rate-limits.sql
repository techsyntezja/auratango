-- Keep each intake quota independent of orders and other enquiry flows.
-- Existing validation, advisory locks, grants and submission-ID replay checks remain intact.
do $migration$
declare definition text; updated text;
begin
 select pg_get_functiondef('public.crm_trial_inquiry(jsonb)'::regprocedure) into definition;
 updated := replace(definition,
  'where created_at>now()-interval ''1 day'' and (email=v_email or phone=v_phone)',
  'where source=''Website trial'' and created_at>now()-interval ''1 day'' and (email=v_email or phone=v_phone)');
 if updated=definition and position('where source=''Website trial'' and created_at' in definition)=0 then
  raise exception 'Unexpected trial intake definition; refusing to change quota';
 end if;
 execute updated;
 select pg_get_functiondef('public.crm_contact_inquiry(jsonb)'::regprocedure) into definition;
 updated := replace(definition,
  'where email=v_email and created_at>now()-interval ''1 day''',
  'where source in (''Event invitation'',''Cooperation'') and email=v_email and created_at>now()-interval ''1 day''');
 if updated=definition and position('where source in (''Event invitation'',''Cooperation'') and email=v_email' in definition)=0 then
  raise exception 'Unexpected contact intake definition; refusing to change quota';
 end if;
 execute updated;
end $migration$;

