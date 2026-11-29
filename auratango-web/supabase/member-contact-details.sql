-- Editable contact details belong to the verified account; past purchases remain unchanged.
alter table school_crm.customer_profiles add column if not exists name text check(length(name) between 1 and 120), add column if not exists phone text check(phone='' or phone ~ '^\+[1-9][0-9]{6,14}$');
create or replace function public.member_portal(p_action text default 'history',p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();v_email text;v_photo text;
begin
 select lower(email) into v_email from auth.users where id=v_uid and email_confirmed_at is not null;
 if v_email is null then raise exception 'Verified sign-in required' using errcode='42501';end if;
 if p_action='contact_save' then
 if coalesce(length(trim(p_data->>'name')),0) not between 1 and 120 or coalesce(p_data->>'phone','')<>'' and (p_data->>'phone') !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'Enter a name and valid international phone number';end if;
 insert into school_crm.customer_profiles(user_id,name,phone) values(v_uid,trim(p_data->>'name'),coalesce(p_data->>'phone','')) on conflict(user_id) do update set name=excluded.name,phone=excluded.phone,updated_at=now();
 return jsonb_build_object('profile',jsonb_build_object('name',trim(p_data->>'name'),'phone',coalesce(p_data->>'phone','')));
 elsif p_action='profile_save' then
 v_photo:=nullif(p_data->>'photo','');if v_photo is not null and (length(v_photo)>500000 or v_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then raise exception 'Choose a smaller JPEG profile photo';end if;
 insert into school_crm.customer_profiles(user_id,photo) values(v_uid,v_photo) on conflict(user_id) do update set photo=excluded.photo,updated_at=now();
 return jsonb_build_object('photo',v_photo);
 elsif p_action<>'history' then raise exception 'Unknown account action';end if;
 return jsonb_build_object('checkouts',coalesce((select jsonb_agg(c order by c.created_at desc) from school_crm.website_checkouts c where c.email=v_email),'[]'),
 'memberships',coalesce((select jsonb_agg(m) from school_crm.memberships m join school_crm.students s on s.id=m.student_id where lower(s.email)=v_email),'[]'),
 'bookings',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'status',b.status,'attendance',b.attendance,'class',jsonb_build_object('group_name',c.group_name,'starts_at',c.starts_at,'ends_at',c.ends_at,'room',c.room,'instructor',c.instructor))) from school_crm.bookings b join school_crm.classes c on c.id=b.class_id left join school_crm.students s on s.id=b.student_id left join school_crm.leads l on l.id=b.lead_id where lower(s.email)=v_email or lower(l.email)=v_email),'[]'),
 'requests',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'name',l.name,'source',l.source,'status',l.status,'preference',l.preference,'created_at',l.created_at)) from school_crm.leads l where lower(l.email)=v_email),'[]'),
 'profile',(select jsonb_build_object('name',name,'phone',phone) from school_crm.customer_profiles where user_id=v_uid),
 'photo',(select photo from school_crm.customer_profiles where user_id=v_uid));
end $$;
revoke all on function public.member_portal(text,jsonb) from public,anon;
grant execute on function public.member_portal(text,jsonb) to authenticated;
