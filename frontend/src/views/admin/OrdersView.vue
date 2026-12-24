<template>
  <section class="mx-auto max-w-3xl">
    <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h1 class="text-2xl font-bold tracking-tight">{{ isDemo ? 'Pedidos de prueba' : 'Pedidos' }}</h1>
      <p class="text-xs text-gray-500">{{ updates }}</p>
    </div>
    <OrderAlerts />
    <p v-if="error" role="alert" class="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{{ error }}</p>
    <p v-if="isLoading" role="status" class="py-4 text-sm text-gray-600">Cargando pedidos…</p>
    <div v-else-if="!orders.length" class="rounded-2xl border border-gray-200 bg-white p-5">
      <p class="text-sm text-gray-600">Todavía no hay pedidos.</p>
      <router-link to="/" class="mt-2 inline-flex min-h-11 items-center font-semibold text-primary-700 underline">{{ isDemo ? 'Simular una compra' : 'Ver tienda' }}</router-link>
    </div>
    <template v-else>
    <div role="group" aria-label="Qué pedidos mostrar" class="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-gray-200 p-1">
      <button v-for="tab in tabs" :key="tab.id" type="button" :aria-pressed="showing === tab.id" @click="show(tab.id)"
        class="min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors"
        :class="showing === tab.id ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-700 hover:bg-gray-100'">
        {{ tab.label }} <span class="tabular-nums">({{ tab.count }})</span>
      </button>
    </div>
    <p role="status" class="text-sm font-medium text-green-800" :class="notice && 'mb-3 rounded-xl bg-green-50 p-3'">{{ notice }}</p>
    <p v-if="!visibleOrders.length" class="rounded-2xl border border-gray-200 bg-white p-5 text-sm text-gray-600">
      {{ showing === 'active' ? 'No hay pedidos para preparar. Cuando entre uno, aparece acá.' : 'Todavía no hay pedidos entregados ni cancelados.' }}
    </p>
    <ul v-else class="space-y-3">
      <li v-for="order in visibleOrders" :key="order.id" class="rounded-2xl border bg-white p-4 transition-colors sm:p-5"
        :class="ordersStore.newIds.includes(order.id) ? 'border-amber-400 ring-2 ring-amber-200' : 'border-gray-200'">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 class="break-words text-xl font-bold leading-tight">{{ order.customer || 'Cliente' }}</h2>
            <p class="mt-0.5 text-sm text-gray-600">Pedido #{{ order.id }}
              <span v-if="ordersStore.newIds.includes(order.id)" class="ml-1 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-amber-950">Nuevo</span>
            </p>
          </div>
          <span class="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold" :class="statuses[order.status].color">{{ statuses[order.status].label }}</span>
        </div>
        <p v-if="order.pickup_at" class="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold" :class="pickupInfo(order).color">
          <component :is="isLate(order) ? ExclamationTriangleIcon : ClockIcon" class="h-4 w-4 shrink-0" aria-hidden="true" /> {{ pickupInfo(order).text }}
        </p>
        <p v-else class="mt-1 text-sm text-gray-600">Retiro sin horario</p>
        <ul class="mt-3 divide-y divide-gray-100 border-y border-gray-100 text-sm">
          <li v-for="(item, index) in order.items" :key="index" class="flex justify-between gap-3 py-2">
            <span class="min-w-0 break-words">{{ formatQuantity(item.quantity, item.unit) }} × {{ item.name }}<strong v-if="item.option" class="font-semibold text-primary-800"> · {{ item.option }}</strong></span>
            <span class="shrink-0 tabular-nums">${{ (item.price * item.quantity).toLocaleString('es-AR') }}</span>
          </li>
        </ul>
        <div class="mt-3 flex flex-wrap items-baseline justify-between gap-x-2">
          <span class="text-sm text-gray-700">{{ order.payment }} · <span :class="owesPayment(order) && 'font-semibold text-orange-700'">{{ order.paid ? 'Pago registrado' : order.status === 'cancelled' ? 'Sin pago' : 'Pago pendiente' }}</span></span>
          <span class="text-lg font-bold tabular-nums">${{ order.total.toLocaleString('es-AR') }}</span>
        </div>
        <p v-if="order.notes" class="mt-2 break-words text-sm text-gray-700"><span class="font-semibold">Nota:</span> {{ order.notes }}</p>
        <div v-if="cancelling === order.id && canCancel(order)" role="group" :aria-label="`Cancelar el pedido #${order.id}`" class="mt-3 rounded-xl bg-red-50 p-3" @keydown.esc="cancelling = null">
          <p class="text-sm font-semibold text-red-900">¿Cancelar el pedido #{{ order.id }}? No se puede deshacer.</p>
          <div class="mt-3 flex flex-wrap justify-between gap-2">
            <button :ref="focusButton" type="button" :disabled="busy !== null" class="min-h-11 rounded-xl border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50" @click="cancelling = null">No, volver</button>
            <button type="button" :disabled="busy !== null" class="min-h-11 rounded-xl bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50" @click="changeOrder(order, 'cancel')">Sí, cancelar</button>
          </div>
        </div>
        <div v-else-if="actionsFor(order).length" class="mt-4 flex flex-wrap gap-2">
          <button v-for="action in actionsFor(order)" :key="action.id" type="button" :disabled="busy !== null"
            :class="actionStyles[action.id] ?? actionStyles.primary"
            class="min-h-11 rounded-xl px-3 font-semibold disabled:opacity-50" @click="action.id === 'cancel' ? cancelling = order.id : changeOrder(order, action.id)">
            {{ action.label }}
          </button>
        </div>
      </li>
    </ul>
    <button v-if="showing === 'finished' && ordersStore.nextBefore" type="button" :disabled="loadingOlder"
      class="mt-4 min-h-12 w-full rounded-xl border border-gray-300 bg-white px-4 font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50" @click="loadOlder">
      {{ loadingOlder ? 'Cargando…' : 'Ver más viejos' }}
    </button>
    </template>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import api from '../../services/api';
import { isDemo } from '../../services/demoMode';
import OrderAlerts from '../../components/admin/OrderAlerts.vue';
import { alerts } from '../../services/orderAlerts';
import { useOrdersStore } from '../../stores/orders';
import { ClockIcon, ExclamationTriangleIcon } from '@heroicons/vue/24/outline';
import { formatPickup } from '../../services/pickup';
import { formatQuantity } from '../../services/productExtras';
import { isFinished, isLate, isSoon, isUncollected } from '../../services/orders';

// Los pedidos activos se ordenan por hora de retiro; los que no tienen horario, al final.
const pickupTime = order => order.pickup_at ? new Date(order.pickup_at).getTime() : Infinity;

function pickupInfo(order) {
  const when = `${formatPickup(order.pickup_at)} hs`;
  if (isLate(order)) return { text: `Atrasado · era para ${when}`, color: 'bg-red-100 text-red-900' };
  if (isUncollected(order)) return { text: `Sin retirar · era para ${when}`, color: 'bg-gray-100 text-gray-800' };
  if (isFinished(order)) return { text: `Retiro: ${when}`, color: 'bg-gray-100 text-gray-800' };
  return { text: `Retira ${when}`, color: isSoon(order) ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-800' };
}

const ordersStore = useOrdersStore();
const orders = computed(() => ordersStore.orders);
const isLoading = computed(() => !ordersStore.loaded);
const updates = computed(() => !ordersStore.resting ? 'Se actualiza solo'
  : alerts.status === 'on' ? 'En reposo · se actualiza cuando entra un pedido' : 'En reposo · se actualiza cada 10 minutos o al tocar');
const loadingOlder = ref(false);
async function loadOlder() {
  loadingOlder.value = true;
  actionError.value = '';
  try {
    await ordersStore.loadOlder();
  } catch {
    actionError.value = 'No se pudieron cargar los pedidos más viejos. Probá de nuevo.';
  } finally {
    loadingOlder.value = false;
  }
}
const busy = ref(null);
// Pedido que espera la confirmación para cancelarse.
const cancelling = ref(null);
const canCancel = order => !isFinished(order);
// Entregado sin cobrar: queda primero en Terminados para no olvidarlo.
const owesPayment = order => order.status === 'delivered' && !order.paid;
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
const showing = ref('active');
const notice = ref('');
const visibleOrders = computed(() => showing.value === 'active'
  ? sortedOrders.value.filter(order => !isFinished(order))
  : orders.value.filter(isFinished).sort((left, right) => owesPayment(right) - owesPayment(left) || right.id - left.id));
const tabs = computed(() => {
  return [
    { id: 'active', label: 'Activos', count: orders.value.filter(order => !isFinished(order)).length },
    { id: 'finished', label: 'Terminados', count: ordersStore.finishedTotal }
  ];
});
function show(tab) {
  showing.value = tab;
  notice.value = '';
  cancelling.value = null;
}

const actionStyles = {
  primary: 'min-h-12 w-full bg-primary-600 text-base text-white hover:bg-primary-700',
  pay: 'flex-1 border text-sm border-gray-300 text-gray-800 hover:bg-gray-50',
  cancel: 'ml-auto text-sm text-gray-600 hover:bg-red-50 hover:text-red-800'
};
const nextActions = {
  pending: { id: 'confirm', label: 'Confirmar' },
  confirmed: { id: 'ready', label: 'Marcar listo' },
  ready: { id: 'deliver', label: 'Marcar entregado' }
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
  notice.value = '';
  try {
    const { data } = await api.patch(`/orders/${order.id}`, { action });
    ordersStore.replace(data.data);
    if (['cancel', 'deliver'].includes(action)) ordersStore.finishedTotal++;
    if (action === 'cancel') cancelling.value = null;
    // Al terminar sale de Activos: se avisa dónde quedó.
    if (action === 'cancel') notice.value = `Pedido #${order.id} cancelado. Quedó en Terminados.`;
    if (action === 'deliver') notice.value = `Pedido #${order.id} entregado. Quedó en Terminados${order.paid ? '.' : ', con el pago pendiente.'}`;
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
