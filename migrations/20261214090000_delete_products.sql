-- Eliminar productos desde el panel. La política staff_access ya limita las filas a las cuentas con rol;
-- faltaba el permiso sobre la tabla. Los pedidos guardan su propia copia de nombre y precio.
grant delete on public.mont_products to authenticated;
