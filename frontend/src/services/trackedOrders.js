import { computed, reactive } from 'vue';
import api from './api';
import { storageKey } from './demoMode';

// Pedidos hechos (o abiertos con su link) en este navegador: el cliente los vuelve a ver sin cuenta ni link.
// Es solo una comodidad: el pedido vive en la base y el link funciona desde cualquier dispositivo.
const key = storageKey('tracked_orders');
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ORDERS = 10;
// La base se paga por tiempo despierta: como mucho una consulta por minuto, y solo de los pedidos sin terminar.
const FRESH_MS = 60000;
const FINISHED = ['delivered', 'cancelled'];

const keep = list => list.filter(entry => entry?.token && Date.now() - entry.at < MAX_AGE_MS).slice(0, MAX_ORDERS);

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? keep(list) : [];
  } catch {
    return [];
  }
}

const state = reactive({ list: read() });

function write(list) {
  state.list = keep(list);
  try { localStorage.setItem(key, JSON.stringify(state.list)); } catch { /* sin almacenamiento: dura hasta cerrar la página */ }
}

export const trackedOrders = computed(() => state.list);
export const openOrders = computed(() => state.list.filter(entry => !FINISHED.includes(entry.status)));
// Lo que se muestra en el inicio: los que están en curso y los cancelados que el cliente todavía no vio.
export const ordersToShow = computed(() => state.list.filter(entry =>
  entry.status && (!FINISHED.includes(entry.status) || (entry.status === 'cancelled' && !entry.seen))));

// `order` es la respuesta de la base; se guarda lo justo para mostrarlo sin volver a consultar.
export function rememberOrder(token, { id, status, pickup_at, total }, seen = false) {
  const list = read();
  const saved = list.find(entry => entry.token === token);
  const entry = { at: Date.now(), ...saved, token, id, status: status ?? 'pending', pickup_at: pickup_at ?? null, total };
  if (seen) entry.seen = true;
  write(saved ? list.map(other => other.token === token ? entry : other) : [entry, ...list]);
}

export function markSeen(token) {
  write(read().map(entry => entry.token === token ? { ...entry, seen: true } : entry));
}

export function forgetOrder(token) {
  write(read().filter(entry => entry.token !== token));
}

let checkedAt = 0;
let running = null;

export function refreshOrders() {
  if (running || Date.now() - checkedAt < FRESH_MS || !openOrders.value.length) return running;
  checkedAt = Date.now();
  running = Promise.all(openOrders.value.map(async ({ token }) => {
    try {
      const { data } = await api.get(`/public/orders/${token}`);
      rememberOrder(token, data.data);
    } catch (problem) {
      // Sin conexión queda el último estado conocido; si el pedido ya no existe, se saca.
      if (problem.response?.status === 404) forgetOrder(token);
    }
  })).finally(() => { running = null; });
  return running;
}
