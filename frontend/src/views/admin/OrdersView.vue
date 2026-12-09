<template>
  <section class="mx-auto max-w-3xl">
    <h1 class="mb-4 text-2xl font-bold tracking-tight">{{ isDemo ? 'Pedidos de prueba' : 'Pedidos' }}</h1>
    <p v-if="error" role="alert" class="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{{ error }}</p>
    <p v-if="isLoading" role="status" class="py-4 text-sm text-gray-600">Cargando pedidos…</p>
    <div v-else-if="!orders.length" class="rounded-2xl border border-gray-200 bg-white p-5">
      <p class="text-sm text-gray-600">Todavía no hay pedidos.</p>
      <router-link to="/" class="mt-2 inline-flex min-h-11 items-center font-semibold text-primary-700 underline">Simular una compra</router-link>
    </div>
    <ul v-else class="space-y-3">
      <li v-for="order in orders" :key="order.id" class="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-bold">Pedido #{{ order.id }}</h2>
          <span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="statuses[order.status].color">{{ statuses[order.status].label }}</span>
        </div>
        <p class="mt-1 break-words text-sm text-gray-700">{{ order.customer }} · Retiro</p>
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
        <div v-if="actionsFor(order).length" class="mt-3 flex flex-wrap gap-2">
          <button v-for="action in actionsFor(order)" :key="action.id" type="button" :disabled="busy !== null"
            :class="action.id === 'confirm' || action.id === 'deliver' ? 'bg-primary-600 text-white hover:bg-primary-700' : 'border border-gray-300 text-gray-800 hover:bg-gray-50'"
            class="min-h-11 rounded-xl px-3 text-sm font-semibold disabled:opacity-50" @click="changeOrder(order, action.id)">
            {{ action.label }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import api from '../../services/api';
import { isDemo } from '../../services/demoMode';

const orders = ref([]);
const isLoading = ref(true);
const busy = ref(null);
const error = ref('');
const statuses = {
  pending: { label: 'Pendiente', color: 'bg-amber-100 text-amber-900' },
  confirmed: { label: 'Confirmado', color: 'bg-primary-100 text-primary-800' },
  delivered: { label: 'Entregado', color: 'bg-green-100 text-green-900' },
  cancelled: { label: 'Cancelado', color: 'bg-gray-100 text-gray-700' }
};

function actionsFor(order) {
  if (order.status === 'pending') return [{ id: 'confirm', label: 'Confirmar' }, { id: 'cancel', label: 'Cancelar' }];
  if (order.status === 'cancelled') return [];

  const actions = [];
  if (!order.paid) actions.push({ id: 'pay', label: 'Marcar pagado' });
  if (order.status === 'confirmed') actions.push({ id: 'deliver', label: 'Marcar entregado' }, { id: 'cancel', label: 'Cancelar' });
  return actions;
}

async function changeOrder(order, action) {
  busy.value = order.id;
  error.value = '';
  try {
    const { data } = await api.patch(`/orders/${order.id}`, { action });
    orders.value = orders.value.map(entry => entry.id === order.id ? data.data : entry);
  } catch (problem) {
    error.value = problem.response?.data?.error || 'No se pudo actualizar el pedido.';
  } finally {
    busy.value = null;
  }
}

onMounted(async () => {
  try {
    const { data } = await api.get('/orders');
    orders.value = data.data;
  } catch (problem) {
    error.value = problem.response?.data?.error || 'No se pudieron cargar los pedidos.';
  } finally {
    isLoading.value = false;
  }
});
</script>
