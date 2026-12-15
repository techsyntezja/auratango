do $trial$ declare d text;begin
d:=pg_get_functiondef('public.crm_trial_inquiry(jsonb)'::regprocedure);
d:=replace(d,'case when p_data->>''payment_mode''=''stripe_sandbox'' then ''stripe_sandbox'' else null end','case when p_data->>''payment_mode'' in (''stripe_sandbox'',''stripe_live'') then p_data->>''payment_mode'' else null end');
execute d;end $trial$;
