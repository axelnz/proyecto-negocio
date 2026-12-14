-- Rol GOAT: el dueño. Puede todo, incluido asignar o quitar GOAT.
-- Admin también administra usuarios, pero no puede tocar a un GOAT ni nombrar GOAT.
-- Los administradores que existían pasan a GOAT (al crear este rol solo existe la cuenta del dueño).

alter table mont_private.staff drop constraint staff_role_check;
alter table mont_private.staff add constraint staff_role_check
  check (role in ('goat', 'admin', 'employee'));

update mont_private.staff set role = 'goat' where role = 'admin';

create or replace function public.mont_staff_members()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if public.mont_staff_role() is null or public.mont_staff_role() not in ('goat', 'admin') then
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

create or replace function public.mont_set_staff_role(p_user_id text, p_role text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  caller_role text := public.mont_staff_role();
  member record;
  member_role text;
begin
  if caller_role is null or caller_role not in ('goat', 'admin') then
    raise exception 'La administración de usuarios requiere una cuenta administradora.' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then raise exception 'No podés cambiar tu propio rol.'; end if;
  if p_role is not null and p_role not in ('goat', 'admin', 'employee') then raise exception 'Rol inválido.'; end if;
  select id, name, email into member from auth."user" where id = p_user_id;
  if not found then raise exception 'No encontramos la cuenta.'; end if;

  select role into member_role from mont_private.staff where user_id = p_user_id;
  if caller_role <> 'goat' and (member_role = 'goat' or p_role = 'goat') then
    raise exception 'Solo un GOAT puede asignar o modificar el rol GOAT.' using errcode = '42501';
  end if;

  if p_role is null then
    delete from mont_private.staff where user_id = p_user_id;
  else
    insert into mont_private.staff(user_id, role) values (p_user_id, p_role)
    on conflict (user_id) do update set role = excluded.role;
  end if;
  return jsonb_build_object('id', member.id, 'name', member.name, 'email', member.email, 'role', p_role);
end;
$$;
