alter table school_crm.leads add archived_at timestamptz,add archived_by uuid,add archive_reason text not null default '' check(length(archive_reason)<=500);
alter table school_crm.students add archived_at timestamptz,add archived_by uuid,add archive_reason text not null default '' check(length(archive_reason)<=500);
create function public.crm_archive(p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare record_id uuid:=(p_data->>'id')::uuid;entity text:=p_data->>'entity';archiving boolean;previous timestamptz;reason text:=trim(coalesce(p_data->>'reason',''));changed boolean;
begin
 if auth.uid() is null or not exists(select 1 from public.cms_admins where user_id=auth.uid()) then raise exception 'Administrator access required' using errcode='42501';end if;
 if p_action is distinct from 'archive_set' or entity is null or entity not in ('lead','student') or record_id is null or jsonb_typeof(p_data->'archived') is distinct from 'boolean' or length(reason)>500 then raise exception 'Invalid archive details';end if;
 archiving:=(p_data->>'archived')::boolean;
 if entity='lead' then select archived_at into previous from school_crm.leads where id=record_id for update;
 else select archived_at into previous from school_crm.students where id=record_id for update;end if;
 if not found then raise exception 'Record not found';end if;
 changed:=(previous is not null)<>archiving;
 if changed then
  if entity='lead' then update school_crm.leads set archived_at=case when archiving then now() end,archived_by=case when archiving then auth.uid() end,archive_reason=case when archiving then reason else '' end where id=record_id;
  else update school_crm.students set archived_at=case when archiving then now() end,archived_by=case when archiving then auth.uid() end,archive_reason=case when archiving then reason else '' end where id=record_id;end if;
  insert into school_crm.history(lead_id,student_id,event,detail,actor) values(case when entity='lead' then record_id end,case when entity='student' then record_id end,case when archiving then 'Record archived' else 'Record restored' end,case when archiving then coalesce(nullif(reason,''),'Not continuing classes') else 'Returned to active list' end,auth.uid());
 end if;
 return jsonb_build_object('id',record_id,'entity',entity,'archived',archiving,'changed',changed);
end $$;
revoke all on function public.crm_archive(text,jsonb) from public,anon;
grant execute on function public.crm_archive(text,jsonb) to authenticated;
