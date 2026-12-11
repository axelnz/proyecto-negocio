import { AxiosError } from 'axios';

const databaseKey = 'almacen-mont.demo.db.v1';
const shopSettings = {
  business_name: 'Almacen Montt',
  whatsapp_number: '',
  pickup_details: '',
  show_exact_stock: true,
  show_out_of_stock: true
};

function seed() {
  const categories = [
    { id: 1, name: 'Almacén', active: true },
    { id: 2, name: 'Galletitas', active: true },
    { id: 3, name: 'Bebidas', active: true }
  ];
  const products = [
    { id: 1, name: 'Yerba mate 500 g', category_id: 1, price: 4600, stock_actual: 8, destacado: true },
    { id: 2, name: 'Arroz largo fino 1 kg', category_id: 1, price: 2800, stock_actual: 10 },
    { id: 3, name: 'Fideos tirabuzón 500 g', category_id: 1, price: 1750, stock_actual: 12 },
    { id: 4, name: 'Galletitas de chocolate 150 g', category_id: 2, price: 2100, stock_actual: 1, en_promocion: true },
    { id: 5, name: 'Jugo de naranja 1 L', category_id: 3, price: 3200, stock_actual: 6 }
  ].map(product => ({ activo: true, visible_en_web: true, stock_minimo: 2, ...product }));
  return { products, categories, brands: [], suppliers: [], orders: [], nextOrderId: 1001, settings: { ...shopSettings } };
}

class DemoError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function readDatabase() {
  try {
    return JSON.parse(localStorage.getItem(databaseKey)) ?? seed();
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
    images: product.photo ? [{ url: product.photo }] : []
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
    stock_actual: Number(values.stock_actual ?? previous.stock_actual),
    stock_minimo: Number(values.stock_minimo ?? previous.stock_minimo ?? 0)
  };
  if (!product.name || !Number.isFinite(product.price) || product.price < 0 ||
    !Number.isInteger(product.stock_actual) || product.stock_actual < 0 ||
    !Number.isInteger(product.stock_minimo) || product.stock_minimo < 0) {
    throw new DemoError('Revisá el nombre, el precio y el stock.');
  }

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

  const quantities = new Map();
  for (const item of values.items) {
    const id = Number(item.id);
    if (!Number.isInteger(id) || !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new DemoError('Revisá las cantidades del carrito.');
    }
    quantities.set(id, (quantities.get(id) ?? 0) + item.quantity);
  }

  const items = Array.from(quantities, ([id, quantity]) => {
    const product = findEntry(database.products, id);
    if (!publicProduct(product) || product.stock_actual < quantity) {
      throw new DemoError(`Revisá el stock de ${product.name}.`, 409);
    }
    return { id, quantity, name: product.name, price: product.price };
  });

  const order = {
    id: database.nextOrderId++,
    date: new Date().toISOString(),
    customer: String(values.customer ?? '').trim().slice(0, 60) || 'Cliente de prueba',
    customer_whatsapp: whatsapp,
    notes: String(values.notes ?? '').trim().slice(0, 300),
    payment: values.payment,
    paid: false,
    status: 'pending',
    items,
    total: items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100
  };
  database.orders.unshift(order);
  const { customer_whatsapp, ...receipt } = order;
  return receipt;
}

function updateOrder(database, id, action) {
  const order = findEntry(database.orders, id);

  if (action === 'confirm' && order.status === 'pending') {
    const products = order.items.map(item => {
      const product = findEntry(database.products, item.id);
      if (!product.activo || product.stock_actual < item.quantity) {
        throw new DemoError(`No hay stock suficiente de ${product.name} para confirmar.`, 409);
      }
      return { product, quantity: item.quantity };
    });
    for (const { product, quantity } of products) product.stock_actual -= quantity;
    order.status = 'confirmed';
  } else if (action === 'ready' && order.status === 'confirmed') {
    order.status = 'ready';
  } else if (action === 'cancel' && ['pending', 'confirmed', 'ready'].includes(order.status)) {
    if (order.status !== 'pending') {
      for (const item of order.items) findEntry(database.products, item.id).stock_actual += item.quantity;
    }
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
  if (path === '/public/products') return database.products.filter(publicProduct).map(product => productData(database, product));
  if (path === '/products') return database.products.map(product => productData(database, product));
  if (path === '/public/categories') return database.categories.filter(category => category.active);
  if (path === '/public/settings' || path === '/settings') return database.settings;
  if (path === '/orders') return database.orders;
  if (path === '/dashboard/stats') {
    return {
      totalCategories: database.categories.filter(category => category.active).length,
      lowStockProducts: database.products.filter(product => product.stock_actual <= product.stock_minimo).length,
      featuredProducts: database.products.filter(product => product.destacado).length,
      promotionProducts: database.products.filter(product => product.en_promocion).length
    };
  }

  const [, isPublic, productId] = path.match(/^\/(public\/)?products\/(\d+)$/) ?? [];
  if (productId) {
    const product = findEntry(database.products, productId);
    if (isPublic && !publicProduct(product)) throw new DemoError('Producto no disponible.', 404);
    return productData(database, product);
  }

  const collection = path.slice(1);
  if (['categories', 'brands', 'suppliers'].includes(collection)) return database[collection];

  throw new DemoError('Esta función no está en la demo.', 404);
}

function write(database, method, path, body) {
  if (method === 'put' && path === '/settings') {
    const { business_name, whatsapp_number, pickup_details, payment_methods } = body;
    database.settings = { ...database.settings, business_name, whatsapp_number, pickup_details, payment_methods };
    return database.settings;
  }
  if (method === 'post' && path === '/public/orders') return createOrder(database, body);
  if (method === 'post' && path === '/products') return upsertProduct(database, null, body);
  const productId = path.match(/^\/products\/(\d+)$/)?.[1];
  if (method === 'put' && productId) return upsertProduct(database, productId, body);
  const orderId = path.match(/^\/orders\/(\d+)$/)?.[1];
  if (method === 'patch' && orderId) return updateOrder(database, orderId, body.action);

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
