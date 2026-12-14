<template>
  <section class="mx-auto max-w-3xl">
    <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h1 class="text-2xl font-bold tracking-tight">{{ isDemo ? 'Pedidos de prueba' : 'Pedidos' }}</h1>
      <p class="text-xs text-gray-500">Se actualiza solo</p>
    </div>
    <p v-if="error" role="alert" class="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{{ error }}</p>
    <p v-if="isLoading" role="status" class="py-4 text-sm text-gray-600">Cargando pedidos…</p>
    <div v-else-if="!orders.length" class="rounded-2xl border border-gray-200 bg-white p-5">
      <p class="text-sm text-gray-600">Todavía no hay pedidos.</p>
      <router-link to="/" class="mt-2 inline-flex min-h-11 items-center font-semibold text-primary-700 underline">{{ isDemo ? 'Simular una compra' : 'Ver tienda' }}</router-link>
    </div>
    <ul v-else class="space-y-3">
      <li v-for="order in sortedOrders" :key="order.id" class="rounded-2xl border bg-white p-4 transition-colors sm:p-5"
        :class="ordersStore.newIds.includes(order.id) ? 'border-amber-400 ring-2 ring-amber-200' : 'border-gray-200'">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-bold">Pedido #{{ order.id }}
            <span v-if="ordersStore.newIds.includes(order.id)" class="ml-1 rounded-full bg-amber-400 px-2 py-0.5 align-middle text-xs font-bold text-amber-950">Nuevo</span>
          </h2>
          <span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="statuses[order.status].color">{{ statuses[order.status].label }}</span>
        </div>
        <p class="mt-1 break-words text-sm text-gray-700">{{ order.customer }}</p>
        <p v-if="order.pickup_at" class="mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold"
          :class="['pending', 'confirmed'].includes(order.status) && isSoon(order.pickup_at) ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-800'">
          <ClockIcon class="h-4 w-4" aria-hidden="true" /> Retira {{ formatPickup(order.pickup_at) }} hs
        </p>
        <p v-else class="mt-1 text-sm text-gray-600">Retiro sin horario</p>
        <ul class="mt-3 divide-y divide-gray-100 border-y border-gray-100 text-sm">
          <li v-for="item in order.items" :key="item.id" class="flex justify-between gap-3 py-2">
            <span class="min-w-0 break-words">{{ item.quantity }} × {{ item.name }}</span>
            <span class="shrink-0 tabular-nums">${{ (item.price * item.quantity).toLocaleString('es-AR') }}</span>
          </li>
        </ul>
        <div class="mt-3 flex flex-wrap items-baseline justify-between gap-x-2">
          <span class="text-sm text-gray-700">{{ order.payment }} · {{ order.paid ? 'Pago registrado' : 'Pago pendiente' }}</span>
          <span class="font-bold tabular-nums">${{ order.total.toLocaleString('es-AR') }}</span>
        </div>
        <p v-if="order.notes" class="mt-2 break-words text-sm text-gray-700">{{ order.notes }}</p>
        <div v-if="cancelling === order.id && canCancel(order)" role="group" :aria-label="`Cancelar el pedido #${order.id}`" class="mt-3 rounded-xl bg-red-50 p-3" @keydown.esc="cancelling = null">
          <p class="text-sm font-semibold text-red-900">¿Cancelar el pedido #{{ order.id }}? No se puede deshacer.</p>
          <div class="mt-3 flex flex-wrap justify-between gap-2">
            <button :ref="focusButton" type="button" :disabled="busy !== null" class="min-h-11 rounded-xl border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50" @click="cancelling = null">No, volver</button>
            <button type="button" :disabled="busy !== null" class="min-h-11 rounded-xl bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50" @click="changeOrder(order, 'cancel')">Sí, cancelar</button>
          </div>
        </div>
        <div v-else-if="actionsFor(order).length" class="mt-3 flex flex-wrap gap-2">
          <button v-for="action in actionsFor(order)" :key="action.id" type="button" :disabled="busy !== null"
            :class="action.primary ? 'bg-primary-600 text-white hover:bg-primary-700' : 'border border-gray-300 text-gray-800 hover:bg-gray-50'"
            class="min-h-11 rounded-xl px-3 text-sm font-semibold disabled:opacity-50" @click="action.id === 'cancel' ? cancelling = order.id : changeOrder(order, action.id)">
            {{ action.label }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import api from '../../services/api';
import { isDemo } from '../../services/demoMode';
import { useOrdersStore } from '../../stores/orders';
import { ClockIcon } from '@heroicons/vue/24/outline';
import { formatPickup } from '../../services/pickup';

// Retiro en menos de 45 minutos: se resalta para prepararlo primero.
// Los pedidos activos se ordenan por hora de retiro; los que no tienen horario, al final.
const pickupTime = order => order.pickup_at ? new Date(order.pickup_at).getTime() : Infinity;
const isSoon = value => new Date(value) - Date.now() < 45 * 60000;

const ordersStore = useOrdersStore();
const orders = computed(() => ordersStore.orders);
const isLoading = computed(() => !ordersStore.loaded);
const busy = ref(null);
// Pedido que espera la confirmación para cancelarse.
const cancelling = ref(null);
const canCancel = order => !['delivered', 'cancelled'].includes(order.status);
let focused = null;
function focusButton(element) {
  if (element && element !== focused) nextTick(() => element.focus());
  focused = element;
}
const actionError = ref('');
const error = computed(() => actionError.value || ordersStore.error);
const statuses = {
  pending: { label: 'Pendiente', color: 'bg-amber-100 text-amber-900', priority: 0 },
  confirmed: { label: 'Confirmado', color: 'bg-primary-100 text-primary-800', priority: 1 },
  ready: { label: 'Listo para retirar', color: 'bg-green-100 text-green-900', priority: 2 },
  delivered: { label: 'Entregado', color: 'bg-gray-100 text-gray-700', priority: 3 },
  cancelled: { label: 'Cancelado', color: 'bg-gray-100 text-gray-700', priority: 4 }
};
const sortedOrders = computed(() => [...orders.value].sort((left, right) =>
  statuses[left.status].priority - statuses[right.status].priority ||
  (statuses[left.status].priority < 3 ? pickupTime(left) - pickupTime(right) : 0) || right.id - left.id
));
const nextActions = {
  pending: { id: 'confirm', label: 'Confirmar', primary: true },
  confirmed: { id: 'ready', label: 'Marcar listo', primary: true },
  ready: { id: 'deliver', label: 'Marcar entregado', primary: true }
};

function actionsFor(order) {
  if (order.status === 'cancelled') return [];

  const actions = [];
  if (nextActions[order.status]) actions.push(nextActions[order.status]);
  if (order.status !== 'pending' && !order.paid) actions.push({ id: 'pay', label: 'Marcar pagado' });
  if (canCancel(order)) actions.push({ id: 'cancel', label: 'Cancelar' });
  return actions;
}


async function changeOrder(order, action) {
  busy.value = order.id;
  actionError.value = '';
  try {
    const { data } = await api.patch(`/orders/${order.id}`, { action });
    ordersStore.replace(data.data);
    if (action === 'cancel') cancelling.value = null;
  } catch (problem) {
    actionError.value = problem.response?.data?.error || 'No se pudo actualizar el pedido.';
  } finally {
    busy.value = null;
  }
}

onMounted(() => {
  ordersStore.start();
  ordersStore.refresh();
});
onUnmounted(() => {
  ordersStore.markSeen();
  ordersStore.stop();
});
</script>
