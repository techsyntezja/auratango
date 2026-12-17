-- Admin-managed public packages. Existing purchases keep immutable terms.
create table school_crm.package_catalog (
 id text primary key check(id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
 name text not null check(length(trim(name)) between 1 and 100),
 description text not null default '' check(length(description)<=2000),
 sessions integer not null check(sessions between 1 and 500),
 validity_days integer not null check(validity_days between 1 and 1095),
 price_solo numeric(10,2) not null check(price_solo between 1 and 100000),
 price_couple numeric(10,2) not null check(price_couple between 1 and 100000),
 price_ladies numeric(10,2) not null check(price_ladies between 1 and 100000),
 enabled boolean not null default false,
 sort_order integer not null default 0 check(sort_order between 0 and 999),
 revision integer not null default 1,
 updated_at timestamptz not null default now()
);
alter table school_crm.package_catalog enable row level security;
revoke all on school_crm.package_catalog from public,anon,authenticated;
insert into school_crm.package_catalog(id,name,description,sessions,validity_days,price_solo,price_couple,price_ladies,enabled,sort_order) values
 ('first-embrace','First Embrace','Discover the tango embrace, find comfortable posture, practise weight changes and walk to the beat.',4,28,260,440,260,true,10),
 ('finding-the-flow','Finding the Flow','Connect pivots and ochos into short phrases, with room for a pause.',12,84,780,1320,780,true,20),
 ('your-tango-voice','Your Tango Voice','Play with rhythm and phrasing as you build your own improvisations.',24,168,1560,2640,1560,true,30);

create function public.website_package_catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(p) order by sort_order,id),'[]') from school_crm.package_catalog p where enabled;
$$;
revoke all on function public.website_package_catalog() from public;
grant execute on function public.website_package_catalog() to anon,authenticated,service_role;

create function public.crm_packages(p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id text:=nullif(p_data->>'id','');old school_crm.package_catalog;result school_crm.package_catalog;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 if length(p_data::text)>15000 then raise exception 'Package details are too large';end if;
 if p_action='package_list' then return coalesce((select jsonb_agg(to_jsonb(p) order by sort_order,id) from school_crm.package_catalog p),'[]');end if;
 if p_action not in ('package_save','package_toggle') then raise exception 'Unknown package action';end if;
 if v_id is not null then
  select * into old from school_crm.package_catalog where id=v_id for update;
  if not found then raise exception 'Package not found';end if;
  if coalesce((p_data->>'revision')::integer,0)<>old.revision then raise exception 'This package was changed in another window. Refresh before saving.';end if;
 else
  if p_action='package_toggle' then raise exception 'Package not found';end if;
  v_id:='pkg-'||gen_random_uuid()::text;
 end if;
 if p_action='package_toggle' then
  update school_crm.package_catalog set enabled=(p_data->>'enabled')::boolean,revision=revision+1,updated_at=now() where id=v_id returning * into result;
 else
  if length(trim(coalesce(p_data->>'name','')))=0 then raise exception 'Enter a package name';end if;
  insert into school_crm.package_catalog(id,name,description,sessions,validity_days,price_solo,price_couple,price_ladies,enabled,sort_order)
  values(v_id,trim(p_data->>'name'),coalesce(p_data->>'description',''),(p_data->>'sessions')::integer,(p_data->>'validity_days')::integer,(p_data->>'price_solo')::numeric,(p_data->>'price_couple')::numeric,(p_data->>'price_ladies')::numeric,coalesce((p_data->>'enabled')::boolean,false),coalesce((p_data->>'sort_order')::integer,0))
  on conflict(id) do update set name=excluded.name,description=excluded.description,sessions=excluded.sessions,validity_days=excluded.validity_days,price_solo=excluded.price_solo,price_couple=excluded.price_couple,price_ladies=excluded.price_ladies,enabled=excluded.enabled,sort_order=excluded.sort_order,revision=school_crm.package_catalog.revision+1,updated_at=now() returning * into result;
 end if;
 return to_jsonb(result);
end $$;
revoke all on function public.crm_packages(text,jsonb) from public,anon;
grant execute on function public.crm_packages(text,jsonb) to authenticated;

create function public.website_package_discount(p_id text,p_code text,p_offer text,p_party text) returns jsonb language plpgsql security definer set search_path='' as $$
declare p school_crm.package_catalog;d school_crm.discounts;base numeric;amount numeric;audience text;
begin
 select * into p from school_crm.package_catalog where id=p_id and enabled;
 if not found or p_offer is null or p_offer not in ('partnered','ladies') or p_party is null or p_party not in ('solo','couple') or p_offer='ladies' and p_party<>'solo' then return jsonb_build_object('valid',false);end if;
 base:=case when p_offer='ladies' then p.price_ladies when p_party='couple' then p.price_couple else p.price_solo end;
 if trim(coalesce(p_code,''))='' then return jsonb_build_object('valid',true,'base',base,'amount',0,'total',base,'code','');end if;
 if length(p_code) not between 4 and 40 then return jsonb_build_object('valid',false);end if;
 audience:=case when p_offer='ladies' then 'ladies' when p_party='couple' then 'couples' else 'solo' end;
 select * into d from school_crm.discounts where code=upper(trim(p_code)) and enabled and used_at is null
 and starts_on<=(now() at time zone 'Europe/Warsaw')::date and (ends_on is null or ends_on>=(now() at time zone 'Europe/Warsaw')::date)
 and class_type in (audience,'all','all_classes') and (months is null or months*28=p.validity_days);
 if not found then return jsonb_build_object('valid',false);end if;
 amount:=least(base,round(case when d.kind='percent' then base*d.value/100 else d.value end,2));
 return jsonb_build_object('valid',true,'base',base,'amount',amount,'total',base-amount,'code',d.code,'singleUse',true);
end $$;
revoke all on function public.website_package_discount(text,text,text,text) from public;
grant execute on function public.website_package_discount(text,text,text,text) to anon,authenticated,service_role;

alter table school_crm.website_checkouts add column package_id text references school_crm.package_catalog(id),add column package_snapshot jsonb;
alter function public.website_checkout_inquiry(jsonb) rename to website_checkout_before_catalog;
revoke all on function public.website_checkout_before_catalog(jsonb) from public,anon,authenticated;
create function public.website_checkout_inquiry(p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare p school_crm.package_catalog;result jsonb;quote jsonb;old school_crm.website_checkouts;v_id uuid:=(p_data->>'submission_id')::uuid;v_package text;
begin
 if p_data->>'kind' is distinct from 'package' then return public.website_checkout_before_catalog(p_data);end if;
 perform pg_advisory_xact_lock(hashtextextended('web-checkout:'||lower(trim(p_data->>'email')),0));
 select * into old from school_crm.website_checkouts where id=v_id;
 if found then
  if old.email is distinct from lower(trim(p_data->>'email')) then raise exception 'Invalid checkout reference';end if;
  return jsonb_build_object('saved',true,'id',old.id,'status',old.status,'total',old.total);
 end if;
 v_package:=coalesce(nullif(p_data->>'package_id',''),case (p_data->>'months')::integer when 1 then 'first-embrace' when 3 then 'finding-the-flow' when 6 then 'your-tango-voice' end);
 select * into p from school_crm.package_catalog where id=v_package and enabled for share;
 if not found then raise exception 'PACKAGE_UNAVAILABLE';end if;
 if p_data ? 'package_revision' and (p_data->>'package_revision')::integer<>p.revision then raise exception 'PACKAGE_CHANGED';end if;
 quote:=public.website_package_discount(p.id,p_data->>'discountCode',p_data->>'offer',p_data->>'party');
 if not coalesce((quote->>'valid')::boolean,false) then raise exception 'Discount unavailable';end if;
 -- Existing intake continues to validate contacts, date, attendance and rate limits.
 result:=public.website_checkout_before_catalog(p_data||jsonb_build_object('months',1,'discountCode',''));
 update school_crm.website_checkouts set package_id=p.id,package_snapshot=to_jsonb(p),months=greatest(1,ceil(p.validity_days/28.0)::integer),sessions=p.sessions,
 base_price=(quote->>'base')::numeric,total=(quote->>'total')::numeric,discount_amount=(quote->>'amount')::numeric,discount_code=nullif(quote->>'code','') where id=v_id;
 return result||jsonb_build_object('total',(quote->>'total')::numeric);
end $$;
revoke all on function public.website_checkout_inquiry(jsonb) from public,anon,authenticated;
grant execute on function public.website_checkout_inquiry(jsonb) to service_role;

-- Memberships and emails use the purchased snapshot, not the subsequently edited catalogue.
do $patch$
declare r record;d text;
begin
 for r in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'crm_staff%' loop
  d:=pg_get_functiondef(r.oid);
  if position('v_start+w.months*28-1' in d)>0 then
   d:=replace(d,'v_start+w.months*28-1','v_start+coalesce((w.package_snapshot->>''validity_days'')::integer,w.months*28)-1');
   d:=replace(d,'case when w.purchase_kind=''private'' then ''Private class''','case when w.package_snapshot is not null then w.package_snapshot->>''name'' when w.purchase_kind=''private'' then ''Private class''');
   d:=replace(d,'v_quote:=public.validate_class_discount(w.discount_code,w.offer,w.party,w.months);','v_quote:=case when w.package_snapshot is not null then jsonb_build_object(''valid'',true,''total'',w.total) else public.validate_class_discount(w.discount_code,w.offer,w.party,w.months) end;');
   execute d;
  end if;
 end loop;
 d:=pg_get_functiondef('school_crm.request_email_details(uuid,uuid)'::regprocedure);
 d:=replace(d,'return jsonb_strip_nulls(details);','if w.package_snapshot is not null then details:=details||jsonb_build_object(''package'',w.package_snapshot->>''name'',''validity_days'',(w.package_snapshot->>''validity_days'')::integer);end if;return jsonb_strip_nulls(details);');
 execute d;
end $patch$;
