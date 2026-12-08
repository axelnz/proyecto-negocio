<template>
  <div class="flex min-h-screen flex-col bg-[#f8f7f3] text-stone-900">
    <header class="sticky top-0 z-20 border-b border-stone-200 bg-[#f8f7f3]">
      <nav aria-label="Tienda" class="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        <router-link to="/" class="flex min-w-0 items-center gap-2.5 rounded-lg">
          <span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#dce8cf] text-[#214432]">
            <BuildingStorefrontIcon class="h-5 w-5" aria-hidden="true" />
          </span>
          <span class="truncate text-base font-bold tracking-tight sm:text-lg">{{ settings.business_name }}</span>
        </router-link>
        <div class="flex shrink-0 items-center gap-2">
          <router-link v-if="authStore.isAuthenticated" to="/admin" class="rounded-lg px-2 py-3 text-sm font-semibold">Panel</router-link>
          <button
            type="button"
            :aria-label="cartStore.totalCount ? `Carrito, ${cartStore.totalCount} unidades` : 'Carrito'"
            class="flex min-h-11 items-center gap-2 rounded-xl bg-[#214432] px-3 text-sm font-semibold text-white hover:bg-[#163426]"
            @click="isCartOpen = true"
          >
            <ShoppingBagIcon class="h-5 w-5" aria-hidden="true" />
            <span class="hidden sm:inline">Carrito</span>
            <span v-if="cartStore.totalCount" aria-hidden="true" class="rounded-full bg-[#dce8cf] px-1.5 text-xs leading-5 text-[#173727]">{{ cartStore.totalCount }}</span>
          </button>
        </div>
      </nav>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-3 py-3 sm:px-6 sm:py-5">
      <router-view />
    </main>

    <span class="sr-only" role="status">{{ cartStore.totalCount }} unidades en el carrito</span>
    <CartOverlay :is-open="isCartOpen" @close="isCartOpen = false" />
  </div>
</template>

<script setup>
import { onMounted, provide, reactive, ref } from 'vue';
import { BuildingStorefrontIcon, ShoppingBagIcon } from '@heroicons/vue/24/outline';
import axios from 'axios';
import CartOverlay from '../components/public/CartOverlay.vue';
import { API_URL } from '../services/api';
import { useAuthStore } from '../stores/auth';
import { useCartStore } from '../stores/cart';

const authStore = useAuthStore();
const cartStore = useCartStore();
const isCartOpen = ref(false);
const settings = reactive({ business_name: 'Almacén Mont', whatsapp_number: '', show_exact_stock: false });
provide('storeSettings', settings);

onMounted(async () => {
  try {
    const { data } = await axios.get(`${API_URL}/public/settings`);
    settings.business_name = data.data?.business_name || settings.business_name;
    settings.show_exact_stock = data.data?.show_exact_stock;
    const phone = String(data.data?.whatsapp_number ?? '').replace(/\D/g, '');
    if (/^[1-9]\d{7,14}$/.test(phone) && phone !== '5491100000000') settings.whatsapp_number = phone;
  } catch (error) {
    console.error('No se pudo cargar la configuración de la tienda:', error);
  }
});
</script>
