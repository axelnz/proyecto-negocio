-- Menos trabajo para la base: el catálogo viaja sin fotos (se piden de a tandas, solo las que se ven)
-- y el panel trae los pedidos abiertos y los últimos terminados, no todo el historial.
-- mont_catalog() queda como estaba para las páginas que ya estén abiertas.

-- Cambia solo si cambia la foto del catálogo: el celular guarda las fotos y no las vuelve a bajar.
alter table public.mont_products add column photo_version text
  generated always as (md5(coalesce(photo_thumb, photo))) stored;

-- Las columnas van una por una a propósito: pasar el producto entero obliga a la base a leer también sus fotos.
create function public.mont_catalog_list()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', product.id, 'name', product.name, 'price', product.price,
    'previous_price', product.previous_price, 'sale_unit', product.sale_unit, 'options', product.options,
    'max_options', product.max_options, 'category_id', product.category_id,
    'category_name', category.name, 'brand_name', brand.name,
    'stock_status', product.stock_status, 'destacado', product.destacado,
    'en_promocion', product.en_promocion, 'custom_label', product.custom_label,
    'photo_version', product.photo_version
  ) order by product.name), '[]'::jsonb)
  from public.mont_products product
  cross join public.mont_settings settings
  left join public.mont_categories category on category.id = product.category_id
  left join public.mont_brands brand on brand.id = product.brand_id
  where product.activo and product.visible_en_web
    and (settings.show_out_of_stock or product.stock_status <> 'sin_stock');
$$;

-- Miniaturas de hasta 24 productos: { "12": "data:image/jpeg;base64,..." }.
create function public.mont_catalog_photos(p_ids integer[])
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(product.id, coalesce(product.photo_thumb, product.photo)), '{}'::jsonb)
  from public.mont_products product
  cross join public.mont_settings settings
  where product.id = any(p_ids[1:24]) and product.photo is not null
    and product.activo and product.visible_en_web
    and (settings.show_out_of_stock or product.stock_status <> 'sin_stock');
$$;

-- Sin security definer: valen los permisos y la RLS de mont_orders.
-- Primera tanda: todos los abiertos, los entregados sin cobrar y los últimos 30 terminados.
-- Con p_before: los 30 terminados anteriores a ese número.
create function public.mont_panel_orders(p_before integer default null)
returns jsonb
language sql stable
set search_path = ''
as $$
  with finished as (
    select o.id from public.mont_orders o
    where o.status in ('delivered', 'cancelled') and (p_before is null or o.id < p_before)
    order by o.id desc limit 30
  ), chosen as (
    select id from finished
    union
    select o.id from public.mont_orders o
    where p_before is null and (o.status not in ('delivered', 'cancelled') or (o.status = 'delivered' and not o.paid))
  )
  select jsonb_build_object(
    'orders', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', o.id, 'date', o.date, 'customer', o.customer, 'notes', o.notes, 'payment', o.payment, 'paid', o.paid,
        'status', o.status, 'items', o.items, 'total', o.total, 'pickup_at', o.pickup_at) order by o.id desc), '[]'::jsonb)
      from public.mont_orders o join chosen using (id)),
    'finished_total', (select count(*) from public.mont_orders where status in ('delivered', 'cancelled')),
    'next_before', (select min(finished.id) from finished
      having exists (select 1 from public.mont_orders older
        where older.status in ('delivered', 'cancelled') and older.id < min(finished.id)))
  );
$$;

revoke all on function public.mont_catalog_list(), public.mont_catalog_photos(integer[]),
  public.mont_panel_orders(integer) from public, anon, authenticated;
grant execute on function public.mont_catalog_list(), public.mont_catalog_photos(integer[]) to anon, authenticated;
grant execute on function public.mont_panel_orders(integer) to authenticated;

create index mont_orders_date on public.mont_orders (date);

-- Freno a los pedidos masivos: cualquiera puede pedir sin cuenta, así que se aceptan hasta 30 cada 10 minutos
-- entre todos los clientes. El resto de la función queda igual.
create or replace function public.mont_create_order(p_request uuid, p_items jsonb, p_payment text,
  p_customer text default '', p_notes text default '', p_whatsapp text default '',
  p_pickup timestamptz default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  current_order public.mont_orders;
  result jsonb;
  contact text := coalesce(p_whatsapp, '');
begin
  if p_request is null then raise exception 'Falta el identificador del pedido.'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text, 0));
  select * into current_order from public.mont_orders where request_id = p_request;
  if found then return to_jsonb(current_order) - 'request_id' - 'customer_whatsapp'; end if;

  if (select count(*) from public.mont_orders where date > now() - interval '10 minutes') >= 30 then
    raise exception 'Hay muchos pedidos en este momento. Probá de nuevo en unos minutos.';
  end if;
  if pg_catalog.char_length(pg_catalog.btrim(coalesce(p_customer, ''))) < 2 then
    raise exception 'Escribí tu nombre para el retiro.';
  end if;
  if contact <> '' and contact !~ '^[1-9][0-9]{7,14}$' then
    raise exception 'Revisá el número de WhatsApp.';
  end if;
  if p_pickup is not null and (p_pickup < now() - interval '10 minutes' or p_pickup > now() + interval '8 days') then
    raise exception 'Elegí otro horario de retiro.';
  end if;

  result := mont_private.mont_create_order(p_request, p_items, p_payment, p_customer, p_notes);
  update public.mont_orders set customer_whatsapp = contact, pickup_at = p_pickup
    where request_id = p_request returning * into current_order;
  return to_jsonb(current_order) - 'request_id' - 'customer_whatsapp';
end;
$$;
revoke all on function public.mont_create_order(uuid, jsonb, text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.mont_create_order(uuid, jsonb, text, text, text, text, timestamptz) to anon, authenticated;
