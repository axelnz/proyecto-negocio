import { AxiosError } from 'axios';
import { isAvailable, MAX_PER_PRODUCT, STOCK_STATUSES } from './stock';
import { DEFAULT_HOURS } from './pickup';
import { MAX_CHOICES, MAX_OPTIONS, maxOptionsOf, optionLabel, SALE_UNITS, sortOptions } from './productExtras';

const databaseKey = 'almacen-mont.demo.db.v2';
const shopSettings = {
  business_name: 'Almacen Montt',
  whatsapp_number: '',
  opening_hours: DEFAULT_HOURS,
  order_tracking: true,
  pickup_details: '',
  show_out_of_stock: true
};

function seed() {
  const categories = [
    { id: 1, name: 'Almacén', active: true },
    { id: 2, name: 'Galletitas', active: true },
    { id: 3, name: 'Bebidas', active: true }
  ];
  const products = [
    { id: 1, name: 'Yerba mate 500 g', category_id: 1, price: 4600, stock_status: 'normal', destacado: true },
    { id: 2, name: 'Arroz largo fino 1 kg', category_id: 1, price: 2800, stock_status: 'normal' },
    { id: 3, name: 'Fideos tirabuzón 500 g', category_id: 1, price: 1750, stock_status: 'normal' },
    { id: 4, name: 'Galletitas de chocolate 150 g', category_id: 2, price: 2100, stock_status: 'bajo', en_promocion: true },
    { id: 5, name: 'Jugo de naranja 1 L', category_id: 3, price: 3200, stock_status: 'sin_stock' }
  ].map(product => ({ activo: true, visible_en_web: true, ...product }));
  return upgrade({ products, categories, brands: [], suppliers: [], orders: [], nextOrderId: 1001, settings: { ...shopSettings } });
}

// Ejemplos de precio anterior, sabores y venta por litro.
// Se agregan una sola vez, también a los demos que ya tenían datos guardados.
const ICE_CREAM_FLAVORS = ['Chocolate Marroc', 'Chocolate con Almendras', 'Chocolate Blanco Nevado', 'Dulce de leche granizado', 'Banana Split',
  'Granizado', 'Limón', 'Vainilla', 'Ananá', 'Frutilla a la Crema', 'Frutos del Bosque', 'Pistacho', 'Crema Oreo'];
function upgrade(database) {
  const version = database.previewVersion ?? 0;
  if (version < 1) addExtrasExamples(database);
  if (version < 2) addIceCreamExamples(database);
  if (version < 3) addOptionPhotosExample(database);
  // Igual que en la tienda real.
  if (version < 4) database.settings.order_tracking = true;
  database.previewVersion = 4;
  return database;
}

// Una foto por sabor: al tocar "Ananá" se ve ese sobre.
function addOptionPhotosExample(database) {
  const options = ['Ananá', 'Mix Frutal', 'Naranja', 'Limón', 'Manzana', 'Naranja Banana', 'Pera', 'Naranja Durazno', 'Naranja Mango'];
  const file = name => `${import.meta.env.BASE_URL}demo-fotos/${name}.jpg`;
  database.products.push({
    id: Math.max(0, ...database.products.map(product => product.id)) + 1, name: 'Jugo Rinde 2', price: 700,
    category_id: database.categories.find(entry => entry.name === 'Bebidas')?.id ?? null,
    options, photo: file('rinde2'), option_photos: Object.fromEntries(options.map((option, index) => [option, file(`rinde2-0${index + 1}`)])),
    stock_status: 'normal', activo: true, visible_en_web: true
  });
}

// Varios sabores por producto, con un máximo distinto según el tamaño.
function addIceCreamExamples(database) {
  let id = Math.max(0, ...database.products.map(product => product.id));
  let category = database.categories.find(entry => entry.name === 'Helados');
  if (!category) {
    category = { id: Math.max(0, ...database.categories.map(entry => entry.id)) + 1, name: 'Helados', active: true };
    database.categories.push(category);
  }
  for (const [name, price, max_options] of [['1/4 Helado', 3000, 3], ['1/2 Kg Helado', 5000, 4], ['1 Kg Helado', 10000, 4]]) {
    database.products.push({ id: ++id, name, price, max_options, category_id: category.id, options: [...ICE_CREAM_FLAVORS],
      stock_status: 'normal', activo: true, visible_en_web: true });
  }
}

function addExtrasExamples(database) {
  const nextId = () => Math.max(0, ...database.products.map(product => product.id)) + 1;
  const category = name => database.categories.find(entry => entry.name === name)?.id ?? null;
  const chocolate = database.products.find(product => product.id === 4 && product.en_promocion && product.previous_price == null);
  if (chocolate && chocolate.price === 2100) chocolate.previous_price = 2600;
  database.products.push(
    { id: nextId(), name: 'Galletitas rellenas 118 g', category_id: category('Galletitas'), price: 1500, previous_price: 1900, en_promocion: true,
      options: ['Chocolate', 'Vainilla', 'Frutilla'], stock_status: 'normal', activo: true, visible_en_web: true },
    { id: nextId() + 1, name: 'Agua por litro', category_id: category('Bebidas'), price: 500, sale_unit: 'litro',
      short_description: 'Precio por litro. Elegí cuántos litros querés.', stock_status: 'normal', activo: true, visible_en_web: true }
  );
}

class DemoError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function readDatabase() {
  try {
    const saved = JSON.parse(localStorage.getItem(databaseKey));
    return saved ? upgrade(saved) : seed();
  } catch {
    return seed();
  }
}

function transaction(action) {
  const update = () => {
    const database = readDatabase();
    const result = action(database);
    try {
      localStorage.setItem(databaseKey, JSON.stringify(database));
    } catch {
      throw new DemoError('No hay espacio para guardar en este navegador. Probá con una foto más chica.');
    }
    return result;
  };
  return navigator.locks ? navigator.locks.request(databaseKey, update) : update();
}

function productData(database, product) {
  return {
    ...product,
    category_name: database.categories.find(entry => entry.id === product.category_id)?.name,
    brand_name: database.brands.find(entry => entry.id === product.brand_id)?.name,
    supplier_name: database.suppliers.find(entry => entry.id === product.supplier_id)?.name,
    images: [product.photo, ...(product.extra_photos ?? [])].filter(Boolean).map(url => ({ url }))
  };
}

// Como en la base: el catálogo viaja sin fotos y con una versión que cambia si cambia la foto.
function catalogData(database, product) {
  const { photo, photo_thumb, extra_photos, option_photos, images, short_description, full_description, ...data } = productData(database, product);
  const shown = photo ? photo_thumb || photo : '';
  return { ...data, photo_version: shown ? `${shown.length}-${shown.slice(-24)}` : null };
}

// Como en la base: los abiertos, los entregados sin cobrar y los últimos 30 terminados, o la tanda anterior a `before`.
function panelOrders(database, before) {
  const done = database.orders.filter(order => ['delivered', 'cancelled'].includes(order.status)).sort((left, right) => right.id - left.id);
  const older = before ? done.filter(order => order.id < before) : done;
  const page = older.slice(0, 30);
  const open = before ? [] : database.orders.filter(order => !done.includes(order) || (order.status === 'delivered' && !order.paid));
  return {
    orders: [...new Set([...open, ...page])].sort((left, right) => right.id - left.id),
    finished_total: done.length,
    next_before: older.length > page.length ? page.at(-1).id : null
  };
}

function findEntry(collection, id) {
  const entry = collection.find(item => item.id === Number(id));
  if (!entry) throw new DemoError('No se encontró el registro.', 404);
  return entry;
}

function publicProduct(product) {
  return product.activo && product.visible_en_web;
}

function upsertProduct(database, id, values) {
  const previous = id ? findEntry(database.products, id) : { id: Math.max(0, ...database.products.map(product => product.id)) + 1 };
  const product = {
    ...previous,
    ...values,
    id: previous.id,
    name: String(values.name ?? previous.name ?? '').trim(),
    price: Number(values.price ?? previous.price),
    stock_status: values.stock_status ?? previous.stock_status ?? 'normal'
  };
  if (!product.name || !Number.isFinite(product.price) || product.price < 0 ||
    !STOCK_STATUSES.some(status => status.value === product.stock_status)) {
    throw new DemoError('Revisá el nombre, el precio y el stock.');
  }

  const previousPrice = product.previous_price;
  if (previousPrice == null || previousPrice === '') product.previous_price = null;
  else if (!Number.isFinite(Number(previousPrice)) || Number(previousPrice) < 0) throw new DemoError('Revisá el precio anterior.');
  else product.previous_price = Number(previousPrice);
  if (!SALE_UNITS.some(unit => unit.value === (product.sale_unit ?? 'unidad'))) throw new DemoError('Elegí si se vende por unidad o por litro.');
  const options = (Array.isArray(product.options) ? product.options : []).map(option => String(option).trim()).filter(Boolean);
  if (options.length > MAX_OPTIONS || options.some(option => option.length > 30) ||
    new Set(options.map(option => option.toLowerCase())).size !== options.length) {
    throw new DemoError(`Revisá los sabores: hasta ${MAX_OPTIONS}, sin repetir y de hasta 30 letras.`);
  }
  product.options = options;
  product.max_options = Number(product.max_options ?? 1);
  if (!Number.isInteger(product.max_options) || product.max_options < 1 || product.max_options > MAX_CHOICES) throw new DemoError('Revisá cuántos sabores se pueden elegir.');

  if (!product.photo || (product.photo !== previous.photo && product.photo_thumb === previous.photo_thumb)) product.photo_thumb = '';

  if (id) database.products[database.products.indexOf(previous)] = product;
  else database.products.push(product);
  return productData(database, product);
}

function createOrder(database, values) {
  if (!Array.isArray(values.items) || !values.items.length || !['Efectivo', 'Transferencia'].includes(values.payment)) {
    throw new DemoError('Completá el carrito y elegí una forma de pago.');
  }

  const whatsapp = String(values.whatsapp ?? '');
  if (whatsapp && !/^[1-9]\d{7,14}$/.test(whatsapp)) throw new DemoError('Revisá el número de WhatsApp.');
  const customer = String(values.customer ?? '').trim().slice(0, 60);
  if (customer.length < 2) throw new DemoError('Escribí tu nombre para el retiro.');

  // Un renglón por producto y sabor; el tope es por producto, sumando sabores.
  const lines = new Map();
  const perProduct = new Map();
  for (const item of values.items) {
    const id = Number(item.id);
    const chosen = Array.isArray(item.options) ? item.options.map(String) : item.option == null ? [] : [String(item.option)];
    if (!Number.isInteger(id) || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_PER_PRODUCT) {
      throw new DemoError('Revisá las cantidades del carrito.');
    }
    const key = `${id}|${optionLabel([...chosen].sort())}`;
    lines.set(key, { id, chosen, quantity: (lines.get(key)?.quantity ?? 0) + item.quantity });
    perProduct.set(id, (perProduct.get(id) ?? 0) + item.quantity);
  }

  const items = Array.from(lines.values(), ({ id, chosen, quantity }) => {
    const product = findEntry(database.products, id);
    if (!publicProduct(product) || !isAvailable(product)) throw new DemoError(`${product.name} está agotado.`, 409);
    if (perProduct.get(id) > MAX_PER_PRODUCT) throw new DemoError(`Podés pedir hasta ${MAX_PER_PRODUCT} de ${product.name}.`);
    const options = product.options ?? [];
    if (options.length ? !chosen.length || chosen.some(option => !options.includes(option)) : chosen.length) {
      throw new DemoError(options.length ? `Elegí el sabor de ${product.name}.` : `${product.name} no tiene sabores para elegir.`);
    }
    const line = { id, quantity, name: product.name, price: product.price };
    if (chosen.length > maxOptionsOf(product)) throw new DemoError(`${product.name} lleva hasta ${maxOptionsOf(product)} ${maxOptionsOf(product) === 1 ? 'sabor' : 'sabores'}.`);
    if (chosen.length) line.option = optionLabel(sortOptions(product, chosen));
    if (product.sale_unit === 'litro') line.unit = 'litro';
    return line;
  });

  const order = {
    id: database.nextOrderId++,
    request_id: values.request_id,
    date: new Date().toISOString(),
    customer,
    customer_whatsapp: whatsapp,
    pickup_at: values.pickup_at ?? null,
    notes: String(values.notes ?? '').trim().slice(0, 300),
    payment: values.payment,
    paid: false,
    status: 'pending',
    items,
    total: items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100
  };
  database.orders.unshift(order);
  const { customer_whatsapp, request_id, ...receipt } = order;
  return receipt;
}

function updateOrder(database, id, action) {
  const order = findEntry(database.orders, id);

  if (action === 'confirm' && order.status === 'pending') {
    order.status = 'confirmed';
  } else if (action === 'ready' && order.status === 'confirmed') {
    order.status = 'ready';
  } else if (action === 'cancel' && ['pending', 'confirmed', 'ready'].includes(order.status)) {
    order.status = 'cancelled';
  } else if (action === 'deliver' && order.status === 'ready') {
    order.status = 'delivered';
  } else if (action === 'pay' && ['confirmed', 'ready', 'delivered'].includes(order.status) && !order.paid) {
    order.paid = true;
  } else {
    throw new DemoError('El pedido ya cambió de estado. Actualizá la lista.', 409);
  }

  return order;
}

function list(database, path) {
  if (path === '/public/products') return database.products.filter(publicProduct).filter(product => database.settings.show_out_of_stock !== false || product.stock_status !== 'sin_stock').map(product => catalogData(database, product));
  if (path === '/products') return database.products.map(product => productData(database, product));
  if (path === '/products/missing-thumbs') return database.products.filter(product => product.photo && !product.photo_thumb).map(product => product.id);
  if (path === '/public/categories') return database.categories.filter(category => category.active);
  if (path === '/public/settings' || path === '/settings') return database.settings;
  const [ordersPath, before] = path.match(/^\/orders(?:\?before=(\d+))?$/) ?? [];
  if (ordersPath) return panelOrders(database, Number(before) || null);
  const photoIds = path.match(/^\/public\/products\/photos\/([\d,]+)$/)?.[1];
  if (photoIds) {
    const ids = photoIds.split(',').map(Number).slice(0, 24);
    return Object.fromEntries(database.products.filter(product => ids.includes(product.id) && publicProduct(product) && product.photo)
      .map(product => [product.id, product.photo_thumb || product.photo]));
  }
  const tracking = path.match(/^\/public\/orders\/([0-9a-f-]{36})$/)?.[1];
  if (tracking) {
    const order = database.orders.find(entry => entry.request_id === tracking);
    if (!order) throw new DemoError('No encontramos este pedido.', 404);
    const { id, date, status, pickup_at, items, total, payment, paid } = order;
    return { id, date, status, pickup_at, items, total, payment, paid };
  }
  if (path === '/dashboard/stats') {
    return {
      totalCategories: database.categories.filter(category => category.active).length,
      lowStockProducts: database.products.filter(product => product.activo && product.stock_status !== 'normal').length,
      featuredProducts: database.products.filter(product => product.destacado).length,
      promotionProducts: database.products.filter(product => product.en_promocion).length
    };
  }

  const [, isPublic, productId] = path.match(/^\/(public\/)?products\/(\d+)$/) ?? [];
  if (productId) {
    const product = findEntry(database.products, productId);
    if (isPublic && !publicProduct(product)) throw new DemoError('Producto no disponible.', 404);
    if (!isPublic) return productData(database, product);
    const { option_photos, ...data } = productData(database, product);
    return { ...data, photo_options: (product.options ?? []).filter(option => option_photos?.[option]) };
  }

  const [, photoId, option] = path.match(/^\/public\/products\/(\d+)\/option-photo\/(.+)$/) ?? [];
  if (photoId) {
    const photo = findEntry(database.products, photoId).option_photos?.[decodeURIComponent(option)];
    if (!photo) throw new DemoError('Ese sabor no tiene foto.', 404);
    return photo;
  }

  const collection = path.slice(1);
  if (['categories', 'brands', 'suppliers'].includes(collection)) return database[collection];

  throw new DemoError('Esta función no está en la demo.', 404);
}

function write(database, method, path, body) {
  if (method === 'put' && path === '/settings') {
    const { business_name, whatsapp_number, pickup_details, payment_methods, opening_hours, order_tracking, show_out_of_stock } = body;
    database.settings = { ...database.settings, business_name, whatsapp_number, pickup_details, payment_methods, opening_hours: opening_hours ?? database.settings.opening_hours, order_tracking: Boolean(order_tracking), show_out_of_stock: show_out_of_stock ?? database.settings.show_out_of_stock };
    return database.settings;
  }
  if (method === 'post' && path === '/public/orders') return createOrder(database, body);
  if (method === 'post' && path === '/products') return upsertProduct(database, null, body);
  const productId = path.match(/^\/products\/(\d+)$/)?.[1];
  if (method === 'put' && productId) return upsertProduct(database, productId, body);
  if (method === 'delete' && productId) {
    const product = findEntry(database.products, productId);
    database.products = database.products.filter(entry => entry !== product);
    return { id: product.id };
  }
  const thumbId = path.match(/^\/products\/(\d+)\/thumb$/)?.[1];
  if (method === 'patch' && thumbId) {
    const product = findEntry(database.products, thumbId);
    if (product.photo && !product.photo_thumb) product.photo_thumb = body.photo_thumb;
    return [{ id: product.id }];
  }
  const orderId = path.match(/^\/orders\/(\d+)$/)?.[1];
  if (method === 'patch' && orderId) return updateOrder(database, orderId, body.action);
  const moveId = Number(path.match(/^\/categories\/(\d+)\/move$/)?.[1]);
  if (method === 'patch' && moveId) {
    const list = database.categories;
    const from = list.findIndex(category => category.id === moveId);
    const to = from + (body.delta > 0 ? 1 : -1);
    if (from >= 0 && to >= 0 && to < list.length) [list[from], list[to]] = [list[to], list[from]];
    return list;
  }

  const collection = path.slice(1);
  if (method === 'post' && ['categories', 'brands', 'suppliers'].includes(collection)) {
    const name = String(body.name ?? '').trim();
    if (!name) throw new DemoError('Ingresá un nombre.');
    const entries = database[collection];
    const entry = { ...body, name, id: Math.max(0, ...entries.map(item => item.id)) + 1, active: true };
    entries.push(entry);
    return entry;
  }

  throw new DemoError('Esta función no está en la demo.', 404);
}

export async function demoApi(config) {
  try {
    const method = config.method;
    const path = config.url;
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data ?? {};
    const data = method === 'get'
      ? list(readDatabase(), path)
      : await transaction(database => write(database, method, path, body));
    return { data: { success: true, data }, status: 200, headers: {}, config };
  } catch (error) {
    const status = error.status ?? 500;
    const message = error.status ? error.message : 'Ocurrió un error en la demo.';
    throw new AxiosError(message, undefined, config, undefined, { status, data: { error: message }, headers: {}, config });
  }
}
