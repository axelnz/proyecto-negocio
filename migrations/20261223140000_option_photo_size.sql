-- Más definición en la foto de cada sabor: el tope pasa de 80 a 160 KB. Se piden de a una, al tocar el sabor.
-- Conserva los permisos que ya tenía.
create or replace function mont_private.valid_option_photos(photos jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select case when jsonb_typeof(photos) is distinct from 'object' then false else (
    select count(*) <= 30 and coalesce(bool_and(
      length(key) between 1 and 30
      and jsonb_typeof(value) = 'string'
      and length(value #>> '{}') <= 163840
      and value #>> '{}' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'), true)
    from jsonb_each(photos)
  ) end;
$$;
