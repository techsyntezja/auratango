-- Scheduling directory only; adding a teacher does not grant staff access.
create table school_crm.teachers (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 120),
 enabled boolean not null default true,
 updated_at timestamptz not null default now()
);
create unique index teachers_name_unique on school_crm.teachers(lower(name));
alter table school_crm.teachers enable row level security;
revoke all on school_crm.teachers from public,anon,authenticated;
insert into school_crm.teachers(name)
 select distinct on(lower(name)) name from (
  select trim(instructor) name from school_crm.classes where length(trim(instructor)) between 1 and 120
  union select 'Rick Daniel' union select 'Anna'
 ) seed order by lower(name),name;
create function public.crm_teachers(p_action text,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare teacher_id uuid;teacher_name text;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then
  raise exception 'Administrator access required' using errcode='42501';
 end if;
 if p_action='teacher_list' then
  return coalesce((select jsonb_agg(to_jsonb(t) order by lower(t.name)) from school_crm.teachers t),'[]'::jsonb);
 elsif p_action='teacher_save' then
  teacher_name:=trim(regexp_replace(coalesce(p_data->>'name',''),'\s+',' ','g'));
  if length(teacher_name) not between 1 and 120 then raise exception 'Enter a teacher name (up to 120 characters).';end if;
  teacher_id:=nullif(p_data->>'id','')::uuid;
  if exists(select 1 from school_crm.teachers where lower(name)=lower(teacher_name) and (teacher_id is null or id<>teacher_id)) then raise exception 'A teacher with this name already exists.';end if;
  if teacher_id is null then
   insert into school_crm.teachers(name,enabled) values(teacher_name,coalesce((p_data->>'enabled')::boolean,true)) returning id into teacher_id;
  else
   update school_crm.teachers set name=teacher_name,enabled=coalesce((p_data->>'enabled')::boolean,true),updated_at=now() where id=teacher_id;
   if not found then raise exception 'Teacher not found.';end if;
  end if;
  return jsonb_build_object('id',teacher_id);
 end if;
 raise exception 'Unknown teacher action';
end $$;
revoke all on function public.crm_teachers(text,jsonb) from public,anon;
grant execute on function public.crm_teachers(text,jsonb) to authenticated;
