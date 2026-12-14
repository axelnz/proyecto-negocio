insert into public.mont_categories(name)
select category from (values ('Almacén'), ('Galletitas'), ('Bebidas')) as seed(category)
where not exists (select 1 from public.mont_categories where name = seed.category);

insert into public.mont_products(name, category_id, price, stock_actual, stock_minimo, stock_status, destacado, en_promocion)
select seed.name, category.id, seed.price, seed.stock, 2,
  case when seed.stock <= 2 then 'bajo' else 'normal' end, seed.featured, seed.promotion
from (values
  ('Yerba mate 500 g', 'Almacén', 4600, 8, true, false),
  ('Arroz largo fino 1 kg', 'Almacén', 2800, 10, false, false),
  ('Fideos tirabuzón 500 g', 'Almacén', 1750, 12, false, false),
  ('Galletitas de chocolate 150 g', 'Galletitas', 2100, 1, false, true),
  ('Jugo de naranja 1 L', 'Bebidas', 3200, 6, false, false)
) as seed(name, category, price, stock, featured, promotion)
join public.mont_categories category on category.name = seed.category
where not exists (select 1 from public.mont_products where name = seed.name);
