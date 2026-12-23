-- Varios sabores por producto (por ejemplo, hasta 3 en 1/4 de helado) y hasta 30 sabores cargados.
-- Los productos existentes siguen con un solo sabor a elegir.
alter table public.mont_products add column max_options integer not null default 1 check (max_options between 1 and 10);

-- Sin cambios salvo el tope, que pasa de 10 a 30. Conserva los permisos que ya tenía.
create or replace function mont_private.valid_options(options jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select case when jsonb_typeof(options) is distinct from 'array' then false else (
    select count(*) <= 30
      and coalesce(bool_and(jsonb_typeof(value) = 'string'
        and value #>> '{}' = btrim(value #>> '{}')
        and length(value #>> '{}') between 1 and 30), true)
      and count(distinct lower(value #>> '{}')) = count(*)
    from jsonb_array_elements(options)
  ) end;
$$;

create or replace function mont_private.catalog_product(product public.mont_products)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', product.id, 'name', product.name, 'price', product.price,
    'previous_price', product.previous_price, 'sale_unit', product.sale_unit, 'options', product.options,
    'max_options', product.max_options,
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
  chosen jsonb;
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
    -- "options" trae los sabores elegidos; "option" (uno solo) es lo que manda una página abierta de antes.
    chosen := case
      when jsonb_typeof(item->'options') = 'array' then item->'options'
      when item->>'option' is not null then jsonb_build_array(item->>'option')
      else '[]'::jsonb end;
    option := null;

    select * into product from public.mont_products where id = product_id and activo and visible_en_web;
    if not found then raise exception 'Un producto ya no está disponible.'; end if;
    if product.stock_status = 'sin_stock' then raise exception '% está agotado.', product.name; end if;

    if jsonb_array_length(product.options) > 0 then
      if jsonb_array_length(chosen) = 0 or not (chosen <@ product.options) then
        raise exception 'Elegí el sabor de %.', product.name;
      end if;
      if jsonb_array_length(chosen) > product.max_options then
        raise exception '% lleva hasta % %.', product.name, product.max_options,
          case when product.max_options = 1 then 'sabor' else 'sabores' end;
      end if;
      -- Se guardan en el orden de la tienda y sin repetir: elegirlos en otro orden es el mismo pedido.
      select string_agg(flavor.value, ', ' order by flavor.position) into option
      from jsonb_array_elements_text(product.options) with ordinality as flavor(value, position)
      where chosen ? flavor.value;
    elsif jsonb_array_length(chosen) > 0 then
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
