alter table school_crm.students add gender text not null default 'unspecified' check(gender in ('female','male','unspecified'));
create table school_crm.student_import_requests(id uuid primary key,actor uuid not null,payload jsonb not null,result jsonb not null,created_at timestamptz not null default now());
alter table school_crm.student_import_requests enable row level security;
revoke all on school_crm.student_import_requests from public,anon,authenticated;
create function public.crm_students(p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare rows_json jsonb;item jsonb;checked jsonb:='[]';result jsonb;old school_crm.student_import_requests;request_id uuid;
 name_value text;email_value text;phone_value text;group_value text;gender_value text;issue text;status_value text;
 emails text[]:='{}';phones text[]:='{}';email_id uuid;phone_id uuid;student_id uuid;row_number integer:=1;errors integer:=0;duplicates integer:=0;created integer:=0;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 if p_action not in ('student_preview','student_import','student_create') then raise exception 'Unknown student action';end if;
 rows_json:=case when p_action='student_create' then jsonb_build_array(p_data->'student') else p_data->'rows' end;
 if jsonb_typeof(rows_json) is distinct from 'array' or jsonb_array_length(rows_json) not between 1 and 500 or length(rows_json::text)>300000 then raise exception 'Choose between 1 and 500 students';end if;
 perform pg_advisory_xact_lock(82734621);
 if p_action<>'student_preview' then
  request_id:=(p_data->>'request_id')::uuid;if request_id is null then raise exception 'Request ID required';end if;
  select * into old from school_crm.student_import_requests where id=request_id;
  if found then if old.actor<>auth.uid() or old.payload<>rows_json then raise exception 'Request ID already used';end if;return old.result;end if;
 end if;
 for item in select value from jsonb_array_elements(rows_json) loop
  row_number:=row_number+1;issue:=null;email_id:=null;phone_id:=null;student_id:=null;
  name_value:=trim(coalesce(item->>'name',''));email_value:=nullif(lower(trim(item->>'email')),'');phone_value:=nullif(regexp_replace(coalesce(item->>'phone',''),'[^0-9]','','g'),'');group_value:=trim(coalesce(item->>'group_name',''));gender_value:=coalesce(nullif(item->>'gender',''),'unspecified');
  if length(name_value) not between 1 and 120 then issue:='Name is required (maximum 120 characters)';
  elsif email_value is null and phone_value is null then issue:='Email or phone is required';
  elsif email_value is not null and (length(email_value)>254 or email_value !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') then issue:='Invalid email';
  elsif phone_value is not null and length(phone_value) not between 7 and 15 then issue:='Invalid phone (include country code)';
  elsif length(group_value)>120 then issue:='Class name is too long';
  elsif gender_value not in ('female','male','unspecified') then issue:='Gender must be female, male or unspecified';end if;
  if issue is null then
   select id into email_id from school_crm.students where email_value is not null and lower(trim(email))=email_value;
   select id into phone_id from school_crm.students where phone_value is not null and regexp_replace(coalesce(phone,''),'[^0-9]','','g')=phone_value;
   if email_id is not null and phone_id is not null and email_id<>phone_id then issue:='Email and phone belong to different existing students';end if;
  end if;
  if issue is not null then status_value:='error';errors:=errors+1;
  elsif email_id is not null or phone_id is not null or email_value=any(emails) or phone_value=any(phones) then status_value:='duplicate';duplicates:=duplicates+1;issue:='Already exists; will be skipped';student_id:=coalesce(email_id,phone_id);
  else status_value:='ready';if email_value is not null then emails:=array_append(emails,email_value);end if;if phone_value is not null then phones:=array_append(phones,phone_value);end if;end if;
  checked:=checked||jsonb_build_array(jsonb_build_object('row',row_number,'name',name_value,'email',email_value,'phone',phone_value,'group_name',group_value,'gender',gender_value,'status',status_value,'message',issue,'student_id',student_id));
 end loop;
 if p_action<>'student_preview' then
  if errors>0 then raise exception 'Fix invalid rows before importing';end if;
  for item in select value from jsonb_array_elements(checked) where value->>'status'='ready' loop
   insert into school_crm.students(name,email,phone,group_name,gender) values(item->>'name',item->>'email',item->>'phone',item->>'group_name',item->>'gender') returning id into student_id;
   insert into school_crm.history(student_id,event,detail,actor) values(student_id,'Student added',case when p_action='student_create' then 'Added manually by administrator' else 'Added from spreadsheet by administrator' end,auth.uid());
   created:=created+1;
   checked:=jsonb_set(checked,array[((item->>'row')::integer-2)::text,'student_id'],to_jsonb(student_id));
  end loop;
 end if;
 result:=jsonb_build_object('rows',checked,'created',created,'duplicates',duplicates,'errors',errors,'ready',jsonb_array_length(rows_json)-duplicates-errors);
 if p_action<>'student_preview' then insert into school_crm.student_import_requests(id,actor,payload,result) values(request_id,auth.uid(),rows_json,result);end if;
 return result;
end $$;
revoke all on function public.crm_students(text,jsonb) from public,anon;
grant execute on function public.crm_students(text,jsonb) to authenticated;
-- Manual student bookings retain the declared gender, without assuming a partner's gender.
create or replace function school_crm.booking_participant_genders() returns trigger language plpgsql security definer set search_path='' as $$
declare details jsonb;student_gender text;
begin
 if new.participant_genders='[]' then
  select w.participant_genders into details from school_crm.website_checkouts w where (new.membership_id is not null and w.membership_id=new.membership_id) or (new.lead_id is not null and w.lead_id=new.lead_id) order by w.created_at desc limit 1;
  if details is null or details='[]' then select l.participant_genders into details from school_crm.leads l where l.id=new.lead_id;end if;
  if details is null or details='[]' then select s.gender into student_gender from school_crm.students s where s.id=new.student_id;details:=case when student_gender is null then '[]'::jsonb else jsonb_build_array(student_gender) end;end if;
  new.participant_genders:=school_crm.valid_participant_genders(coalesce(details,'[]'),coalesce(new.seats,1));
 else new.participant_genders:=school_crm.valid_participant_genders(new.participant_genders,coalesce(new.seats,1));end if;return new;
end $$;
