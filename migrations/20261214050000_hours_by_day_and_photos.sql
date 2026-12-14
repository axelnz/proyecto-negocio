-- 1. Horario de atención por día de la semana.
--    Nuevo formato: { "days": [ [turnos del domingo], [lunes], ..., [sábado] ] }, cada turno {"from":"08:00","to":"21:00"}.
--    Un día sin turnos está cerrado.
alter table public.mont_settings drop constraint mont_settings_opening_hours_check;

update public.mont_settings set opening_hours = jsonb_build_object('days', (
  select jsonb_agg(
    case when (opening_hours->'closed_days') @> to_jsonb(day) then '[]'::jsonb else opening_hours->'ranges' end
    order by day)
  from generate_series(0, 6) as day
))
where opening_hours ? 'ranges';

alter table public.mont_settings alter column opening_hours set default
  '{"days":[[{"from":"07:30","to":"13:30"},{"from":"16:00","to":"21:30"}],[{"from":"07:30","to":"13:30"},{"from":"16:00","to":"21:30"}],[{"from":"07:30","to":"13:30"},{"from":"16:00","to":"21:30"}],[{"from":"07:30","to":"13:30"},{"from":"16:00","to":"21:30"}],[{"from":"07:30","to":"13:30"},{"from":"16:00","to":"21:30"}],[{"from":"07:30","to":"13:30"},{"from":"16:00","to":"21:30"}],[{"from":"07:30","to":"13:30"},{"from":"16:00","to":"21:30"}]]}';

alter table public.mont_settings add constraint mont_settings_opening_hours_check check (
  jsonb_typeof(opening_hours) = 'object'
  and jsonb_typeof(opening_hours->'days') = 'array'
  and jsonb_array_length(opening_hours->'days') = 7
  and octet_length(opening_hours::text) <= 2000
);

-- 2. Hasta 3 fotos por producto: `photo` sigue siendo la principal (la del catálogo)
--    y `extra_photos` guarda hasta 2 más, que se ven en el detalle.
alter table public.mont_products add column extra_photos jsonb not null default '[]' check (
  jsonb_typeof(extra_photos) = 'array'
  and jsonb_array_length(extra_photos) <= 2
  and octet_length(extra_photos::text) <= 2 * 245760 + 16
);

create function mont_private.valid_photos(photos jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select coalesce(bool_and(jsonb_typeof(value) = 'string'
    and value #>> '{}' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'), true)
  from jsonb_array_elements(photos);
$$;
alter table public.mont_products add constraint mont_products_extra_photos_format check (mont_private.valid_photos(extra_photos));

-- El detalle devuelve todas las fotos; el listado del catálogo sigue mandando solo la principal.
create or replace function public.mont_catalog_item(p_id integer)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select mont_private.catalog_product(product) || jsonb_build_object('images',
    (select coalesce(jsonb_agg(jsonb_build_object('url', url)), '[]'::jsonb)
     from (select product.photo as url where product.photo is not null
           union all
           select value #>> '{}' from jsonb_array_elements(product.extra_photos)) photos))
  from public.mont_products product
  cross join public.mont_settings settings
  where product.id = p_id and product.activo and product.visible_en_web
    and (settings.show_out_of_stock or product.stock_status <> 'sin_stock');
$$;
