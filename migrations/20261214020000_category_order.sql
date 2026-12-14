-- Orden manual de categorías y "Ofertas" automático (por el tilde En promoción, no por categoría).

alter table public.mont_categories add column sort_order integer not null default 1000;

update public.mont_categories category set sort_order = ordered.position
from (select id, row_number() over (order by name, id) as position from public.mont_categories) ordered
where ordered.id = category.id;

-- La categoría "Ofertas" cargada a mano se reemplaza por el filtro automático:
-- sus productos quedan tildados como En promoción y la categoría se desactiva.
update public.mont_products set en_promocion = true, category_id = null
where category_id in (select id from public.mont_categories where lower(btrim(name)) in ('oferta', 'ofertas'));
update public.mont_categories set active = false where lower(btrim(name)) in ('oferta', 'ofertas');

create or replace function public.mont_catalog_categories()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(category) order by category.sort_order, category.name), '[]'::jsonb)
  from public.mont_categories category
  where category.active;
$$;

-- Mueve una categoría un lugar (p_delta = -1 sube, 1 baja). Renumera para que el orden quede limpio.
create function public.mont_move_category(p_id integer, p_delta integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  current_position integer;
  target_id integer;
begin
  if public.mont_staff_role() is null then
    raise exception 'Ingresá con una cuenta del panel.' using errcode = '42501';
  end if;
  if p_delta not in (-1, 1) then raise exception 'Movimiento inválido.'; end if;

  update public.mont_categories category set sort_order = ordered.position * 10
  from (select id, row_number() over (order by sort_order, name, id) as position from public.mont_categories) ordered
  where ordered.id = category.id;

  select sort_order into current_position from public.mont_categories where id = p_id;
  if not found then raise exception 'No encontramos la categoría.'; end if;
  select id into target_id from public.mont_categories where sort_order = current_position + p_delta * 10;
  if not found then return; end if;

  update public.mont_categories set sort_order = current_position + p_delta * 10 where id = p_id;
  update public.mont_categories set sort_order = current_position where id = target_id;
end;
$$;

revoke all on function public.mont_move_category(integer, integer) from public, anon, authenticated;
grant execute on function public.mont_move_category(integer, integer) to authenticated;
