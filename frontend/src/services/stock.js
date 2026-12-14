// El stock se maneja por estado, no por cantidad: las ventas del local no pasan por la app.
export const MAX_PER_PRODUCT = 20;

export const STOCK_STATUSES = [
  { value: 'sin_stock', label: 'Sin stock', active: 'bg-red-600 text-white border-red-600' },
  { value: 'bajo', label: 'Stock bajo', active: 'bg-orange-700 text-white border-orange-700' },
  { value: 'normal', label: 'Con stock', active: 'bg-green-700 text-white border-green-700' }
];

export const isAvailable = product => (product.stock_status ?? 'normal') !== 'sin_stock';
export const isLowStock = product => product.stock_status === 'bajo';
export const cartLimit = product => (isAvailable(product) ? MAX_PER_PRODUCT : 0);
