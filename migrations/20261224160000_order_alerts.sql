-- Avisos de pedidos nuevos en el celular. El panel guarda acá cada dispositivo y la función de AWS
-- (functions/avisos) pide a quién avisar. Las tablas son privadas: solo se llega por estas funciones.

-- Si a alguien le sacan el acceso al panel, sus dispositivos dejan de recibir avisos.
create table mont_private.push_subscriptions (
  -- Solo los servicios de avisos de los navegadores: la función no manda nada a otras direcciones.
  endpoint text primary key check (length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  user_id text not null references mont_private.staff(user_id) on delete cascade,
  updated_at timestamptz not null default now()
);

-- Cada pedido avisa una sola vez, aunque el cliente reintente.
create table mont_private.notified_orders (
  order_id integer primary key references public.mont_orders(id) on delete cascade
);
revoke all on mont_private.push_subscriptions, mont_private.notified_orders from public, anon, authenticated;

create function public.mont_save_alert(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.mont_staff_role() is null then
    raise exception 'Ingresá con una cuenta del panel.' using errcode = '42501';
  end if;
  insert into mont_private.push_subscriptions(endpoint, p256dh, auth, user_id)
  values (p_endpoint, p_p256dh, p_auth, auth.uid())
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth,
    user_id = excluded.user_id, updated_at = now();
  -- Hasta 5 dispositivos por persona: quedan los más recientes.
  delete from mont_private.push_subscriptions where endpoint in (
    select endpoint from mont_private.push_subscriptions where user_id = auth.uid()
    order by (endpoint = p_endpoint) desc, updated_at desc offset 5
  );
end;
$$;

create function public.mont_remove_alert(p_endpoint text)
returns void
language sql security definer
set search_path = ''
as $$
  delete from mont_private.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Devuelve el pedido y a quién avisar, o null si no existe, no es reciente o ya se avisó.
create function public.mont_claim_alert(p_request uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  current_order public.mont_orders;
begin
  select * into current_order from public.mont_orders
    where request_id = p_request and date > now() - interval '15 minutes';
  if not found then return null; end if;
  insert into mont_private.notified_orders values (current_order.id) on conflict do nothing;
  if not found then return null; end if;
  return jsonb_build_object('id', current_order.id, 'total', current_order.total, 'pickup_at', current_order.pickup_at,
    'subscriptions', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint,
      'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))), '[]'::jsonb) from mont_private.push_subscriptions s));
end;
$$;

-- Dispositivos que ya no existen (se desinstaló o se quitó el permiso).
create function public.mont_drop_alerts(p_endpoints text[])
returns void
language sql security definer
set search_path = ''
as $$
  delete from mont_private.push_subscriptions where endpoint = any(p_endpoints);
$$;

revoke all on function public.mont_save_alert(text, text, text), public.mont_remove_alert(text),
  public.mont_claim_alert(uuid), public.mont_drop_alerts(text[]) from public, anon, authenticated;
grant execute on function public.mont_save_alert(text, text, text), public.mont_remove_alert(text) to authenticated;
-- service_role es la función de AWS, que entra con su propio permiso. Nadie más puede pedir la lista.
grant execute on function public.mont_claim_alert(uuid), public.mont_drop_alerts(text[]) to service_role;
