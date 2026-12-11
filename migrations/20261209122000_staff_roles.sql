create function public.mont_staff_members()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if public.mont_staff_role() is distinct from 'admin' then
    raise exception 'La administración de usuarios requiere una cuenta administradora.' using errcode = '42501';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', member.id, 'name', member.name, 'email', member.email, 'role', staff.role
    ) order by member.name, member.id), '[]'::jsonb)
    from auth."user" member
    left join mont_private.staff staff on staff.user_id = member.id
  );
end;
$$;

create function public.mont_set_staff_role(p_user_id text, p_role text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  member record;
begin
  if public.mont_staff_role() is distinct from 'admin' then
    raise exception 'La administración de usuarios requiere una cuenta administradora.' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then raise exception 'No podés cambiar tu propio rol.'; end if;
  if p_role is not null and p_role not in ('admin', 'employee') then raise exception 'Rol inválido.'; end if;
  select id, name, email into member from auth."user" where id = p_user_id;
  if not found then raise exception 'No encontramos la cuenta.'; end if;

  if p_role is null then
    delete from mont_private.staff where user_id = p_user_id;
  else
    insert into mont_private.staff(user_id, role) values (p_user_id, p_role)
    on conflict (user_id) do update set role = excluded.role;
  end if;
  return jsonb_build_object('id', member.id, 'name', member.name, 'email', member.email, 'role', p_role);
end;
$$;

revoke all on function public.mont_staff_members(), public.mont_set_staff_role(text, text) from public, anon, authenticated;
grant execute on function public.mont_staff_members(), public.mont_set_staff_role(text, text) to authenticated;
