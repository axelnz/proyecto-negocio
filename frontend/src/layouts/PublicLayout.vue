<template>
  <div class="flex min-h-screen flex-col bg-slate-50 text-gray-900">
    <header class="sticky top-0 z-20 bg-primary-600 shadow-2xl">
      <nav aria-label="Tienda" class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6 lg:px-8">
        <router-link to="/" :aria-label="settings.business_name" class="min-w-0 overflow-hidden rounded-md py-0.5 pe-2 text-lg font-black uppercase italic leading-tight tracking-tighter text-white focus-visible:outline-white min-[360px]:text-xl sm:text-2xl">
          <span aria-hidden="true"><span class="inline-block">{{ storeName[0] }}</span><span class="inline-block text-primary-200">{{ storeName.slice(1).join(' ') }}</span></span>
        </router-link>
        <div class="flex shrink-0 items-center gap-2.5 sm:gap-4">
          <router-link v-if="isDemo || authStore.isAuthenticated" to="/admin" class="inline-flex min-h-11 items-center rounded-lg bg-black/10 px-2.5 text-sm font-semibold text-white hover:bg-black/20">Panel</router-link>
          <router-link v-if="settings.order_tracking && myOrder" :to="myOrder.to"
            class="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-3 text-sm font-bold" :class="myOrder.ready ? 'bg-green-700 text-white ring-2 ring-white' : 'bg-white text-primary-700 hover:bg-primary-50'">{{ myOrder.label }}</router-link>
          <button
            type="button"
            :aria-label="cartStore.totalCount ? `Carrito, ${cartStore.totalCount} unidades` : 'Carrito'"
            class="relative grid h-11 w-11 place-items-center rounded-xl border-b-4 border-primary-100 bg-white text-primary-600 shadow-xl transition hover:bg-primary-50 focus-visible:outline-white sm:h-12 sm:w-12 sm:rounded-2xl"
            @click="isCartOpen = true"
          >
            <ShoppingBagIcon class="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            <span v-if="cartStore.totalCount" aria-hidden="true" class="absolute -right-1 -top-1 rounded-full border border-white bg-secondary-600 px-1.5 text-xs font-bold leading-5 text-white">{{ cartStore.totalCount }}</span>
          </button>
        </div>
      </nav>
    </header>
    <MyOrderCards />

    <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-4 sm:px-6 sm:py-7 lg:px-8">
      <p v-if="isDemo" class="mb-3 text-xs font-semibold text-primary-700">Demo · datos de prueba</p>
      <router-view />
    </main>

    <span class="sr-only" role="status">{{ cartStore.totalCount }} unidades en el carrito</span>
    <CartOverlay :is-open="isCartOpen" @close="isCartOpen = false" />
  </div>
</template>

<script setup>
import { computed, onMounted, provide, reactive, ref } from 'vue';
import { ShoppingBagIcon } from '@heroicons/vue/24/outline';
import CartOverlay from '../components/public/CartOverlay.vue';
import api from '../services/api';
import { isDemo } from '../services/demoMode';
import { useAuthStore } from '../stores/auth';
import { useCartStore } from '../stores/cart';
import MyOrderCards from '../components/public/MyOrderCards.vue';
import { openOrders, trackedOrders } from '../services/trackedOrders';

const authStore = useAuthStore();
const cartStore = useCartStore();
const isCartOpen = ref(false);
const settings = reactive({ business_name: 'Almacen Montt', whatsapp_number: '', pickup_details: '', opening_hours: null, order_tracking: false });
provide('storeSettings', settings);
// Con un solo pedido en curso va directo; con varios, a la lista.
const myOrder = computed(() => {
  if (!trackedOrders.value.length) return null;
  const single = openOrders.value.length === 1 ? openOrders.value[0] : trackedOrders.value.length === 1 ? trackedOrders.value[0] : null;
  return {
    to: single ? { name: 'order-tracking', params: { token: single.token } } : { name: 'my-orders' },
    label: single ? 'Mi pedido' : 'Mis pedidos',
    ready: openOrders.value.some(order => order.status === 'ready')
  };
});
const storeName = computed(() => settings.business_name.trim().split(/\s+/));

onMounted(async () => {
  try {
    const { data } = await api.get('/public/settings');
    settings.business_name = data.data?.business_name || settings.business_name;
    settings.payment_methods = data.data?.payment_methods;
    settings.opening_hours = data.data?.opening_hours ?? null;
    settings.order_tracking = Boolean(data.data?.order_tracking);
    settings.pickup_details = data.data?.pickup_details?.trim() ?? '';
    const phone = String(data.data?.whatsapp_number ?? '').replace(/\D/g, '');
    if (/^[1-9]\d{7,14}$/.test(phone) && phone !== '5491100000000') settings.whatsapp_number = phone;
  } catch (error) {
    console.error('No se pudo cargar la configuración de la tienda:', error);
  }
});
</script>
