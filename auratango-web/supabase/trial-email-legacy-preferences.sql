-- Read selected choices from older clients' saved summary when structured fields are absent.
do $migration$
declare definition text;anchor text:=' return jsonb_strip_nulls(details);';
begin
 definition:=pg_get_functiondef('school_crm.request_email_details(uuid,uuid)'::regprocedure);
 if position('-- Legacy trial summary fallback' in definition)=0 then
 if position(anchor in definition)=0 then raise exception 'Unexpected email detail definition';end if;
 definition:=replace(definition,anchor,$patch$
 -- Legacy trial summary fallback: exact known choice tokens only, never prices or confirmation status.
 if l.source='Website trial' and not exists(select 1 from school_crm.website_checkouts where id=p_submission and lead_id=l.id) then
  declare token text;legacy jsonb:='{}'::jsonb;
  begin
   foreach token in array string_to_array(coalesce(l.preference,''),' · ') loop
    if token in ('goclaw','solec') then legacy:=legacy||jsonb_build_object('studio',case token when 'goclaw' then 'Gocław · ul. Abrahama 12, Warszawa' else 'Solec · ul. Solec 38, Warszawa' end);
    elsif token ~ '^\d{4}-\d{2}-\d{2}$' then legacy:=legacy||jsonb_build_object('date',token);
    elsif token in ('sat-1500','sat-1615','sat-1730','ladies-sat','ladies-sun') then legacy:=legacy||jsonb_build_object('time',case token when 'sat-1500' then '15:00–16:15' when 'sat-1615' then '16:15–17:30' when 'sat-1730' then '17:30–18:45' else '10:00–12:00' end);
    elsif token in ('Partner group','Ladies’ Solo','Private class') then legacy:=legacy||jsonb_build_object('offer',case token when 'Partner group' then 'partnered' when 'Ladies’ Solo' then 'ladies' else 'private' end);
    end if;
   end loop;
   if not details ? 'offer' then details:=details||jsonb_build_object('participants',case when 'Couple'=any(string_to_array(coalesce(l.preference,''),' · ')) then 2 else 1 end);end if;
   details:=legacy||jsonb_strip_nulls(details);
  end;
 end if;
$patch$||anchor);
 execute definition;
 end if;
end $migration$;
