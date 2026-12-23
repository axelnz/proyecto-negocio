-- Precio anterior (para mostrar la rebaja), sabores para elegir y venta por litro.
-- Los productos existentes quedan igual: sin precio anterior, sin sabores y por unidad.
alter table public.mont_products
  add column previous_price numeric(10, 2) check (previous_price >= 0),
  add column sale_unit text not null default 'unidad' check (sale_unit in ('unidad', 'litro')),
  add column options jsonb not null default '[]';

-- Hasta 10 sabores, sin repetir, sin espacios en las puntas y de 1 a 30 letras.
create function mont_private.valid_options(options jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select case when jsonb_typeof(options) is distinct from 'array' then false else (
    select count(*) <= 10
      and coalesce(bool_and(jsonb_typeof(value) = 'string'
        and value #>> '{}' = btrim(value #>> '{}')
        and length(value #>> '{}') between 1 and 30), true)
      and count(distinct lower(value #>> '{}')) = count(*)
    from jsonb_array_elements(options)
  ) end;
$$;
-- La base evalúa el check al guardar un producto: sin este permiso el panel no puede guardar.
revoke all on function mont_private.valid_options(jsonb) from public, anon, authenticated;
grant execute on function mont_private.valid_options(jsonb) to authenticated;
alter table public.mont_products add constraint mont_products_options_format check (mont_private.valid_options(options));

create or replace function mont_private.catalog_product(product public.mont_products)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', product.id, 'name', product.name, 'price', product.price,
    'previous_price', product.previous_price, 'sale_unit', product.sale_unit, 'options', product.options,
    'category_id', product.category_id,
    'category_name', (select name from public.mont_categories where id = product.category_id),
    'brand_name', (select name from public.mont_brands where id = product.brand_id),
    'stock_status', product.stock_status, 'destacado', product.destacado,
    'en_promocion', product.en_promocion, 'custom_label', product.custom_label,
    'short_description', product.short_description, 'full_description', product.full_description,
    'images', case when product.photo is null then '[]'::jsonb
      else jsonb_build_array(jsonb_build_object('url', coalesce(product.photo_thumb, product.photo))) end
  );
$$;
revoke all on function mont_private.catalog_product(public.mont_products) from public, anon, authenticated;

-- Cada renglón es un producto con su sabor. El tope de 20 es por producto, sumando sabores.
create or replace function mont_private.mont_create_order(p_request uuid, p_items jsonb, p_payment text,
  p_customer text default '', p_notes text default '')
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  current_order public.mont_orders;
  product public.mont_products;
  item jsonb;
  lines jsonb := '[]'::jsonb;
  seen text[] := '{}';
  quantities jsonb := '{}'::jsonb;
  product_id integer;
  quantity integer;
  product_total integer;
  option text;
  line_key text;
  total_amount numeric(14, 2) := 0;
begin
  if p_request is null then raise exception 'Falta el identificador del pedido.'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text, 0));
  select * into current_order from public.mont_orders where request_id = p_request;
  if found then return to_jsonb(current_order) - 'request_id'; end if;

  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Revisá el carrito.'; end if;
  if jsonb_array_length(p_items) not between 1 and 50 then raise exception 'Revisá el carrito.'; end if;
  if p_payment is null or not exists (
    select 1 from public.mont_settings settings
    where lower(p_payment) = any(string_to_array(settings.payment_methods, ','))
  ) then
    raise exception 'Elegí una forma de pago habilitada.';
  end if;

  for item in select value from jsonb_array_elements(p_items) loop
    if coalesce(item->>'id', '') !~ '^[1-9][0-9]{0,8}$'
      or coalesce(item->>'quantity', '') !~ '^[1-9][0-9]?$'
    then
      raise exception 'Revisá las cantidades del carrito.';
    end if;
    product_id := (item->>'id')::integer;
    quantity := (item->>'quantity')::integer;
    option := item->>'option';

    select * into product from public.mont_products where id = product_id and activo and visible_en_web;
    if not found then raise exception 'Un producto ya no está disponible.'; end if;
    if product.stock_status = 'sin_stock' then raise exception '% está agotado.', product.name; end if;

    if jsonb_array_length(product.options) > 0 then
      if option is null or not (product.options ? option) then raise exception 'Elegí el sabor de %.', product.name; end if;
    elsif option is not null then
      raise exception '% ya no tiene sabores para elegir. Quitalo del carrito y agregalo de nuevo.', product.name;
    end if;

    line_key := product_id || '|' || coalesce(option, '');
    if line_key = any(seen) then raise exception 'Hay productos repetidos en el carrito.'; end if;
    seen := array_append(seen, line_key);

    product_total := coalesce((quantities->>(product_id::text))::integer, 0) + quantity;
    if product_total > 20 then raise exception 'Podés pedir hasta 20 de %.', product.name; end if;
    quantities := quantities || jsonb_build_object(product_id::text, product_total);

    total_amount := total_amount + product.price * quantity;
    lines := lines || jsonb_build_array(
      jsonb_build_object('id', product_id, 'name', product.name, 'price', product.price, 'quantity', quantity)
      || case when option is null then '{}'::jsonb else jsonb_build_object('option', option) end
      || case when product.sale_unit = 'unidad' then '{}'::jsonb else jsonb_build_object('unit', product.sale_unit) end
    );
  end loop;

  insert into public.mont_orders(request_id, customer, notes, payment, items, total)
  values (p_request, coalesce(nullif(left(btrim(p_customer), 60), ''), 'Cliente'),
    coalesce(left(btrim(p_notes), 300), ''), initcap(lower(p_payment)), lines, total_amount)
  returning * into current_order;
  return to_jsonb(current_order) - 'request_id';
end;
$$;
revoke all on function mont_private.mont_create_order(uuid, jsonb, text, text, text) from public, anon, authenticated;
