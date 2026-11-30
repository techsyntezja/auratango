-- Staff-managed transactional email templates and a durable, deduplicated outbox.
create table if not exists school_crm.email_templates(
 kind text not null check(kind in ('payment','booking')),language text not null check(language in ('en','pl','ru','uk')),
 subject text not null check(length(subject) between 1 and 180),heading text not null check(length(heading) between 1 and 180),
 body text not null check(length(body) between 1 and 6000),button_label text not null check(length(button_label) between 1 and 60),
 footer text not null check(length(footer)<=600),enabled boolean not null default true,revision integer not null default 1,
 updated_at timestamptz not null default now(),primary key(kind,language)
);
create table if not exists school_crm.email_outbox(
 id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('payment','booking')),entity_id uuid not null,
 recipient text not null,language text not null,context jsonb not null,template jsonb not null,
 status text not null default 'pending' check(status in ('pending','sending','sent','failed','skipped','review')),
 attempts integer not null default 0,claim_token uuid,claimed_at timestamptz,first_attempt_at timestamptz,
 message jsonb,provider_id text,error text,created_at timestamptz not null default now(),sent_at timestamptz,
 unique(kind,entity_id)
);
create index if not exists email_outbox_pending on school_crm.email_outbox(status,created_at);
alter table school_crm.email_templates enable row level security;
alter table school_crm.email_outbox enable row level security;
revoke all on school_crm.email_templates,school_crm.email_outbox from public,anon,authenticated;
alter table school_crm.leads add column if not exists email_language text not null default 'en' check(email_language in ('en','pl','ru','uk'));

-- Preserve the existing intake validation and capture the chosen website language.
do $migration$
declare name text; definition text; original text;
begin
 foreach name in array array['crm_trial_inquiry','website_checkout_inquiry'] loop
  original:=pg_get_functiondef(format('public.%I(jsonb)',name)::regprocedure);
  if position('email_language' in original)>0 then continue;end if;
  definition:=replace(original,'source,discovery_source)','source,discovery_source,email_language)');
  definition:=replace(definition,'else null end) returning id','else null end,case when p_data->>''language'' in (''en'',''pl'',''ru'',''uk'') then p_data->>''language'' else ''en'' end) returning id');
  if definition=original or position('source,discovery_source,email_language)' in definition)=0 then raise exception 'Unexpected intake function: %',name;end if;
  execute definition;
 end loop;
end $migration$;

create or replace function school_crm.queue_confirmation_email() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_kind text;v_email text;v_name text;v_language text;v_context jsonb;t school_crm.email_templates;c school_crm.classes;
begin
 if tg_table_name='website_checkouts' then
  if new.status<>'Confirmed by staff' or old.status='Confirmed by staff' then return new;end if;
  v_kind:='payment';v_email:=new.email;v_name:=new.name;
  select email_language into v_language from school_crm.leads where id=new.lead_id;
  v_context:=jsonb_build_object('name',v_name,'class',case when new.offer='private' then 'Private class' when new.offer='ladies' then 'Ladies’ Solo' else 'Partner groups' end,'amount',new.total::text||' PLN','reference',new.reference);
 else
  if new.status<>'Booked' then
   update school_crm.email_outbox set status='skipped',error='Booking is no longer active' where kind='booking' and entity_id=new.id and status in ('pending','failed');return new;
  end if;
  if tg_op='UPDATE' and old.status='Booked' then return new;end if;
  v_kind:='booking';
  select coalesce(nullif(s.email,''),l.email),coalesce(s.name,l.name),coalesce(l.email_language,(select email_language from school_crm.leads where lower(email)=lower(s.email) order by created_at desc limit 1),'en') into v_email,v_name,v_language
   from school_crm.bookings b left join school_crm.students s on s.id=b.student_id left join school_crm.leads l on l.id=b.lead_id where b.id=new.id;
  select * into c from school_crm.classes where id=new.class_id;
  v_context:=jsonb_build_object('name',v_name,'class',c.group_name,'date',to_char(c.starts_at at time zone 'Europe/Warsaw','YYYY-MM-DD'),'time',to_char(c.starts_at at time zone 'Europe/Warsaw','HH24:MI'),'studio',c.room,'teacher',c.instructor,'reference',new.id::text);
 end if;
 select * into t from school_crm.email_templates where kind=v_kind and language=coalesce(v_language,'en');
 if not found then select * into t from school_crm.email_templates where kind=v_kind and language='en';end if;
 insert into school_crm.email_outbox(kind,entity_id,recipient,language,context,template,status,error)
 values(v_kind,new.id,coalesce(v_email,''),coalesce(t.language,'en'),v_context,to_jsonb(t),
 case when coalesce(v_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or t.kind is null or not t.enabled then 'skipped' else 'pending' end,
 case when coalesce(v_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then 'No valid customer email' when t.kind is null or not t.enabled then 'Template is disabled or missing' else null end)
 on conflict(kind,entity_id) do nothing;
 return new;
end $$;
revoke all on function school_crm.queue_confirmation_email() from public,anon,authenticated;
drop trigger if exists payment_confirmation_email on school_crm.website_checkouts;
create trigger payment_confirmation_email after update of status on school_crm.website_checkouts for each row execute function school_crm.queue_confirmation_email();
drop trigger if exists booking_confirmation_email on school_crm.bookings;
create trigger booking_confirmation_email after insert or update of status on school_crm.bookings for each row execute function school_crm.queue_confirmation_email();

create or replace function public.crm_emails(p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare row school_crm.email_outbox; v_template school_crm.email_templates;v_ids uuid[];
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 if length(p_data::text)>100000 then raise exception 'Input too large';end if;
 if p_action='list' then return jsonb_build_object('templates',(select coalesce(jsonb_agg(template_row order by template_row.kind,template_row.language),'[]') from school_crm.email_templates template_row),'log',(select coalesce(jsonb_agg(x),'[]') from (select id,kind,recipient,language,status,attempts,error,created_at,sent_at from school_crm.email_outbox order by created_at desc limit 50)x),'pending',(select count(*) from school_crm.email_outbox where status in ('pending','failed','sending')));
 elsif p_action='save' then
  if coalesce(length(trim(p_data->>'subject')),0) not between 1 and 180 or position(E'\n' in p_data->>'subject')>0 or position(E'\r' in p_data->>'subject')>0 or coalesce(length(trim(p_data->>'heading')),0) not between 1 and 180 or coalesce(length(trim(p_data->>'body')),0) not between 1 and 6000 or coalesce(length(trim(p_data->>'button_label')),0) not between 1 and 60 or coalesce(length(p_data->>'footer'),0)>600 then raise exception 'Check email copy lengths';end if;
  update school_crm.email_templates set subject=trim(p_data->>'subject'),heading=trim(p_data->>'heading'),body=trim(p_data->>'body'),button_label=trim(p_data->>'button_label'),footer=coalesce(p_data->>'footer',''),enabled=coalesce((p_data->>'enabled')::boolean,false),revision=revision+1,updated_at=now() where kind=p_data->>'kind' and language=p_data->>'language' and revision=(p_data->>'revision')::integer returning * into v_template;
  if not found then raise exception 'Template changed. Reload before saving.';end if;return to_jsonb(v_template);
 elsif p_action='claim' then
  select coalesce(array_agg(value::uuid),'{}') into v_ids from jsonb_array_elements_text(coalesce(p_data->'entities','[]'));
  update school_crm.email_outbox set status='review',error='Automatic retry window ended; review in Resend before resending' where status in ('pending','failed','sending') and first_attempt_at<now()-interval '23 hours';
  select * into row from school_crm.email_outbox where (status in ('pending','failed') or status='sending' and claimed_at<now()-interval '2 minutes') and attempts<5 and (p_data->>'id' is null or id=(p_data->>'id')::uuid) and (cardinality(v_ids)=0 or entity_id=any(v_ids)) order by created_at for update skip locked limit 1;
  if not found then return 'null'::jsonb;end if;
  update school_crm.email_outbox set status='sending',attempts=attempts+1,claim_token=gen_random_uuid(),claimed_at=now(),first_attempt_at=coalesce(first_attempt_at,now()),error=null where id=row.id returning * into row;return to_jsonb(row);
 elsif p_action='prepare' then
  update school_crm.email_outbox set message=coalesce(message,p_data->'message') where id=(p_data->>'id')::uuid and claim_token=(p_data->>'claim')::uuid and status='sending' returning * into row;
  if not found then raise exception 'Email claim expired';end if;return row.message;
 elsif p_action='finish' then
  update school_crm.email_outbox set status=case when coalesce(p_data->>'provider_id','')<>'' then 'sent' else 'failed' end,provider_id=nullif(p_data->>'provider_id',''),sent_at=case when coalesce(p_data->>'provider_id','')<>'' then now() else null end,error=left(p_data->>'error',500),claim_token=null where id=(p_data->>'id')::uuid and claim_token=(p_data->>'claim')::uuid and status='sending';
  if not found then raise exception 'Email claim expired';end if;return jsonb_build_object('saved',true);
 end if;
 raise exception 'Unknown email action';
end $$;
revoke all on function public.crm_emails(text,jsonb) from public,anon;
grant execute on function public.crm_emails(text,jsonb) to authenticated;

insert into school_crm.email_templates(kind,language,subject,heading,body,button_label,footer) values
('payment','en','Payment confirmed · AuraTango','Thank you. Your payment is confirmed.','Hello {{name}},
We have confirmed your payment of {{amount}} for {{class}}.
Your purchase reference is {{reference}}. Your confirmed class details, if scheduled, arrive in a separate booking email.','My account','AuraTango · Move / Connect / Belong
Questions? Reply to this email and our school team will help.'),
('booking','en','Your class is booked · AuraTango','A place for you at the studio.','Hello {{name}},
Your place in {{class}} is confirmed.
Date: {{date}}
Time: {{time}} · Warsaw
Studio: {{studio}}
Teacher: {{teacher}}
Booking reference: {{reference}}','My account','AuraTango · Move / Connect / Belong
Questions? Reply to this email and our school team will help.'),
('payment','pl','Płatność potwierdzona · AuraTango','Dziękujemy. Płatność potwierdzona.','Cześć {{name}},
Potwierdziliśmy płatność {{amount}} za {{class}}.
Numer zakupu: {{reference}}. Szczegóły potwierdzonej lekcji, jeśli została zaplanowana, otrzymasz w osobnym e-mailu.','Moje konto','AuraTango · Move / Connect / Belong
Masz pytania? Odpowiedz na ten e-mail, a nasz zespół pomoże.'),
('booking','pl','Twoja lekcja jest zarezerwowana · AuraTango','Twoje miejsce w studiu.','Cześć {{name}},
Twoje miejsce na {{class}} jest potwierdzone.
Data: {{date}}
Godzina: {{time}} · Warszawa
Studio: {{studio}}
Prowadzący: {{teacher}}
Numer rezerwacji: {{reference}}','Moje konto','AuraTango · Move / Connect / Belong
Masz pytania? Odpowiedz na ten e-mail, a nasz zespół pomoże.'),
('payment','ru','Оплата подтверждена · AuraTango','Спасибо. Ваша оплата подтверждена.','Здравствуйте, {{name}}!
Мы подтвердили оплату {{amount}} за {{class}}.
Номер покупки: {{reference}}. Подробности подтверждённого занятия, если оно назначено, придут отдельным письмом.','Личный кабинет','AuraTango · Move / Connect / Belong
Есть вопросы? Ответьте на это письмо, и команда школы поможет.'),
('booking','ru','Вы записаны на занятие · AuraTango','Ваше место в студии.','Здравствуйте, {{name}}!
Ваше место на {{class}} подтверждено.
Дата: {{date}}
Время: {{time}} · Варшава
Студия: {{studio}}
Преподаватель: {{teacher}}
Номер записи: {{reference}}','Личный кабинет','AuraTango · Move / Connect / Belong
Есть вопросы? Ответьте на это письмо, и команда школы поможет.'),
('payment','uk','Оплату підтверджено · AuraTango','Дякуємо. Вашу оплату підтверджено.','Вітаємо, {{name}}!
Ми підтвердили оплату {{amount}} за {{class}}.
Номер купівлі: {{reference}}. Подробиці підтвердженого заняття, якщо його призначено, надійдуть окремим листом.','Мій кабінет','AuraTango · Move / Connect / Belong
Маєте запитання? Дайте відповідь на цей лист, і команда школи допоможе.'),
('booking','uk','Вас записано на заняття · AuraTango','Ваше місце у студії.','Вітаємо, {{name}}!
Ваше місце на {{class}} підтверджено.
Дата: {{date}}
Час: {{time}} · Варшава
Студія: {{studio}}
Викладач: {{teacher}}
Номер запису: {{reference}}','Мій кабінет','AuraTango · Move / Connect / Belong
Маєте запитання? Дайте відповідь на цей лист, і команда школи допоможе.')
on conflict(kind,language) do nothing;
