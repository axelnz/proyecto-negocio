import { storageKey } from './demoMode';

// Pedidos hechos desde este navegador, para mostrar el acceso al seguimiento.
// Es solo una comodidad: el pedido vive en la base y el link funciona desde cualquier dispositivo.
const key = storageKey('tracked_orders');
const MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list.filter(entry => Date.now() - entry.at < MAX_AGE_MS) : [];
  } catch {
    return [];
  }
}

function write(list) {
  try { localStorage.setItem(key, JSON.stringify(list.slice(0, 5))); } catch { /* sin almacenamiento */ }
}

export const trackedOrders = () => read();
export function rememberOrder(token, id) {
  write([{ token, id, at: Date.now() }, ...read().filter(entry => entry.token !== token)]);
}
export function forgetOrder(token) {
  write(read().filter(entry => entry.token !== token));
}
