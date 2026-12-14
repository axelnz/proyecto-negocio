<template>
  <section class="mx-auto max-w-3xl">
    <h1 class="mb-4 break-words text-2xl font-bold tracking-tight">{{ greeting }}</h1>

    <router-link v-if="savesOrders" to="/admin/orders"
      class="block rounded-2xl bg-primary-600 p-5 text-white transition-colors hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
      <span class="flex items-start justify-between gap-3">
        <ClipboardDocumentListIcon class="h-8 w-8" aria-hidden="true" />
        <span v-if="ordersStore.pendingCount" class="rounded-full bg-amber-400 px-2.5 py-1 text-sm font-bold text-amber-950">{{ ordersStore.pendingCount }} por confirmar</span>
      </span>
      <span class="mt-6 block text-2xl font-bold tracking-tight">Pedidos</span>
      <span class="mt-1 block text-sm text-primary-100">{{ ordersSummary }}</span>
      <span v-if="lateCount" class="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-red-100 px-2 py-1 text-sm font-semibold text-red-900">
        <ClockIcon class="h-4 w-4" aria-hidden="true" /> {{ lateCount }} {{ lateCount === 1 ? 'atrasado' : 'atrasados' }}
      </span>
    </router-link>

    <nav aria-label="Secciones del panel" class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
      <router-link v-for="tile in tiles" :key="tile.to" :to="tile.to"
        class="flex min-h-24 min-w-0 flex-col justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-3 font-semibold min-[360px]:p-4 transition-colors hover:border-primary-300 hover:bg-primary-50">
        <component :is="tile.icon" class="h-7 w-7 text-primary-600" aria-hidden="true" />
        <span class="break-words">{{ tile.label }}</span>
      </router-link>
    </nav>

    <h2 class="mb-2 mt-7 text-base font-bold">Estado de los productos</h2>
    <p v-if="error" role="alert" class="rounded-xl bg-red-50 p-3 text-sm text-red-800">{{ error }}</p>
    <ul v-else class="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <li v-for="row in productRows" :key="row.to">
        <router-link :to="row.to" class="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-sm font-medium hover:bg-gray-50">
          <span>{{ row.label }}</span>
          <span class="flex items-center gap-2">
            <span class="text-base font-bold tabular-nums" :class="row.alert && row.count ? 'text-orange-700' : 'text-gray-900'">{{ isLoading ? '…' : row.count }}</span>
            <ChevronRightIcon class="h-4 w-4 text-gray-500" aria-hidden="true" />
          </span>
        </router-link>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { BuildingStorefrontIcon, ChevronRightIcon, ClipboardDocumentListIcon, ClockIcon, PlusIcon } from '@heroicons/vue/24/outline';
import api from '../../services/api';
import { adminSections } from '../../services/adminNavigation';
import { savesOrders } from '../../services/amplifyMode';
import { isLate } from '../../services/orders';
import { useAuthStore } from '../../stores/auth';
import { useOrdersStore } from '../../stores/orders';

const authStore = useAuthStore();
// El layout mantiene los pedidos actualizados; acá solo se leen.
const ordersStore = useOrdersStore();

const greeting = computed(() => {
  const name = authStore.user?.name?.trim().split(/\s+/)[0] ?? '';
  return name && !name.includes('@') ? `Hola, ${name}` : 'Hola';
});

const lateCount = computed(() => ordersStore.orders.filter(isLate).length);
const ordersSummary = computed(() => {
  if (!ordersStore.loaded) return 'Cargando pedidos…';
  if (ordersStore.error) return ordersStore.error;
  const count = status => ordersStore.orders.filter(order => order.status === status).length;
  const parts = [
    count('confirmed') && `${count('confirmed')} en preparación`,
    count('ready') && `${count('ready')} para retirar`
  ].filter(Boolean);
  if (parts.length) return parts.join(' · ');
  return ordersStore.pendingCount ? 'Entrá para confirmar' : 'No hay pedidos activos';
});

const tiles = computed(() => {
  const sections = adminSections(authStore.user?.role).filter(section => !['/admin', '/admin/orders'].includes(section.to));
  const [products, ...others] = sections;
  return [products, { to: '/admin/products/new', label: 'Nuevo producto', icon: PlusIcon }, ...others, { to: '/', label: 'Ver tienda', icon: BuildingStorefrontIcon }];
});

const stats = ref({});
const isLoading = ref(true);
const error = ref('');
const productRows = computed(() => [
  { to: '/admin/products?filter=low-stock', label: 'Con stock bajo o agotados', count: stats.value.lowStockProducts ?? 0, alert: true },
  { to: '/admin/products?filter=promo', label: 'En oferta', count: stats.value.promotionProducts ?? 0 },
  { to: '/admin/products?filter=featured', label: 'Destacados', count: stats.value.featuredProducts ?? 0 }
]);

onMounted(async () => {
  try {
    const { data } = await api.get('/dashboard/stats');
    stats.value = data.data;
  } catch (problem) {
    error.value = problem.response?.data?.error || 'No se pudo cargar el resumen de productos.';
  } finally {
    isLoading.value = false;
  }
});
</script>
