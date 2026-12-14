import { defineStore } from 'pinia';
import api from '../services/api';

// Amplify no ofrece tiempo real: el panel consulta los pedidos cada pocos segundos
// mientras la pestaña está visible, y vuelve a consultar apenas se la muestra.
const POLL_MS = 10000;
let timer = null;
let users = 0;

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

export const useOrdersStore = defineStore('orders', {
  state: () => ({
    orders: [],
    loaded: false,
    error: '',
    newIds: []
  }),

  getters: {
    pendingCount: state => state.orders.filter(order => order.status === 'pending').length
  },

  actions: {
    async refresh() {
      try {
        const { data } = await api.get('/orders');
        const known = new Set(this.orders.map(order => order.id));
        const fresh = this.loaded ? data.data.filter(order => !known.has(order.id)).map(order => order.id) : [];
        this.orders = data.data;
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

    replace(order) {
      this.orders = this.orders.map(entry => entry.id === order.id ? order : entry);
    },

    markSeen() {
      this.newIds = [];
    },

    start() {
      users++;
      if (users > 1) return;
      this.refresh();
      timer = setInterval(() => { if (!document.hidden) this.refresh(); }, POLL_MS);
      document.addEventListener('visibilitychange', this.onVisible);
    },

    stop() {
      users = Math.max(0, users - 1);
      if (users) return;
      clearInterval(timer);
      timer = null;
      document.removeEventListener('visibilitychange', this.onVisible);
    },

    onVisible() {
      if (!document.hidden) useOrdersStore().refresh();
    }
  }
});
