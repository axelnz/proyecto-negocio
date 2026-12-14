-- Interruptor para la página de seguimiento del pedido (apagada hasta que la tienda la quiera usar).
alter table public.mont_settings add column order_tracking boolean not null default false;
