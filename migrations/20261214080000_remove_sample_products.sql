-- Borra los 5 productos ficticios con los que se armó la tienda (frontend/amplify-seed.sql).
-- Exige número y nombre para no tocar un producto real. Los pedidos guardan su propia copia de nombre y precio.
delete from public.mont_products as product
using (values
  (1, 'Arroz largo fino 1 kg'),
  (2, 'Fideos tirabuzón 500 g'),
  (3, 'Yerba mate 500 g'),
  (4, 'Jugo de naranja 1 L'),
  (5, 'Galletitas de chocolate 150 g')
) as sample(id, name)
where product.id = sample.id and product.name = sample.name;
