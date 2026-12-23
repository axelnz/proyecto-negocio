// Precio anterior, sabores para elegir y venta por litro.
// Los límites también se controlan en la base (migrations/20261222120000_offers_options_units.sql).
export const SALE_UNITS = [
  { value: 'unidad', label: 'Unidad' },
  { value: 'litro', label: 'Litro' }
];

export const MAX_OPTIONS = 10;

export const unitOf = product => (product?.sale_unit === 'litro' ? 'litro' : 'unidad');

// Cantidad con su unidad: "3" o "3 L".
export const formatQuantity = (quantity, unit) => (unit === 'litro' ? `${quantity} L` : String(quantity));

export const optionsOf = product => (Array.isArray(product?.options) ? product.options : []);

// Rebaja en %, solo si el precio anterior es mayor al actual.
export function discountOf(product) {
  const previous = Number(product?.previous_price);
  const price = Number(product?.price);
  if (!(previous > price) || !(price >= 0)) return null;
  return { previous, percent: Math.max(1, Math.round((1 - price / previous) * 100)) };
}

export const formatPrice = value => `$${Number(value).toLocaleString('es-AR')}`;

// Renglón de pedido: "2 × Galletitas (Chocolate)" o "3 L × Agua por litro".
export const itemLine = item => `${formatQuantity(item.quantity, item.unit)} × ${item.name}${item.option ? ` (${item.option})` : ''}`;
