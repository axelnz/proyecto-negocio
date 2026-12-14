-- Horario de atención configurable y hora de retiro elegida por el cliente.
-- opening_hours: { "ranges": [{"from":"07:30","to":"13:30"}, ...], "closed_days": [0..6, domingo = 0] }

alter table public.mont_settings add column opening_hours jsonb not null
  default '{"ranges":[{"from":"07:30","to":"13:30"},{"from":"16:00","to":"21:30"}],"closed_days":[]}'
  check (
    jsonb_typeof(opening_hours) = 'object'
    and jsonb_typeof(opening_hours->'ranges') = 'array'
    and jsonb_array_length(opening_hours->'ranges') <= 4
    and jsonb_typeof(opening_hours->'closed_days') = 'array'
    and octet_length(opening_hours::text) <= 600
  );

alter table public.mont_orders add column pickup_at timestamptz;

-- Nueva firma con la hora de retiro. El WhatsApp del cliente queda opcional y la tienda ya no lo pide.
drop function public.mont_create_order(uuid, jsonb, text, text, text, text);

create function public.mont_create_order(p_request uuid, p_items jsonb, p_payment text,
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
