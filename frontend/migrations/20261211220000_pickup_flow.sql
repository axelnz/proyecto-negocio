alter table public.mont_settings add column pickup_details text not null default ''
  check (length(pickup_details) <= 180);

alter table public.mont_orders add column customer_whatsapp text not null default ''
  check (customer_whatsapp = '' or customer_whatsapp ~ '^[1-9][0-9]{7,14}$');
alter table public.mont_orders drop constraint mont_orders_status_check;
alter table public.mont_orders add constraint mont_orders_status_check
  check (status in ('pending', 'confirmed', 'ready', 'delivered', 'cancelled'));

alter function public.mont_create_order(uuid, jsonb, text, text, text) set schema mont_private;
revoke all on function mont_private.mont_create_order(uuid, jsonb, text, text, text) from public, anon, authenticated;

create function public.mont_create_order(p_request uuid, p_items jsonb, p_payment text,
  p_customer text default '', p_notes text default '', p_whatsapp text default '')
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

  if contact <> '' and contact !~ '^[1-9][0-9]{7,14}$' then
    raise exception 'Revisá el número de WhatsApp.';
  end if;

  result := mont_private.mont_create_order(p_request, p_items, p_payment, p_customer, p_notes);
  if contact <> '' then
    update public.mont_orders set customer_whatsapp = contact where request_id = p_request;
  end if;
  return result - 'customer_whatsapp';
end;
$$;

revoke all on function public.mont_create_order(uuid, jsonb, text, text, text, text) from public, anon, authenticated;
grant execute on function public.mont_create_order(uuid, jsonb, text, text, text, text) to anon, authenticated;

create or replace function public.mont_order_action(p_id integer, p_action text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  current_order public.mont_orders;
  line record;
begin
  if public.mont_staff_role() is null then
    raise exception 'Ingresá con una cuenta del panel.' using errcode = '42501';
  end if;
  select * into current_order from public.mont_orders where id = p_id for update;
  if not found then raise exception 'No encontramos el pedido.'; end if;

  if p_action = 'confirm' and current_order.status = 'pending' then
    for line in select * from jsonb_to_recordset(current_order.items) as item(id integer, quantity integer, name text) order by id loop
      update public.mont_products set stock_actual = stock_actual - line.quantity
      where id = line.id and activo and stock_actual >= line.quantity;
      if not found then raise exception 'No hay stock suficiente de % para confirmar.', line.name; end if;
    end loop;
    current_order.status := 'confirmed';
  elsif p_action = 'ready' and current_order.status = 'confirmed' then
    current_order.status := 'ready';
  elsif p_action = 'cancel' and current_order.status in ('pending', 'confirmed', 'ready') then
    if current_order.status in ('confirmed', 'ready') then
      for line in select * from jsonb_to_recordset(current_order.items) as item(id integer, quantity integer) order by id loop
        update public.mont_products set stock_actual = stock_actual + line.quantity where id = line.id;
        if not found then raise exception 'No se pudo devolver el stock del pedido.'; end if;
      end loop;
    end if;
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
