<template>
  <section aria-labelledby="catalog-title">
    <h1 id="catalog-title" class="sr-only">Productos</h1>
    <div class="relative w-full max-w-sm">
      <MagnifyingGlassIcon aria-hidden="true" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
      <input v-model="searchQuery" type="search" aria-label="Buscar productos" placeholder="Buscar productos" class="h-11 w-full rounded-full border border-stone-300 bg-white pl-9 pr-3 text-base placeholder:text-stone-500 focus:border-[#214432] focus:outline-none focus:ring-1 focus:ring-[#214432] sm:h-10 sm:text-sm" />
    </div>
    <p class="mt-2 text-xs text-stone-600 sm:text-sm">Lo que necesitás para tu casa, a un mensaje de distancia.</p>

    <nav v-if="categories.length" aria-label="Categorías" class="mt-3 flex gap-2 overflow-x-auto pb-2">
      <button
        v-for="category in [{ id: null, name: 'Todas' }, ...categories]"
        :key="category.id ?? 'all'"
        type="button"
        :aria-pressed="selectedCategory === category.id"
        :class="selectedCategory === category.id ? 'border-[#214432] bg-[#214432] text-white' : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'"
        class="min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold"
        @click="selectedCategory = category.id"
      >
        {{ category.name }}
      </button>
    </nav>

    <div v-if="isLoading" role="status" class="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-3 lg:grid-cols-4">
      <span class="sr-only">Cargando productos</span>
      <div v-for="index in 4" :key="index" aria-hidden="true" class="aspect-[3/4] animate-pulse rounded-2xl bg-stone-200 motion-reduce:animate-none"></div>
    </div>

    <div v-else-if="loadError" class="py-12 text-center">
      <p role="alert" class="text-stone-700">No pudimos cargar los productos.</p>
      <button type="button" class="mt-2 min-h-11 rounded-lg px-3 font-semibold text-[#214432] underline" @click="fetchData">Reintentar</button>
    </div>

    <div v-else-if="visibleProducts.length" class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      <article v-for="product in visibleProducts" :key="product.id" class="flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-white">
        <router-link
          :to="{ name: 'product-detail', params: { id: product.id } }"
          :aria-label="product.name"
          class="relative grid aspect-[5/4] place-items-center overflow-hidden rounded-t-2xl bg-[#efeee8] p-3"
        >
          <img v-if="product.images?.[0]?.url" :src="product.images[0].url" alt="" loading="lazy" decoding="async" class="h-full min-h-0 w-full object-contain" />
          <PhotoIcon v-else class="h-8 w-8 text-stone-400" aria-hidden="true" />
          <span v-if="product.stock_actual <= 0 || product.custom_label || product.en_promocion"
            class="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-md bg-white px-1.5 py-1 text-xs font-semibold text-stone-800">
            {{ product.stock_actual <= 0 ? 'Agotado' : product.custom_label || 'Oferta' }}
          </span>
        </router-link>

        <div class="flex flex-1 flex-col gap-2 p-2.5 sm:p-4">
          <h2 class="text-sm font-semibold leading-snug sm:text-base">
            <router-link :to="{ name: 'product-detail', params: { id: product.id } }" class="break-words hover:underline">{{ product.name }}</router-link>
          </h2>
          <p class="mt-auto text-base font-bold tabular-nums sm:text-lg">${{ Number(product.price).toLocaleString('es-AR') }}</p>

          <button
            v-if="product.stock_actual > 0"
            type="button"
            :disabled="cartStore.getItemQuantity(product.id) >= product.stock_actual"
            :aria-label="`Agregar ${product.name}`"
            class="flex min-h-11 w-full items-center justify-center gap-1 rounded-lg bg-[#214432] px-1.5 text-sm font-semibold text-white hover:bg-[#163426] disabled:bg-[#edf0e8] disabled:text-[#214432]"
            @click="cartStore.addItem(product)"
          >
            <PlusIcon v-if="cartStore.getItemQuantity(product.id) < product.stock_actual" class="h-4 w-4" aria-hidden="true" />
            {{ cartStore.getItemQuantity(product.id) ? `${cartStore.getItemQuantity(product.id)} en carrito` : 'Agregar' }}
          </button>
          <a v-else-if="settings.whatsapp_number" :href="consultationLink(product)" target="_blank" rel="noopener noreferrer" class="flex min-h-11 items-center justify-center rounded-lg border border-stone-300 px-2 text-sm font-semibold text-[#214432] hover:bg-stone-100">Consultar</a>
        </div>
      </article>
    </div>

    <p v-else class="py-12 text-center text-sm text-stone-600">{{ products.length ? 'Sin resultados.' : 'Todavía no hay productos.' }}</p>
  </section>
</template>

<script setup>
import { computed, inject, onMounted, ref, watchEffect } from 'vue';
import { MagnifyingGlassIcon, PhotoIcon, PlusIcon } from '@heroicons/vue/24/outline';
import axios from 'axios';
import { API_URL } from '../../services/api';
import { useCartStore } from '../../stores/cart';

const products = ref([]);
const categories = ref([]);
const isLoading = ref(true);
const loadError = ref(false);
const searchQuery = ref('');
const selectedCategory = ref(null);
const settings = inject('storeSettings');
const cartStore = useCartStore();

watchEffect(() => { document.title = settings.business_name; });

const visibleProducts = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase('es-AR');
  const categoryName = categories.value.find(category => category.id === selectedCategory.value)?.name;
  return products.value
    .filter(product => product.name.toLocaleLowerCase('es-AR').includes(query) &&
      (selectedCategory.value === null || product.category_id === selectedCategory.value ||
        (categoryName && product.category_name === categoryName)))
    .sort((first, second) => Number(second.stock_actual > 0) - Number(first.stock_actual > 0) ||
      Number(Boolean(second.destacado)) - Number(Boolean(first.destacado)));
});

function consultationLink(product) {
  const text = encodeURIComponent(`Hola, quisiera consultar por ${product.name}.`);
  return `https://wa.me/${settings.whatsapp_number}?text=${text}`;
}

async function fetchData() {
  isLoading.value = true;
  loadError.value = false;
  try {
    const [productResponse, categoryResponse] = await Promise.all([
      axios.get(`${API_URL}/public/products`),
      axios.get(`${API_URL}/public/categories`)
    ]);
    products.value = productResponse.data.data;
    categories.value = categoryResponse.data.data;
    cartStore.refreshProducts(products.value, true);
  } catch (error) {
    loadError.value = true;
  } finally {
    isLoading.value = false;
  }
}

onMounted(fetchData);
</script>
