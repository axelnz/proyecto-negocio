<template>
  <router-link v-if="settings.order_tracking && order && route.name !== 'order-tracking'" :to="{ name: 'order-tracking', params: { token: order.token } }"
    class="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-7xl items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-sm sm:w-[calc(100%-3rem)]"
    :class="order.status === 'ready' ? 'bg-green-600 text-white' : 'bg-white text-gray-900 ring-1 ring-gray-200'">
    <ShoppingBagIcon class="h-5 w-5 shrink-0" aria-hidden="true" />
    <span class="min-w-0 flex-1 truncate">Su pedido #{{ order.id }} · {{ label }}</span>
    <span class="shrink-0 underline">Ver</span>
  </router-link>
</template>

<script setup>
import { computed, inject, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ShoppingBagIcon } from '@heroicons/vue/24/outline';
import api from '../../services/api';
import { forgetOrder, trackedOrders } from '../../services/trackedOrders';

// Acceso rápido al último pedido hecho desde este navegador, mientras no esté entregado ni cancelado.
const route = useRoute();
const settings = inject('storeSettings');
const order = ref(null);
const labels = { pending: 'Recibido', confirmed: 'En preparación', ready: '¡Listo para retirar!' };
const label = computed(() => labels[order.value?.status] ?? '');

// Se consulta como mucho una vez por minuto, no en cada pantalla que abre el cliente.
let checked = { token: null, at: 0 };

async function refresh() {
  const [latest] = trackedOrders();
  if (!latest) { order.value = null; return; }
  if (checked.token === latest.token && Date.now() - checked.at < 60000) return;
  checked = { token: latest.token, at: Date.now() };
  try {
    const { data } = await api.get(`/public/orders/${latest.token}`);
    if (['delivered', 'cancelled'].includes(data.data.status)) {
      forgetOrder(latest.token);
      order.value = null;
    } else {
      order.value = { token: latest.token, id: data.data.id, status: data.data.status };
    }
  } catch {
    order.value = null;
  }
}

watch(() => route.name, refresh, { immediate: true });
</script>
