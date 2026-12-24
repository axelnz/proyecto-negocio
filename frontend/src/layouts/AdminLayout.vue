<template>
  <div class="min-h-[100dvh] bg-gray-50 text-gray-900 md:flex md:h-[100dvh]">
    <aside class="hidden w-56 shrink-0 flex-col border-r border-gray-200 bg-white md:flex">
      <router-link to="/" title="Ver tienda" class="mx-3 my-3 flex min-h-11 items-center rounded-lg px-2 text-lg font-bold tracking-tight hover:bg-gray-100">Almacen Montt</router-link>
      <nav aria-label="Panel" class="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
        <router-link v-for="link in navigation" :key="link.to" :to="link.to" exact-active-class="bg-primary-50 text-primary-700" class="flex items-center gap-2.5 rounded-lg px-3 py-3 text-sm font-semibold hover:bg-gray-100">
          <component :is="link.icon" class="h-5 w-5" aria-hidden="true" />
          {{ link.label }}
          <span v-if="link.to === '/admin/orders' && ordersStore.pendingCount" class="ml-1 rounded-full bg-amber-400 px-1.5 text-xs font-bold text-amber-950">{{ ordersStore.pendingCount }}</span>
        </router-link>
        <router-link to="/" class="rounded-lg px-3 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-100">Ver tienda</router-link>
      </nav>
      <button v-if="!isDemo" type="button" class="m-3 min-h-11 rounded-lg px-3 text-left text-sm font-semibold text-gray-700 hover:bg-gray-100" @click="logout">Cerrar sesión</button>
    </aside>

    <div class="min-w-0 flex-1 md:flex md:flex-col">
      <header class="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b border-gray-200 bg-white px-3 sm:px-6">
        <router-link v-if="isHome" to="/" title="Ver tienda" class="-ml-1 inline-flex min-h-11 items-center rounded-lg px-2 text-base font-bold hover:bg-gray-100 md:hidden">Almacen Montt</router-link>
        <router-link v-else to="/admin" class="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-base font-semibold text-primary-700 hover:bg-primary-50 md:hidden">
          <ArrowLeftIcon class="h-5 w-5" aria-hidden="true" /> Inicio
        </router-link>
        <span class="hidden min-w-0 truncate text-sm font-medium text-gray-700 md:block">{{ authStore.user?.name }}</span>
        <router-link v-if="!isHome && route.name !== 'shop-orders' && ordersStore.pendingCount" to="/admin/orders"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-amber-100 px-3 text-sm font-semibold text-amber-900 hover:bg-amber-200 md:hidden">
          <ClipboardDocumentListIcon class="h-5 w-5" aria-hidden="true" />
          {{ ordersStore.pendingCount }} por confirmar
        </router-link>
      </header>
      <main class="flex-1 p-3 sm:p-6 md:overflow-y-auto">
        <p v-if="logoutError" role="alert" class="mb-3 text-sm text-red-700">{{ logoutError }}</p>
        <div v-if="isDemo" class="mb-3 flex flex-wrap items-center gap-x-3 text-xs font-semibold text-primary-700">
          <p>Demo · datos de prueba</p>
          <button v-if="!confirmingReset" type="button" class="min-h-11 underline" @click="confirmingReset = true">Reiniciar demo</button>
          <div v-else role="group" aria-label="Reiniciar demo" class="flex flex-wrap items-center gap-x-3 text-gray-800">
            <span class="w-full">¿Borrar lo que cargaste en este dispositivo?</span>
            <button type="button" class="min-h-11 text-red-700 underline" @click="resetDemo">Sí, reiniciar</button>
            <button type="button" class="min-h-11 underline" @click="confirmingReset = false">No</button>
          </div>
        </div>
        <router-view />
        <div v-if="isHome && !isDemo" class="mt-6 text-center md:hidden">
          <button type="button" class="min-h-11 rounded-lg px-4 text-sm font-semibold text-gray-700 hover:bg-gray-100" @click="logout">Cerrar sesión</button>
        </div>
      </main>
    </div>

    <dialog ref="exitDialog" aria-labelledby="exit-title" class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-5 text-gray-900 shadow-xl backdrop:bg-black/50" @close="exitPrompt.open = false">
      <h2 id="exit-title" class="text-lg font-bold">¿Salir del panel?</h2>
      <p class="mt-2 text-sm text-gray-700">Tu sesión sigue abierta. Podés volver cuando quieras.</p>
      <div class="mt-5 grid grid-cols-2 gap-2">
        <button type="button" autofocus class="min-h-12 rounded-xl border border-gray-300 px-3 text-sm font-semibold text-gray-800 hover:bg-gray-50" @click="exitPrompt.open = false">Cancelar</button>
        <button type="button" class="min-h-12 rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700" @click="leavePanel">Salir</button>
      </div>
    </dialog>
  </div>
</template>

<script setup>
import { adminSections } from '../services/adminNavigation';
import { computed, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue';
import { useOrdersStore } from '../stores/orders';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeftIcon, ClipboardDocumentListIcon } from '@heroicons/vue/24/outline';
import { useAuthStore } from '../stores/auth';
import { isDemo, resetDemo } from '../services/demoMode';
import { savesOrders } from '../services/amplifyMode';
import { exitPrompt, leavePanel } from '../services/adminBack';
import { catalogCache } from '../services/catalog';
import { checkAlerts } from '../services/orderAlerts';

const confirmingReset = ref(false);
const exitDialog = ref(null);
watch(() => exitPrompt.open, open => {
  const dialog = exitDialog.value;
  if (open && !dialog.open) dialog.showModal();
  else if (!open && dialog.open) dialog.close();
});

const router = useRouter();
const route = useRoute();
const isHome = computed(() => route.name === 'admin-dashboard');
const ordersStore = useOrdersStore();
const baseTitle = document.title;
// Permite instalar el panel (no la tienda) en la pantalla de inicio: en iPhone los avisos lo necesitan.
const manifest = document.createElement('link');
manifest.rel = 'manifest';
manifest.href = `${import.meta.env.BASE_URL}${isDemo ? 'panel-demo' : 'panel'}.webmanifest`;
document.head.append(manifest);

onMounted(() => {
  catalogCache.at = 0;
  if (!savesOrders) return;
  ordersStore.start();
  checkAlerts();
});
onUnmounted(() => {
  if (savesOrders) ordersStore.stop();
  // También al salir: el panel pudo cambiar productos después de entrar.
  catalogCache.at = 0;
  manifest.remove();
  document.title = baseTitle;
});
watchEffect(() => {
  if (!savesOrders) return;
  const count = ordersStore.pendingCount;
  document.title = `${count ? `(${count}) ` : ''}Panel · Almacen Montt`;
});
const authStore = useAuthStore();
const logoutError = ref('');

const navigation = computed(() => adminSections(authStore.user?.role));

async function logout() {
  try {
    await authStore.logout();
    router.push('/login');
  } catch {
    logoutError.value = 'No se pudo cerrar la sesión. Probá de nuevo.';
  }
}
</script>
