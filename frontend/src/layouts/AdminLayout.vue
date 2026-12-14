<template>
  <div class="min-h-[100dvh] bg-gray-50 text-gray-900 md:flex md:h-[100dvh]">
    <aside class="hidden w-56 shrink-0 flex-col border-r border-gray-200 bg-white md:flex">
      <p class="px-5 py-5 text-lg font-bold tracking-tight">Almacen Montt</p>
      <nav aria-label="Panel" class="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
        <router-link v-for="link in navigation" :key="link.to" :to="link.to" exact-active-class="bg-primary-50 text-primary-600" class="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-gray-100">
          {{ link.label }}
          <span v-if="link.to === '/admin/orders' && ordersStore.pendingCount" class="ml-1 rounded-full bg-amber-400 px-1.5 text-xs font-bold text-amber-950">{{ ordersStore.pendingCount }}</span>
        </router-link>
        <router-link to="/" class="rounded-lg px-3 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-100">Ver tienda</router-link>
      </nav>
      <button v-if="!isDemo" type="button" class="m-3 min-h-11 rounded-lg px-3 text-left text-sm font-semibold text-gray-700 hover:bg-gray-100" @click="logout">Cerrar sesión</button>
    </aside>

    <div class="min-w-0 flex-1 md:flex md:flex-col">
      <header class="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-gray-200 bg-white px-3 sm:px-6">
        <router-link to="/admin" class="inline-flex min-h-11 min-w-11 items-center text-base font-bold md:hidden">Panel</router-link>
        <span class="hidden min-w-0 truncate text-sm font-medium text-gray-700 md:block">{{ authStore.user?.name }}</span>
        <div class="flex items-center gap-2 md:hidden">
          <router-link to="/admin/products" class="rounded-lg bg-primary-50 px-3 py-3 text-sm font-semibold text-primary-600">Productos</router-link>
          <router-link v-if="savesOrders" to="/admin/orders" class="rounded-lg px-2 py-3 text-sm font-semibold text-primary-700">Pedidos<span v-if="ordersStore.pendingCount" class="ml-1 rounded-full bg-amber-400 px-1.5 text-xs font-bold text-amber-950">{{ ordersStore.pendingCount }}</span></router-link>
          <details ref="mobileMenu" class="relative">
            <summary class="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-lg border border-gray-300 [&::-webkit-details-marker]:hidden">
              <Bars3Icon class="h-5 w-5" aria-hidden="true" />
              <span class="sr-only">Menú del panel</span>
            </summary>
            <nav aria-label="Panel" class="absolute right-0 top-full mt-2 grid w-48 gap-1 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
              <router-link v-for="link in navigation" :key="link.to" :to="link.to" exact-active-class="bg-primary-50 text-primary-600" class="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-gray-100" @click="mobileMenu.open = false">
                {{ link.label }}
          <span v-if="link.to === '/admin/orders' && ordersStore.pendingCount" class="ml-1 rounded-full bg-amber-400 px-1.5 text-xs font-bold text-amber-950">{{ ordersStore.pendingCount }}</span>
              </router-link>
              <router-link to="/" class="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-gray-100" @click="mobileMenu.open = false">Ver tienda</router-link>
              <button v-if="!isDemo" type="button" class="min-h-11 rounded-lg px-3 text-left text-sm font-semibold hover:bg-gray-100" @click="logout">Cerrar sesión</button>
            </nav>
          </details>
        </div>
      </header>
      <main class="flex-1 p-3 sm:p-6 md:overflow-y-auto">
        <p v-if="logoutError" role="alert" class="mb-3 text-sm text-red-700">{{ logoutError }}</p>
        <p v-if="isDemo" class="mb-3 text-xs font-semibold text-primary-700">Demo · datos de prueba</p>
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import { canManageUsers } from '../services/roles';
import { computed, onMounted, onUnmounted, ref, watchEffect } from 'vue';
import { useOrdersStore } from '../stores/orders';
import { useRouter } from 'vue-router';
import { Bars3Icon } from '@heroicons/vue/24/outline';
import { useAuthStore } from '../stores/auth';
import { isDemo } from '../services/demoMode';
import { savesOrders } from '../services/amplifyMode';

const router = useRouter();
const ordersStore = useOrdersStore();
const baseTitle = document.title;
onMounted(() => { if (savesOrders) ordersStore.start(); });
onUnmounted(() => { if (savesOrders) ordersStore.stop(); document.title = baseTitle; });
watchEffect(() => {
  if (!savesOrders) return;
  const count = ordersStore.pendingCount;
  document.title = `${count ? `(${count}) ` : ''}Panel · Almacen Montt`;
});
const authStore = useAuthStore();
const mobileMenu = ref(null);
const logoutError = ref('');

const navigation = computed(() => [
  { to: '/admin', label: 'Inicio' },
  { to: '/admin/products', label: 'Productos' },
  ...(savesOrders ? [{ to: '/admin/orders', label: 'Pedidos' }] : []),
  ...(!isDemo ? [
  { to: '/admin/categories', label: 'Categorías' },
  { to: '/admin/brands', label: 'Marcas' },
  { to: '/admin/suppliers', label: 'Proveedores' },
  ...(canManageUsers(authStore.user?.role) ? [{ to: '/admin/users', label: 'Usuarios' }] : []),
  { to: '/admin/settings', label: 'Configuración' }
  ] : [])
]);

async function logout() {
  try {
    await authStore.logout();
    router.push('/login');
  } catch {
    logoutError.value = 'No se pudo cerrar la sesión. Probá de nuevo.';
  }
}
</script>
