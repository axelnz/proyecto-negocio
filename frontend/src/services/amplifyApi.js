import { AxiosError } from 'axios';
import { amplifyClient } from './amplifyMode';

const catalogFunctions = {
  '/public/products': 'mont_catalog_list',
  '/public/categories': 'mont_catalog_categories',
  '/public/settings': 'mont_catalog_settings',
  '/dashboard/stats': 'mont_stats'
};

const resources = {
  categories: ['name', 'description', 'active'],
  brands: ['name', 'active'],
  suppliers: ['name', 'contact_name', 'phone', 'email', 'active'],
  products: [
    'name', 'category_id', 'brand_id', 'supplier_id', 'short_description', 'full_description',
    'price', 'previous_price', 'sale_unit', 'options', 'max_options', 'option_photos', 'stock_status', 'visible_en_web', 'destacado', 'en_promocion',
    'custom_label', 'activo', 'photo', 'photo_thumb', 'extra_photos'
  ]
};

// El listado del panel no muestra fotos: pedirlas lo haría pesado sin necesidad.
const productListColumns = 'id,name,category_id,brand_id,supplier_id,price,stock_status,visible_en_web,destacado,en_promocion,custom_label,activo';

function fields(body, names) {
  return Object.fromEntries(names.filter(name => name in body).map(name => [name, body[name]]));
}

function requestError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function dataFrom(request) {
  const { data, error, status } = await request;
  if (error) throw requestError(error.message || 'No se pudo completar la operación.', status || 500);
  return data;
}

function mapProduct(product) {
  return {
    ...product,
    category_name: product.mont_categories?.name,
    brand_name: product.mont_brands?.name,
    supplier_name: product.mont_suppliers?.name,
    supplier_phone: product.mont_suppliers?.phone,
    images: [product.photo, ...(product.extra_photos ?? [])].filter(Boolean).map(url => ({ url }))
  };
}

async function requestResource(backend, method, resource, id, toggle, body) {
  const table = () => backend.from(`mont_${resource}`);
  const products = resource === 'products';
  if (method === 'get') {
    const columns = products ? `${id ? '*' : productListColumns},mont_categories(name),mont_brands(name),mont_suppliers(name,phone)` : '*';
    const query = table().select(columns);
    if (id) {
      const result = await dataFrom(query.eq('id', id).single());
      return products ? mapProduct(result) : result;
    }
    const ordered = resource === 'categories' ? query.order('sort_order').order('name') : query.order('name');
    const result = await dataFrom(ordered);
    return products ? result.map(mapProduct) : result;
  }

  const values = fields(body, resources[resource]);
  if (values.photo === '') values.photo = null;
  if (values.photo_thumb === '') values.photo_thumb = null;
  if (method === 'post' && !id) return dataFrom(table().insert(values).select().single());
  if (method === 'put' && id) return dataFrom(table().update(values).eq('id', id).select().single());
  if (method === 'delete' && id && !toggle && products) {
    const rows = await dataFrom(table().delete().eq('id', id).select('id'));
    if (!rows.length) throw requestError('Ese producto ya no existe. Actualizá la lista.', 404);
    return rows[0];
  }
  if (method === 'patch' && id && toggle && !products) {
    const row = await dataFrom(table().select('active').eq('id', id).single());
    return dataFrom(table().update({ active: !row.active }).eq('id', id).eq('active', row.active).select().single());
  }
  throw requestError('Operación no disponible.', 404);
}

async function request(backend, method, path, body) {
  if (method === 'get' && Object.hasOwn(catalogFunctions, path)) {
    return dataFrom(backend.rpc(catalogFunctions[path]));
  }

  const tracking = path.match(/^\/public\/orders\/([0-9a-f-]{36})$/)?.[1];
  if (method === 'get' && tracking) {
    const data = await dataFrom(backend.rpc('mont_order_tracking', { p_request: tracking }));
    if (!data) throw requestError('No encontramos este pedido.', 404);
    return data;
  }

  const photoIds = path.match(/^\/public\/products\/photos\/([\d,]+)$/)?.[1];
  if (method === 'get' && photoIds) {
    return dataFrom(backend.rpc('mont_catalog_photos', { p_ids: photoIds.split(',').map(Number) }));
  }

  const publicProduct = path.match(/^\/public\/products\/(\d+)$/)?.[1];
  if (method === 'get' && publicProduct) {
    const data = await dataFrom(backend.rpc('mont_catalog_item', { p_id: Number(publicProduct) }));
    if (!data) throw requestError('Producto no disponible.', 404);
    return data;
  }

  const [, photoId, option] = path.match(/^\/public\/products\/(\d+)\/option-photo\/(.+)$/) ?? [];
  if (method === 'get' && photoId) {
    const data = await dataFrom(backend.rpc('mont_option_photo', { p_id: Number(photoId), p_option: decodeURIComponent(option) }));
    if (!data) throw requestError('Ese sabor no tiene foto.', 404);
    return data;
  }

  if (method === 'post' && path === '/public/orders') {
    return dataFrom(backend.rpc('mont_create_order', {
      p_request: body.request_id, p_items: body.items, p_payment: body.payment,
      p_customer: body.customer, p_notes: body.notes, p_pickup: body.pickup_at ?? null
    }));
  }
  const [ordersPath, before] = path.match(/^\/orders(?:\?before=(\d+))?$/) ?? [];
  if (method === 'get' && ordersPath) {
    return dataFrom(backend.rpc('mont_panel_orders', { p_before: before ? Number(before) : null }));
  }
  if (method === 'post' && path === '/alerts') {
    return dataFrom(backend.rpc('mont_save_alert', { p_endpoint: body.endpoint, p_p256dh: body.p256dh, p_auth: body.auth }));
  }
  if (method === 'delete' && path === '/alerts') {
    return dataFrom(backend.rpc('mont_remove_alert', { p_endpoint: body.endpoint }));
  }
  const orderId = path.match(/^\/orders\/(\d+)$/)?.[1];
  if (method === 'patch' && orderId) {
    return dataFrom(backend.rpc('mont_order_action', { p_id: Number(orderId), p_action: body.action }));
  }
  if (method === 'get' && path === '/staff') return dataFrom(backend.rpc('mont_staff_members'));
  if (method === 'put' && path === '/staff') {
    return dataFrom(backend.rpc('mont_set_staff_role', { p_user_id: body.id, p_role: body.role }));
  }
  if (path === '/settings') {
    const table = backend.from('mont_settings');
    if (method === 'get') return dataFrom(table.select('*').eq('id', 1).single());
    if (method === 'put') {
      const values = fields(body, ['business_name', 'whatsapp_number', 'pickup_details', 'payment_methods', 'show_out_of_stock', 'opening_hours', 'order_tracking']);
      return dataFrom(table.update(values).eq('id', 1).select().single());
    }
  }

  const moveCategory = path.match(/^\/categories\/(\d+)\/move$/)?.[1];
  if (method === 'patch' && moveCategory) {
    return dataFrom(backend.rpc('mont_move_category', { p_id: Number(moveCategory), p_delta: body.delta > 0 ? 1 : -1 }));
  }

  if (method === 'get' && path === '/products/missing-thumbs') {
    const rows = await dataFrom(backend.from('mont_products').select('id').not('photo', 'is', null).is('photo_thumb', null).order('id'));
    return rows.map(row => row.id);
  }
  const thumbId = path.match(/^\/products\/(\d+)\/thumb$/)?.[1];
  if (method === 'patch' && thumbId) {
    // Solo si sigue sin miniatura: no pisa la de una foto que se haya cambiado mientras tanto.
    return dataFrom(backend.from('mont_products').update({ photo_thumb: body.photo_thumb }).eq('id', thumbId).is('photo_thumb', null).select('id'));
  }

  const [, resource, id, toggle] = path.match(/^\/(categories|brands|suppliers|products)(?:\/(\d+)(\/toggle)?)?$/) ?? [];
  if (resource) return requestResource(backend, method, resource, id, toggle, body);
  throw requestError('Operación no disponible.', 404);
}

export async function amplifyApi(config) {
  try {
    const backend = await amplifyClient();
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data ?? {};
    const data = await request(backend, config.method, config.url, body);
    return { data: { success: true, data }, status: 200, headers: {}, config };
  } catch (error) {
    const message = error.status ? error.message : 'No se pudo conectar con la tienda.';
    throw new AxiosError(message, undefined, config, undefined, {
      status: error.status ?? 500, data: { error: message }, headers: {}, config
    });
  }
}
