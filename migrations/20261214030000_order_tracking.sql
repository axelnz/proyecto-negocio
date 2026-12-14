-- Seguimiento del pedido sin cuenta: el cliente consulta su pedido con el request_id,
-- un UUID aleatorio que generó su navegador al hacerlo y que solo él tiene (va en el link).
create function public.mont_order_tracking(p_request uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id, 'date', o.date, 'status', o.status, 'pickup_at', o.pickup_at,
    'items', o.items, 'total', o.total, 'payment', o.payment, 'paid', o.paid
  )
  from public.mont_orders o
  where o.request_id = p_request;
$$;

revoke all on function public.mont_order_tracking(uuid) from public, anon, authenticated;
grant execute on function public.mont_order_tracking(uuid) to anon, authenticated;
