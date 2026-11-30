-- Request acknowledgments are distinct from confirmed bookings and payments.
alter table school_crm.email_templates drop constraint if exists email_templates_kind_check;
alter table school_crm.email_templates add constraint email_templates_kind_check check(kind in ('payment','booking','request'));
alter table school_crm.email_outbox drop constraint if exists email_outbox_kind_check;
alter table school_crm.email_outbox add constraint email_outbox_kind_check check(kind in ('payment','booking','request'));

create schema if not exists request_delivery;
revoke all on schema request_delivery from public;
grant usage on schema request_delivery to anon,authenticated;

-- These private helpers deliberately accept anonymous intake. They cannot list
-- records, choose a different recipient, modify templates or send arbitrary HTML.
create or replace function request_delivery.submit(p_kind text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_result jsonb;v_lead school_crm.leads;v_template school_crm.email_templates;v_job school_crm.email_outbox;v_existing boolean;v_submission uuid;
begin
 if length(p_data::text)>10000 then raise exception 'Input too large';end if;
 v_submission:=(p_data->>'submission_id')::uuid;
 if v_submission is null then raise exception 'Submission ID required';end if;
 perform pg_advisory_xact_lock(hashtextextended(v_submission::text,1));
 select exists(select 1 from school_crm.leads where submission_id=v_submission) or exists(select 1 from school_crm.website_checkouts where id=v_submission) into v_existing;
 if p_kind='trial' then v_result:=public.crm_trial_inquiry(p_data);
 elsif p_kind='contact' then v_result:=public.crm_contact_inquiry(p_data);
 elsif p_kind='checkout' then v_result:=public.website_checkout_inquiry(p_data);
 else raise exception 'Invalid request type';end if;
 -- Never expose or email historical records through a replayed submission ID.
 if v_existing then return jsonb_build_object('result',v_result);end if;
 select * into v_lead from school_crm.leads where submission_id=v_submission;
 if not found and p_kind='checkout' then
  select l.* into v_lead from school_crm.leads l join school_crm.website_checkouts w on w.lead_id=l.id where w.id=(v_result->>'id')::uuid;
 end if;
 if not found or coalesce(v_lead.email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then return jsonb_build_object('result',v_result);end if;
 update school_crm.leads set email_language=case when p_data->>'language' in ('en','pl','ru','uk') then p_data->>'language' else 'en' end where id=v_lead.id returning * into v_lead;
 perform pg_advisory_xact_lock(hashtextextended(v_lead.email,2));
 select * into v_template from school_crm.email_templates where kind='request' and language=v_lead.email_language;
 if not found then select * into v_template from school_crm.email_templates where kind='request' and language='en';end if;
 insert into school_crm.email_outbox(kind,entity_id,recipient,language,context,template,status,error)
 values('request',v_submission,v_lead.email,v_lead.email_language,jsonb_build_object('name',v_lead.name,'reference',v_submission::text),to_jsonb(v_template),
 case when v_template.kind is null or not v_template.enabled then 'skipped'
 when exists(select 1 from school_crm.email_outbox where kind='request' and recipient=v_lead.email and created_at>now()-interval '15 minutes' and status<>'skipped') then 'skipped' else 'pending' end,
 case when v_template.kind is null or not v_template.enabled then 'Template is disabled or missing'
 when exists(select 1 from school_crm.email_outbox where kind='request' and recipient=v_lead.email and created_at>now()-interval '15 minutes' and status<>'skipped') then 'A recent request receipt already exists' else null end)
 on conflict(kind,entity_id) do nothing returning * into v_job;
 if v_job.status='pending' then
  update school_crm.email_outbox set status='sending',attempts=1,claim_token=gen_random_uuid(),claimed_at=now(),first_attempt_at=now() where id=v_job.id returning * into v_job;
  return jsonb_build_object('result',v_result,'job',to_jsonb(v_job));
 end if;
 return jsonb_build_object('result',v_result);
end $$;

create or replace function request_delivery.finish(p_id uuid,p_claim uuid,p_provider_id text,p_error text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 -- A 128-bit one-use capability, returned only for the newly saved request.
 -- It grants no access to other requests or to booking/payment confirmations.
 update school_crm.email_outbox set status=case when coalesce(p_provider_id,'')<>'' then 'sent' else 'failed' end,
 provider_id=nullif(left(p_provider_id,200),''),error=left(p_error,500),claim_token=null,
 sent_at=case when coalesce(p_provider_id,'')<>'' then now() else null end
 where id=p_id and kind='request' and claim_token=p_claim and status='sending' and attempts=1 and claimed_at>now()-interval '2 minutes';
 if not found then raise exception 'Receipt claim expired' using errcode='42501';end if;
 return jsonb_build_object('saved',true);
end $$;
revoke all on function request_delivery.submit(text,jsonb),request_delivery.finish(uuid,uuid,text,text) from public;
grant execute on function request_delivery.submit(text,jsonb),request_delivery.finish(uuid,uuid,text,text) to anon,authenticated;
create or replace function public.website_submit_request(p_kind text,p_data jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select request_delivery.submit(p_kind,p_data); $$;
create or replace function public.website_finish_request_email(p_id uuid,p_claim uuid,p_provider_id text default null,p_error text default null) returns jsonb
language sql security invoker set search_path='' as $$ select request_delivery.finish(p_id,p_claim,p_provider_id,p_error); $$;
revoke all on function public.website_submit_request(text,jsonb),public.website_finish_request_email(uuid,uuid,text,text) from public;
grant execute on function public.website_submit_request(text,jsonb),public.website_finish_request_email(uuid,uuid,text,text) to anon,authenticated;

-- Correct a legacy over-escaped email-domain dot in the trial intake validator.
do $$ declare v_definition text;begin
 v_definition:=pg_get_functiondef('public.crm_trial_inquiry(jsonb)'::regprocedure);
 execute replace(v_definition,chr(92)||chr(92)||'.','[.]');
end $$;

insert into school_crm.email_templates(kind,language,subject,heading,body,button_label,footer) values
('request','en','Your request is received · AuraTango','Thank you for getting in touch.','Hello {{name}},
We have received your request. Our school team will review it and contact you to discuss the details. This email acknowledges your request; it does not confirm a booking or payment.','My account','AuraTango · Move / Connect / Belong
Questions? Reply to this email and our school team will help.'),
('request','pl','Otrzymaliśmy Twoje zgłoszenie · AuraTango','Dziękujemy za kontakt.','Cześć {{name}},
Otrzymaliśmy Twoje zgłoszenie. Zespół szkoły zapozna się z nim i skontaktuje się z Tobą, aby omówić szczegóły. Ten e-mail potwierdza otrzymanie zgłoszenia, a nie rezerwację lub płatność.','Moje konto','AuraTango · Move / Connect / Belong
Masz pytania? Odpowiedz na ten e-mail, a nasz zespół pomoże.'),
('request','ru','Ваша заявка получена · AuraTango','Спасибо за обращение.','Здравствуйте, {{name}}!
Мы получили вашу заявку. Команда школы рассмотрит её и свяжется с вами для обсуждения деталей. Это письмо подтверждает получение заявки, а не бронирование или оплату.','Личный кабинет','AuraTango · Move / Connect / Belong
Есть вопросы? Ответьте на это письмо, и команда школы поможет.'),
('request','uk','Вашу заявку отримано · AuraTango','Дякуємо за звернення.','Вітаємо, {{name}}!
Ми отримали вашу заявку. Команда школи розгляне її та зв’яжеться з вами для обговорення деталей. Цей лист підтверджує отримання заявки, а не бронювання чи оплату.','Мій кабінет','AuraTango · Move / Connect / Belong
Маєте запитання? Дайте відповідь на цей лист, і команда школи допоможе.')
on conflict(kind,language) do nothing;
