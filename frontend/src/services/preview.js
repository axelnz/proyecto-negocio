import { isDemo } from './demoMode';

// Mejoras en prueba: se ven solo en /demo/ hasta que la tienda las apruebe.
// En producción estos campos todavía no existen en la base; al pasarlas hace falta su migración.
export const previewFeatures = isDemo;

export const SALE_UNITS = [
  { value: 'unidad', label: 'Unidad' },
  { value: 'litro', label: 'Litro' }
];

export const MAX_OPTIONS = 10;

export const unitOf = product => (previewFeatures && product?.sale_unit === 'litro' ? 'litro' : 'unidad');

// Cantidad con su unidad: "3" o "3 L".
export const formatQuantity = (quantity, unit) => (unit === 'litro' ? `${quantity} L` : String(quantity));

export const optionsOf = product => (previewFeatures && Array.isArray(product?.options) ? product.options : []);

// Rebaja en %, solo si el precio anterior es mayor al actual.
export function discountOf(product) {
  if (!previewFeatures) return null;
  const previous = Number(product?.previous_price);
  const price = Number(product?.price);
  if (!(previous > price) || !(price >= 0)) return null;
  return { previous, percent: Math.round((1 - price / previous) * 100) };
}

export const formatPrice = value => `$${Number(value).toLocaleString('es-AR')}`;

// Renglón de pedido: "2 × Galletitas (Chocolate)" o "3 L × Agua por litro".
export const itemLine = item => `${formatQuantity(item.quantity, item.unit)} × ${item.name}${item.option ? ` (${item.option})` : ''}`;
