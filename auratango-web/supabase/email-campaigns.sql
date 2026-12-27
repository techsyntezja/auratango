create table school_crm.marketing_contacts(email text primary key,name text not null default '',subscribed boolean not null default false,consented_at timestamptz,unsubscribed_at timestamptz,source text not null default '',recorded_by uuid,token uuid not null unique default gen_random_uuid());
create table school_crm.email_campaigns(id uuid primary key default gen_random_uuid(),name text not null,subject text not null,body text not null,language text not null default 'pl',discount_code text,filters jsonb not null default '{}',status text not null default 'draft' check(status in ('draft','queued','cancelled')),revision integer not null default 1,review_token uuid,reviewed_at timestamptz,reviewed_emails jsonb,review_discount jsonb,created_by uuid not null,created_at timestamptz not null default now());
create table school_crm.campaign_recipients(id uuid primary key default gen_random_uuid(),campaign_id uuid not null references school_crm.email_campaigns(id),email text not null,name text not null,status text not null default 'pending' check(status in ('pending','sending','accepted','failed','skipped','review')),attempts integer not null default 0,first_attempt_at timestamptz,claimed_at timestamptz,claim uuid,message jsonb,provider_id text,error text,unique(campaign_id,email));
alter table school_crm.marketing_contacts enable row level security;
alter table school_crm.email_campaigns enable row level security;
alter table school_crm.campaign_recipients enable row level security;
revoke all on school_crm.marketing_contacts,school_crm.email_campaigns,school_crm.campaign_recipients from public,anon,authenticated;

create function school_crm.campaign_audience(filters jsonb) returns table(email text,name text,expires_on date) language sql stable set search_path='' as $$
 select distinct on(lower(trim(s.email))) lower(trim(s.email)),s.name,m.expires_on
 from school_crm.students s join school_crm.marketing_contacts consent on consent.email=lower(trim(s.email)) and consent.subscribed
 left join lateral(select max(p.expires_on) expires_on from school_crm.memberships p where p.student_id=s.id and p.plan !~* 'trial|prób') m on true
 where nullif(trim(s.email),'') is not null and s.email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
 and (coalesce(filters->>'archive','active')='all' or coalesce(filters->>'archive','active')='archived' and s.archived_at is not null or coalesce(filters->>'archive','active')='active' and s.archived_at is null)
 and (coalesce(filters->>'class_name','')='' or s.group_name=filters->>'class_name' or exists(select 1 from school_crm.bookings b join school_crm.classes c on c.id=b.class_id where b.student_id=s.id and b.status='Booked' and not c.cancelled and c.group_name=filters->>'class_name'))
 and (coalesce(filters->>'expiry','any')='any' or filters->>'expiry'='soon' and m.expires_on between (now() at time zone 'Europe/Warsaw')::date and (now() at time zone 'Europe/Warsaw')::date+7 or filters->>'expiry'='expired' and m.expires_on<(now() at time zone 'Europe/Warsaw')::date)
 order by lower(trim(s.email)),s.created_at desc;
$$;
revoke all on function school_crm.campaign_audience(jsonb) from public,anon,authenticated;

create function public.crm_campaigns(p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare c school_crm.email_campaigns;r school_crm.campaign_recipients;contact school_crm.marketing_contacts;v_discount school_crm.discounts;
 recipient_email text;recipient_name text;emails jsonb;count_value integer;result jsonb;confirmed boolean;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 if length(p_data::text)>30000 then raise exception 'Input too large';end if;
 if p_action in ('campaign_contact_get','campaign_consent') then
  recipient_email:=lower(trim(p_data->>'email'));
  if not exists(select 1 from school_crm.students where lower(trim(email))=recipient_email) and not exists(select 1 from school_crm.leads where lower(trim(email))=recipient_email) then raise exception 'Customer email not found';end if;
  if p_action='campaign_contact_get' then select * into contact from school_crm.marketing_contacts where email=recipient_email;return jsonb_build_object('subscribed',coalesce(contact.subscribed,false),'consented_at',contact.consented_at,'unsubscribed_at',contact.unsubscribed_at,'source',contact.source);end if;
  if jsonb_typeof(p_data->'subscribed') is distinct from 'boolean' then raise exception 'Choose an email preference';end if;
  confirmed:=(p_data->>'subscribed')::boolean;
  if confirmed and (p_data->>'confirmed' is distinct from 'true' or length(trim(coalesce(p_data->>'source','')))<5) then raise exception 'Record the customer permission and its source';end if;
  insert into school_crm.marketing_contacts(email,name,subscribed,consented_at,unsubscribed_at,source,recorded_by) values(recipient_email,left(coalesce(p_data->>'name',''),120),confirmed,case when confirmed then now() end,case when not confirmed then now() end,left(coalesce(p_data->>'source',''),500),auth.uid())
   on conflict(email) do update set subscribed=excluded.subscribed,consented_at=case when excluded.subscribed then now() else school_crm.marketing_contacts.consented_at end,unsubscribed_at=case when not excluded.subscribed then now() end,source=excluded.source,recorded_by=auth.uid();
  insert into school_crm.history(event,detail,actor) values('Marketing preference recorded',recipient_email||case when confirmed then ' · Permission recorded: '||left(p_data->>'source',500) else ' · Unsubscribed' end,auth.uid());return jsonb_build_object('subscribed',confirmed);
 elsif p_action='campaign_list' then
  return jsonb_build_object('campaigns',coalesce((select jsonb_agg((to_jsonb(x)-'reviewed_emails'-'review_token')||jsonb_build_object('counts',(select jsonb_build_object('pending',count(*) filter(where status='pending'),'sending',count(*) filter(where status='sending'),'accepted',count(*) filter(where status='accepted'),'failed',count(*) filter(where status='failed'),'skipped',count(*) filter(where status='skipped'),'review',count(*) filter(where status='review')) from school_crm.campaign_recipients where campaign_id=x.id)) order by x.created_at desc) from school_crm.email_campaigns x),'[]'),'subscribers',(select count(*) from school_crm.marketing_contacts where subscribed),'discounts',coalesce((select jsonb_agg(d order by d.code) from school_crm.discounts d where enabled and (ends_on is null or ends_on>=(now() at time zone 'Europe/Warsaw')::date)),'[]'));
 elsif p_action='campaign_save' then
  if length(trim(coalesce(p_data->>'name',''))) not between 1 and 120 or length(trim(coalesce(p_data->>'subject',''))) not between 1 and 180 or (p_data->>'subject') ~ E'[\r\n]' or length(trim(coalesce(p_data->>'body',''))) not between 1 and 6000 or coalesce(p_data->>'language','') not in ('pl','en','ru','uk') or coalesce(p_data->'filters'->>'archive','active') not in ('active','archived','all') or coalesce(p_data->'filters'->>'expiry','any') not in ('any','soon','expired') then raise exception 'Check campaign title, subject, message, language and filters';end if;
  if nullif(p_data->>'discount_code','') is not null and not exists(select 1 from school_crm.discounts where code=p_data->>'discount_code' and enabled and (ends_on is null or ends_on>=(now() at time zone 'Europe/Warsaw')::date)) then raise exception 'Choose an active discount';end if;
  if nullif(p_data->>'id','') is null then
   insert into school_crm.email_campaigns(name,subject,body,language,discount_code,filters,created_by) values(trim(p_data->>'name'),trim(p_data->>'subject'),trim(p_data->>'body'),p_data->>'language',nullif(p_data->>'discount_code',''),coalesce(p_data->'filters','{}'),auth.uid()) returning * into c;
  else
   update school_crm.email_campaigns set name=trim(p_data->>'name'),subject=trim(p_data->>'subject'),body=trim(p_data->>'body'),language=p_data->>'language',discount_code=nullif(p_data->>'discount_code',''),filters=coalesce(p_data->'filters','{}'),revision=revision+1,review_token=null,reviewed_emails=null where id=(p_data->>'id')::uuid and revision=(p_data->>'revision')::integer and status='draft' returning * into c;
   if not found then raise exception 'Draft changed or is already queued; reload before editing';end if;
  end if;return to_jsonb(c);
 end if;
 if p_action in ('campaign_get','campaign_preview','campaign_queue','campaign_cancel','campaign_claim') then
  select * into c from school_crm.email_campaigns where id=(p_data->>'id')::uuid for update;if not found then raise exception 'Campaign not found';end if;
  if c.discount_code is not null then select * into v_discount from school_crm.discounts where discounts.code=c.discount_code;end if;
  if p_action='campaign_get' then return to_jsonb(c)||jsonb_build_object('discount',to_jsonb(v_discount),'recipients',coalesce((select jsonb_agg(jsonb_build_object('email',email,'name',name,'status',status,'error',error) order by email) from school_crm.campaign_recipients where campaign_id=c.id),'[]'));end if;
  if p_action='campaign_preview' then
   if c.status<>'draft' then raise exception 'Only drafts can be reviewed';end if;
   select coalesce(jsonb_agg(to_jsonb(a) order by a.email),'[]'),count(*) into emails,count_value from school_crm.campaign_audience(c.filters) a;
   if count_value>500 then raise exception 'Select a smaller audience (maximum 500 per campaign)';end if;
   update school_crm.email_campaigns set review_token=gen_random_uuid(),reviewed_at=now(),reviewed_emails=emails,review_discount=to_jsonb(v_discount) where id=c.id returning * into c;
   return to_jsonb(c)||jsonb_build_object('recipients',emails,'discount',to_jsonb(v_discount),'recipient_count',count_value);
  elsif p_action='campaign_queue' then
   if c.status='queued' then return jsonb_build_object('id',c.id,'queued',true);end if;
   if c.status<>'draft' or p_data->>'confirmed' is distinct from 'true' or c.review_token is null or c.review_token is distinct from (p_data->>'review_token')::uuid or c.revision is distinct from (p_data->>'revision')::integer or c.reviewed_at<now()-interval '30 minutes' then raise exception 'Review this campaign and its recipients before sending';end if;
   if c.discount_code is not null and (v_discount.id is null or not v_discount.enabled or v_discount.ends_on<(now() at time zone 'Europe/Warsaw')::date or c.review_discount is distinct from to_jsonb(v_discount)) then raise exception 'The discount is no longer active';end if;
   insert into school_crm.campaign_recipients(campaign_id,email,name) select c.id,a.email,a.name from school_crm.campaign_audience(c.filters) a where exists(select 1 from jsonb_array_elements(c.reviewed_emails) e where e->>'email'=a.email) on conflict do nothing;
   get diagnostics count_value=row_count;if count_value=0 then raise exception 'No eligible subscribed recipients remain';end if;
   update school_crm.email_campaigns set status='queued' where id=c.id;
   insert into school_crm.history(event,detail,actor) values('Campaign queued',c.name||' · '||count_value||' reviewed subscribers',auth.uid());return jsonb_build_object('id',c.id,'queued',true,'recipients',count_value);
  elsif p_action='campaign_cancel' then
   update school_crm.email_campaigns set status='cancelled' where id=c.id;update school_crm.campaign_recipients set status='skipped',error='Campaign cancelled' where campaign_id=c.id and status in ('pending','failed');return jsonb_build_object('cancelled',true);
  elsif p_action='campaign_claim' then
   if c.status<>'queued' then return null;end if;
   update school_crm.campaign_recipients j set status='skipped',error='Recipient unsubscribed or discount expired' where j.campaign_id=c.id and j.status in ('pending','failed') and (not exists(select 1 from school_crm.marketing_contacts m where m.email=j.email and m.subscribed) or c.discount_code is not null and (v_discount.id is null or not v_discount.enabled or v_discount.ends_on<(now() at time zone 'Europe/Warsaw')::date or c.review_discount is distinct from to_jsonb(v_discount)));
   update school_crm.campaign_recipients set status='review',error='Check provider before retrying; attempt limit or safe retry window reached' where campaign_id=c.id and status in ('sending','failed') and (first_attempt_at<now()-interval '20 hours' or status='failed' and attempts>=3);
   select * into r from school_crm.campaign_recipients where campaign_id=c.id and (status='pending' or status='failed' and attempts<3 or status='sending' and claimed_at<now()-interval '2 minutes') order by email for update skip locked limit 1;
   if not found then return null;end if;
   update school_crm.campaign_recipients set status='sending',attempts=attempts+1,first_attempt_at=coalesce(first_attempt_at,now()),claimed_at=now(),claim=gen_random_uuid() where id=r.id returning * into r;
   select * into contact from school_crm.marketing_contacts where email=r.email;
   return to_jsonb(r)||jsonb_build_object('campaign',to_jsonb(c),'discount',to_jsonb(v_discount),'unsubscribe_token',contact.token);
  end if;
 elsif p_action in ('campaign_prepare','campaign_finish') then
  select * into r from school_crm.campaign_recipients where id=(p_data->>'job_id')::uuid and claim=(p_data->>'claim')::uuid and status='sending' for update;if not found then raise exception 'Email claim expired';end if;
  if p_action='campaign_prepare' then
   if not exists(select 1 from school_crm.marketing_contacts where email=r.email and subscribed) or exists(select 1 from school_crm.email_campaigns where id=r.campaign_id and status='cancelled') then update school_crm.campaign_recipients set status='skipped',error='Unsubscribed or cancelled before sending' where id=r.id;return null;end if;
   if r.message is null then update school_crm.campaign_recipients set message=p_data->'message' where id=r.id returning * into r;end if;return r.message;
  end if;
  update school_crm.campaign_recipients set status=case when nullif(p_data->>'provider_id','') is not null then 'accepted' else 'failed' end,provider_id=nullif(p_data->>'provider_id',''),error=left(p_data->>'error',500) where id=r.id;return jsonb_build_object('saved',true);
 end if;
 raise exception 'Unknown campaign action';
end $$;
revoke all on function public.crm_campaigns(text,jsonb) from public,anon;
grant execute on function public.crm_campaigns(text,jsonb) to authenticated;

create function public.marketing_unsubscribe(p_token uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 update school_crm.marketing_contacts set subscribed=false,unsubscribed_at=now() where token=p_token;
 update school_crm.campaign_recipients set status='skipped',error='Recipient unsubscribed' where status in ('pending','failed') and email=(select email from school_crm.marketing_contacts where token=p_token);
 return jsonb_build_object('saved',true);
end $$;
revoke all on function public.marketing_unsubscribe(uuid) from public,anon,authenticated;
grant execute on function public.marketing_unsubscribe(uuid) to service_role;
