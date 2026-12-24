import { defineStore } from 'pinia';
import api from '../services/api';
import { alerts } from '../services/orderAlerts';

// La base cobra por tiempo despierta y recién se duerme a los 5 minutos sin consultas. Por eso el panel
// consulta seguido solo mientras alguien lo usa. En reposo, si este dispositivo tiene los avisos activados
// no consulta (el aviso trae el pedido); si no, mira cada 10 minutos.
const ACTIVE_MS = 20000;
const IDLE_AFTER_MS = 3 * 60000;
const IDLE_MS = 10 * 60000;
const TICK_MS = 5000;
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'scroll'];

let timer = null;
let users = 0;
let lastActivity = 0;
let lastRefresh = 0;
let running = null;

function beep() {
  try {
    const context = new AudioContext();
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.15, context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.4);
    tone.connect(volume).connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 0.4);
    tone.onended = () => context.close();
  } catch {
    // Sin sonido si el navegador no lo permite.
  }
}

function onActivity() {
  const wasIdle = useOrdersStore().resting;
  lastActivity = Date.now();
  if (wasIdle) tick();
}

function onVisible() {
  if (document.hidden) return;
  lastActivity = Date.now();
  useOrdersStore().refresh();
}

function onMessage(event) {
  if (event.data?.type === 'new-order') useOrdersStore().refresh();
}

function tick() {
  if (document.hidden) return;
  const store = useOrdersStore();
  store.resting = Date.now() - lastActivity > IDLE_AFTER_MS;
  const wait = !store.resting ? ACTIVE_MS : alerts.status === 'on' ? Infinity : IDLE_MS;
  if (Date.now() - lastRefresh >= wait) store.refresh();
}

export const useOrdersStore = defineStore('orders', {
  state: () => ({
    // Abiertos, entregados sin cobrar y últimos terminados: lo que se vuelve a consultar.
    recent: [],
    // Terminados más viejos, que se traen solo si se piden.
    older: [],
    finishedTotal: 0,
    nextBefore: null,
    lastId: 0,
    loaded: false,
    resting: false,
    error: '',
    newIds: []
  }),

  getters: {
    orders: state => {
      const ids = new Set(state.recent.map(order => order.id));
      return [...state.recent, ...state.older.filter(order => !ids.has(order.id))];
    },
    pendingCount: state => state.recent.filter(order => order.status === 'pending').length
  },

  actions: {
    refresh() {
      lastRefresh = Date.now();
      running ??= this.load().finally(() => { running = null; });
      return running;
    },

    async load() {
      try {
        const { data } = await api.get('/orders');
        const { orders, finished_total, next_before } = data.data;
        const fresh = this.loaded ? orders.filter(order => order.id > this.lastId).map(order => order.id) : [];
        this.recent = orders;
        this.finishedTotal = finished_total;
        if (!this.older.length) this.nextBefore = next_before;
        this.lastId = Math.max(this.lastId, ...orders.map(order => order.id));
        this.error = '';
        if (fresh.length) {
          this.newIds = [...new Set([...this.newIds, ...fresh])];
          beep();
        }
      } catch (problem) {
        if (!this.loaded) this.error = problem.response?.data?.error || 'No se pudieron cargar los pedidos.';
      } finally {
        this.loaded = true;
      }
    },

    async loadOlder() {
      const { data } = await api.get(`/orders?before=${this.nextBefore}`);
      this.older = [...this.older, ...data.data.orders];
      this.nextBefore = data.data.next_before;
    },

    replace(order) {
      const swap = list => list.map(entry => entry.id === order.id ? order : entry);
      this.recent = swap(this.recent);
      this.older = swap(this.older);
    },

    markSeen() {
      this.newIds = [];
    },

    start() {
      users++;
      if (users > 1) return;
      lastActivity = Date.now();
      this.refresh();
      timer = setInterval(tick, TICK_MS);
      document.addEventListener('visibilitychange', onVisible);
      ACTIVITY.forEach(type => window.addEventListener(type, onActivity, { passive: true, capture: true }));
      navigator.serviceWorker?.addEventListener('message', onMessage);
    },

    stop() {
      users = Math.max(0, users - 1);
      if (users) return;
      clearInterval(timer);
      timer = null;
      document.removeEventListener('visibilitychange', onVisible);
      ACTIVITY.forEach(type => window.removeEventListener(type, onActivity, { capture: true }));
      navigator.serviceWorker?.removeEventListener('message', onMessage);
    }
  }
});
