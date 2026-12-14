-- Miniatura de la foto principal: el catálogo manda esta versión liviana y el detalle sigue con la foto completa.
-- Las fotos existentes no se modifican: mientras un producto no tenga miniatura, el catálogo usa la foto completa.
alter table public.mont_products add column photo_thumb text check (photo_thumb is null or (
  octet_length(photo_thumb) <= 61440 and photo_thumb ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'
));

-- Si cambia la foto y no llega una miniatura nueva (por ejemplo, desde un panel abierto con la versión anterior),
-- se borra la vieja para no mostrar la imagen de otro producto.
create function mont_private.clear_stale_thumb()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.photo is null or (tg_op = 'UPDATE' and new.photo is distinct from old.photo
    and new.photo_thumb is not distinct from old.photo_thumb) then
    new.photo_thumb := null;
  end if;
  return new;
end;
$$;
revoke all on function mont_private.clear_stale_thumb() from public, anon, authenticated;

create trigger clear_stale_thumb before insert or update on public.mont_products
  for each row execute function mont_private.clear_stale_thumb();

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
      else jsonb_build_array(jsonb_build_object('url', coalesce(product.photo_thumb, product.photo))) end
  );
$$;
