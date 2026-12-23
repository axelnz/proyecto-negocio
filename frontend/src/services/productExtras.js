// Precio anterior, sabores para elegir y venta por litro.
// Los límites también se controlan en la base (migrations/20261222230000_multiple_options.sql).
import { isAvailable } from './stock';

export const SALE_UNITS = [
  { value: 'unidad', label: 'Unidad' },
  { value: 'litro', label: 'Litro' }
];

// Sabores que se pueden cargar en un producto, y cuántos puede dejar elegir como mucho.
export const MAX_OPTIONS = 30;
export const MAX_CHOICES = 10;

export const unitOf = product => (product?.sale_unit === 'litro' ? 'litro' : 'unidad');

// Cantidad con su unidad: "3" o "3 L".
export const formatQuantity = (quantity, unit) => (unit === 'litro' ? `${quantity} L` : String(quantity));

export const optionsOf = product => (Array.isArray(product?.options) ? product.options : []);

// Cuántos sabores puede elegir el cliente (1 en casi todo; 3 en 1/4 de helado, por ejemplo).
export const maxOptionsOf = product => Math.min(Math.max(1, Number(product?.max_options) || 1), Math.max(1, optionsOf(product).length));

// Sabores elegidos en el orden de la tienda: "Limón + Chocolate" y "Chocolate + Limón" son lo mismo.
export const sortOptions = (product, chosen) => optionsOf(product).filter(option => chosen.includes(option));
export const optionLabel = chosen => chosen.join(', ');

// Rebaja en %, solo si el precio anterior es mayor al actual.
export function discountOf(product) {
  const previous = Number(product?.previous_price);
  const price = Number(product?.price);
  if (!(previous > price) || !(price >= 0)) return null;
  return { previous, percent: Math.max(1, Math.round((1 - price / previous) * 100)) };
}

export function offerLabel(product) {
  const discount = discountOf(product);
  return discount ? `Oferta −${discount.percent}%` : 'Oferta';
}

// Cartel sobre la foto en el catálogo: agotado, después el texto propio y al final la oferta.
export function cardBadge(product) {
  if (!isAvailable(product)) return 'Agotado';
  return product.custom_label || (product.en_promocion ? offerLabel(product) : '');
}

export const formatPrice = value => `$${Number(value).toLocaleString('es-AR')}`;

// Renglón de pedido: "2 × Galletitas (Chocolate)" o "3 L × Agua por litro".
export const itemLine = item => `${formatQuantity(item.quantity, item.unit)} × ${item.name}${item.option ? ` (${item.option})` : ''}`;
