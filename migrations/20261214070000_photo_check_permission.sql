-- La restricción de extra_photos usa valid_photos, y la base la evalúa en cada alta o cambio de un producto.
-- En Amplify las funciones nuevas no se pueden ejecutar sin un permiso explícito, así que sin este grant
-- el panel no puede guardar productos ("permission denied for function valid_photos").
revoke all on function mont_private.valid_photos(jsonb) from public, anon;
grant execute on function mont_private.valid_photos(jsonb) to authenticated;
