-- El stock pasa de un número a tres estados que se cambian a mano desde el panel,
-- porque las ventas del local no se registran en la app.
-- stock_actual y stock_minimo quedan en la tabla sin uso, por si hay que volver atrás.

alter table public.mont_products add column stock_status text not null default 'normal'
  check (stock_status in ('sin_stock', 'bajo', 'normal'));

update public.mont_products set stock_status = case
  when stock_actual <= 0 then 'sin_stock'
  when stock_actual <= stock_minimo then 'bajo'
  else 'normal'
end;

alter table public.mont_settings drop column show_exact_stock;

-- Catálogo público: devuelve el estado y deja de exponer el número.
create or replace function mont_private.catalog_product(product public.mont_products)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', product.id, 'name', product.name, 'price', product.price,
    'category_id', product.category_id,
    'category_name', (select name from public.mont_categories where id = product.category_id),
    'brand_name', (select name from public.mont_brands where id = product.brand_id),
    'stock_status', product.stock_status, 'destacado', product.destacado,
    'en_promocion', product.en_promocion, 'custom_label', product.custom_label,
    'short_description', product.short_description, 'full_description', product.full_description,
    'images', case when product.photo is null then '[]'::jsonb
      else jsonb_build_array(jsonb_build_object('url', product.photo)) end
  );
$$;

create or replace function public.mont_catalog()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(mont_private.catalog_product(product) order by product.name), '[]'::jsonb)
  from public.mont_products product
  cross join public.mont_settings settings
  where product.activo and product.visible_en_web
    and (settings.show_out_of_stock or product.stock_status <> 'sin_stock');
$$;

-- El detalle también respeta "mostrar agotados".
create or replace function public.mont_catalog_item(p_id integer)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select mont_private.catalog_product(product)
  from public.mont_products product
  cross join public.mont_settings settings
  where product.id = p_id and product.activo and product.visible_en_web
    and (settings.show_out_of_stock or product.stock_status <> 'sin_stock');
$$;

create or replace function public.mont_stats()
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'totalCategories', (select count(*) from public.mont_categories where active),
    'lowStockProducts', count(*) filter (where activo and stock_status <> 'normal'),
    'featuredProducts', count(*) filter (where destacado),
    'promotionProducts', count(*) filter (where en_promocion)
  )
  from public.mont_products;
$$;

-- Pedidos: solo se rechazan productos sin stock, con un tope de 20 unidades por producto.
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
  seen integer[] := '{}';
  product_id integer;
  quantity integer;
  total_amount numeric(14, 2) := 0;
begin
  if p_request is null then raise exception 'Falta el identificador del pedido.'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text, 0));
  select * into current_order from public.mont_orders where request_id = p_request;
  if found then return to_jsonb(current_order) - 'request_id'; end if;

  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Revisá el carrito.'; end if;
  if jsonb_array_length(p_items) not between 1 and 25 then raise exception 'Revisá el carrito.'; end if;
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
    if quantity > 20 then raise exception 'Podés pedir hasta 20 unidades de cada producto.'; end if;
    if product_id = any(seen) then raise exception 'Hay productos repetidos en el carrito.'; end if;
    seen := array_append(seen, product_id);

    select * into product from public.mont_products where id = product_id and activo and visible_en_web;
    if not found then raise exception 'Un producto ya no está disponible.'; end if;
    if product.stock_status = 'sin_stock' then raise exception '% está agotado.', product.name; end if;
    total_amount := total_amount + product.price * quantity;
    lines := lines || jsonb_build_array(jsonb_build_object(
      'id', product_id, 'name', product.name, 'price', product.price, 'quantity', quantity
    ));
  end loop;

  insert into public.mont_orders(request_id, customer, notes, payment, items, total)
  values (p_request, coalesce(nullif(left(btrim(p_customer), 60), ''), 'Cliente'),
    coalesce(left(btrim(p_notes), 300), ''), initcap(lower(p_payment)), lines, total_amount)
  returning * into current_order;
  return to_jsonb(current_order) - 'request_id';
end;
$$;

-- Confirmar o cancelar un pedido ya no toca el stock.
create or replace function public.mont_order_action(p_id integer, p_action text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  current_order public.mont_orders;
begin
  if public.mont_staff_role() is null then
    raise exception 'Ingresá con una cuenta del panel.' using errcode = '42501';
  end if;
  select * into current_order from public.mont_orders where id = p_id for update;
  if not found then raise exception 'No encontramos el pedido.'; end if;

  if p_action = 'confirm' and current_order.status = 'pending' then
    current_order.status := 'confirmed';
  elsif p_action = 'ready' and current_order.status = 'confirmed' then
    current_order.status := 'ready';
  elsif p_action = 'cancel' and current_order.status in ('pending', 'confirmed', 'ready') then
    current_order.status := 'cancelled';
  elsif p_action = 'deliver' and current_order.status = 'ready' then
    current_order.status := 'delivered';
  elsif p_action = 'pay' and current_order.status in ('confirmed', 'ready', 'delivered') and not current_order.paid then
    current_order.paid := true;
  else
    raise exception 'El pedido ya cambió de estado. Actualizá la lista.';
  end if;

  update public.mont_orders set status = current_order.status, paid = current_order.paid
    where id = p_id returning * into current_order;
  return to_jsonb(current_order) - 'request_id';
end;
$$;
