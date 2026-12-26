<template>
  <section v-if="settings.order_tracking && route.name === 'home' && ordersToShow.length" aria-label="Tu pedido"
    class="mx-auto mt-4 w-full max-w-7xl space-y-3 px-4 sm:px-6 lg:px-8">
    <article v-for="order in ordersToShow.slice(0, MAX_CARDS)" :key="order.token" class="rounded-3xl p-4 shadow-lg ring-1 ring-black/5 sm:flex sm:items-center sm:gap-5 sm:p-5" :class="orderMessage(order.status).tone">
      <div class="flex min-w-0 flex-1 items-center gap-3" role="status">
        <component :is="orderMessage(order.status).icon" class="h-10 w-10 shrink-0" aria-hidden="true" />
        <div class="min-w-0">
          <p class="text-sm font-semibold">Pedido #{{ order.id }}</p>
          <h2 class="text-xl font-black leading-tight tracking-tight">{{ orderMessage(order.status).title }}</h2>
          <p v-if="order.status === 'cancelled'" class="mt-0.5 text-base">{{ orderMessage(order.status).text }}</p>
          <p v-else-if="order.pickup_at" class="mt-0.5 text-base">Retirás {{ formatPickup(order.pickup_at) }} hs</p>
        </div>
      </div>
      <div class="mt-3 flex gap-2 sm:mt-0">
        <router-link :to="{ name: 'order-tracking', params: { token: order.token } }"
          class="flex min-h-12 flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-white px-5 text-base font-bold text-gray-900 ring-1 ring-black/10 hover:bg-gray-50">Ver mi pedido</router-link>
        <button v-if="order.status === 'cancelled'" type="button" class="min-h-12 flex-1 rounded-xl bg-red-700 px-5 text-base font-bold text-white hover:bg-red-800" @click="markSeen(order.token)">Entendido</button>
      </div>
    </article>
    <router-link v-if="ordersToShow.length > MAX_CARDS" :to="{ name: 'my-orders' }" class="flex min-h-12 items-center justify-center text-base font-bold text-primary-700 underline">Ver todos mis pedidos</router-link>
  </section>
</template>

<script setup>
import { inject, onMounted, onUnmounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { orderMessage } from '../../services/orderStatus';
import { formatPickup } from '../../services/pickup';
import { markSeen, ordersToShow, refreshOrders } from '../../services/trackedOrders';

const MAX_CARDS = 2;
const TICK_MS = 60000;
const IDLE_AFTER_MS = 10 * 60000;

const route = useRoute();
const settings = inject('storeSettings');
let timer;
let lastTouch = Date.now();

// La página del pedido se actualiza por su cuenta.
function refresh() {
  if (settings.order_tracking && !document.hidden && route.name !== 'order-tracking') refreshOrders();
}
function onTouch() {
  const wasIdle = Date.now() - lastTouch > IDLE_AFTER_MS;
  lastTouch = Date.now();
  if (wasIdle) refresh();
}
function onVisible() {
  lastTouch = Date.now();
  refresh();
}

watch(() => [route.name, settings.order_tracking], refresh, { immediate: true });
onMounted(() => {
  timer = setInterval(() => { if (Date.now() - lastTouch <= IDLE_AFTER_MS) refresh(); }, TICK_MS);
  window.addEventListener('pointerdown', onTouch, { passive: true });
  document.addEventListener('visibilitychange', onVisible);
});
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener('pointerdown', onTouch);
  document.removeEventListener('visibilitychange', onVisible);
});
</script>
