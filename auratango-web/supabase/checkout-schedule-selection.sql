-- Preserve the customer's scheduling choice before attendance triggers run.
do $migration$
declare definition text;
begin
 select pg_get_functiondef('public.website_checkout_inquiry(jsonb)'::regprocedure) into definition;
 if position('starts_on,preferred_time,studio,teacher' in definition)=0 then raise exception 'Unexpected checkout definition';end if;
 definition:=replace(definition,'starts_on,preferred_time,studio,teacher','starts_on,preferred_time,preferred_schedule_selected,studio,teacher');
 definition:=replace(definition,'v_date,v_time,p_data->>''studio''','v_date,v_time,coalesce((p_data->>''schedule_selected'')::boolean,true),p_data->>''studio''');
 execute definition;
end $migration$;
