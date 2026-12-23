-- Foto propia para cada sabor: { "Ananá": "data:image/jpeg;base64,..." }.
-- La ficha manda solo qué sabores tienen foto; cada una se pide recién cuando el cliente toca ese sabor.
create function mont_private.valid_option_photos(photos jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select case when jsonb_typeof(photos) is distinct from 'object' then false else (
    select count(*) <= 30 and coalesce(bool_and(
      length(key) between 1 and 30
      and jsonb_typeof(value) = 'string'
      and length(value #>> '{}') <= 81920
      and value #>> '{}' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'), true)
    from jsonb_each(photos)
  ) end;
$$;
-- La restricción se evalúa en cada alta o cambio: sin este permiso el panel no puede guardar productos.
revoke all on function mont_private.valid_option_photos(jsonb) from public, anon;
grant execute on function mont_private.valid_option_photos(jsonb) to authenticated;

alter table public.mont_products add column option_photos jsonb not null default '{}'
  constraint mont_products_option_photos_format check (mont_private.valid_option_photos(option_photos));

-- Igual que antes, más `photo_options`.
create or replace function public.mont_catalog_item(p_id integer)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select mont_private.catalog_product(product) || jsonb_build_object(
    'images',
    (select coalesce(jsonb_agg(jsonb_build_object('url', url)), '[]'::jsonb)
     from (select product.photo as url where product.photo is not null
           union all
           select value #>> '{}' from jsonb_array_elements(product.extra_photos)) photos),
    'photo_options',
    (select coalesce(jsonb_agg(value order by position), '[]'::jsonb)
     from jsonb_array_elements(product.options) with ordinality as flavor(value, position)
     where product.option_photos ? (value #>> '{}')))
  from public.mont_products product
  cross join public.mont_settings settings
  where product.id = p_id and product.activo and product.visible_en_web
    and (settings.show_out_of_stock or product.stock_status <> 'sin_stock');
$$;

create function public.mont_option_photo(p_id integer, p_option text)
returns text
language sql stable security definer
set search_path = ''
as $$
  select product.option_photos ->> p_option
  from public.mont_products product
  cross join public.mont_settings settings
  where product.id = p_id and product.activo and product.visible_en_web and product.options ? p_option
    and (settings.show_out_of_stock or product.stock_status <> 'sin_stock');
$$;
revoke all on function public.mont_option_photo(integer, text) from public;
grant execute on function public.mont_option_photo(integer, text) to anon, authenticated;
