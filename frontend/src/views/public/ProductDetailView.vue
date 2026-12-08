<template>
  <section class="mx-auto max-w-4xl">
    <router-link to="/" class="mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary-600 hover:underline">
      <ArrowLeftIcon class="h-4 w-4" aria-hidden="true" /> Productos
    </router-link>

    <p v-if="isLoading" role="status" class="py-10 text-gray-600">Cargando producto…</p>

    <div v-else-if="product" class="grid items-start gap-5 md:grid-cols-2 md:gap-10">
      <div class="grid aspect-[5/4] max-h-96 place-items-center overflow-hidden rounded-[2rem] border border-gray-100 bg-white shadow-xl sm:rounded-[3rem] p-4 md:aspect-square">
        <img v-if="product.images?.[0]?.url" :src="product.images[0].url" :alt="product.name" class="h-full min-h-0 w-full object-contain" />
        <PhotoIcon v-else class="h-11 w-11 text-gray-400" aria-hidden="true" />
      </div>

      <div class="min-w-0 space-y-4">
        <div class="space-y-1.5">
          <p v-if="product.brand_name || product.category_name" class="text-sm font-medium text-gray-600">{{ [product.category_name, product.brand_name].filter(Boolean).join(' · ') }}</p>
          <h1 class="break-words text-3xl font-black italic tracking-tighter sm:text-5xl">{{ product.name }}</h1>
          <p class="text-2xl font-bold tabular-nums">${{ Number(product.price).toLocaleString('es-AR') }}</p>
          <p v-if="product.stock_actual <= 0" class="text-sm font-semibold text-gray-600">Agotado</p>
          <p v-else-if="String(settings.show_exact_stock) === 'true'" class="text-sm text-gray-600">Disponibles: {{ product.stock_actual }}</p>
          <p v-if="product.custom_label || product.en_promocion" class="inline-block rounded-md bg-primary-100 px-2 py-1 text-xs font-semibold text-primary-600">{{ product.custom_label || 'Oferta' }}</p>
        </div>

        <button v-if="product.stock_actual > 0"
          type="button"
          :disabled="cartStore.getItemQuantity(product.id) >= product.stock_actual"
          class="min-h-12 w-full rounded-2xl bg-primary-600 px-4 text-base font-semibold text-white hover:bg-primary-700 disabled:bg-primary-50 disabled:text-primary-600"
          @click="cartStore.addItem(product)"
        >
          {{ cartStore.getItemQuantity(product.id) >= product.stock_actual ? `${cartStore.getItemQuantity(product.id)} en carrito` : 'Agregar al carrito' }}
        </button>
        <a v-else-if="settings.whatsapp_number" :href="consultationLink" target="_blank" rel="noopener noreferrer" class="flex min-h-12 items-center justify-center rounded-xl border border-gray-300 px-4 font-semibold text-primary-600 hover:bg-gray-100">Consultar por WhatsApp</a>
        <p v-if="product.full_description || product.short_description" class="whitespace-pre-line break-words text-base leading-relaxed text-gray-700">{{ product.full_description || product.short_description }}</p>
      </div>
    </div>

    <p v-else role="status" class="py-10 text-gray-600">{{ errorMessage }}</p>
  </section>
</template>

<script setup>
import { computed, inject, ref, watch, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { ArrowLeftIcon, PhotoIcon } from '@heroicons/vue/24/outline';
import axios from 'axios';
import { API_URL } from '../../services/api';
import { useCartStore } from '../../stores/cart';

const route = useRoute();
const settings = inject('storeSettings');
const cartStore = useCartStore();
const product = ref(null);
const isLoading = ref(true);
const errorMessage = ref('');

watchEffect(() => {
  document.title = product.value ? `${product.value.name} | ${settings.business_name}` : settings.business_name;
});

const consultationLink = computed(() => {
  const text = encodeURIComponent(`Hola, quisiera consultar por ${product.value.name}.`);
  return `https://wa.me/${settings.whatsapp_number}?text=${text}`;
});

watch(() => route.params.id, async (id, previousId, onCleanup) => {
  if (!id) return;

  const request = new AbortController();
  onCleanup(() => request.abort());
  isLoading.value = true;
  product.value = null;

  try {
    const { data } = await axios.get(`${API_URL}/public/products/${id}`, { signal: request.signal });
    if (request.signal.aborted) return;
    product.value = data.data;
    cartStore.refreshProducts([product.value]);
  } catch (error) {
    if (request.signal.aborted) return;
    errorMessage.value = error.response?.status === 404 ? 'Producto no disponible.' : 'No pudimos cargar el producto.';
  } finally {
    if (!request.signal.aborted) isLoading.value = false;
  }
}, { immediate: true });
</script>
