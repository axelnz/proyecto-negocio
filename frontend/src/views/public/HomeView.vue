<template>
  <section aria-labelledby="catalog-title">
    <h1 id="catalog-title" class="sr-only">Productos</h1>
    <div class="rounded-[1.75rem] border border-gray-100 bg-white p-3 shadow-xl sm:rounded-[2.5rem] sm:p-4">
      <div class="relative w-full max-w-sm">
        <MagnifyingGlassIcon aria-hidden="true" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
        <input v-model="searchQuery" type="search" aria-label="Buscar productos" placeholder="Buscar productos" class="h-11 w-full rounded-2xl border border-gray-200 bg-gray-50 pl-9 pr-3 text-base font-medium placeholder:text-gray-500 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-500 sm:h-10 sm:text-sm" />
      </div>

      <nav v-if="categories.length" aria-label="Categorías" class="mt-2 flex gap-1.5 overflow-x-auto max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden sm:gap-2">
        <button
          v-for="category in [{ id: null, name: 'Todas' }, ...categories]"
          :key="category.id ?? 'all'"
          type="button"
          :aria-pressed="selectedCategory === category.id"
          :class="selectedCategory === category.id ? 'border-primary-600 bg-primary-600 text-white shadow-sm' : 'border-gray-100 bg-gray-50 text-gray-700 hover:bg-primary-50'"
          class="min-h-11 min-w-[2.75rem] shrink-0 rounded-2xl border px-1.5 text-xs font-bold uppercase tracking-wide sm:px-4"
          @click="selectedCategory = category.id"
        >
          {{ category.name }}
        </button>
      </nav>
    </div>

    <div v-if="isLoading" role="status" class="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-3 lg:grid-cols-4">
      <span class="sr-only">Cargando productos</span>
      <div v-for="index in 4" :key="index" aria-hidden="true" class="aspect-[3/4] animate-pulse rounded-2xl bg-gray-200 motion-reduce:animate-none"></div>
    </div>

    <div v-else-if="loadError" class="py-12 text-center">
      <p role="alert" class="text-gray-700">No pudimos cargar los productos.</p>
      <div class="mt-2 flex flex-wrap justify-center gap-2">
        <button type="button" class="min-h-11 rounded-lg px-3 font-semibold text-primary-600 underline" @click="fetchData">Reintentar</button>
        <a v-if="!isDemo" :href="demoUrl" class="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold text-primary-600 underline">Abrir demo</a>
      </div>
    </div>

    <div v-else-if="visibleProducts.length" class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      <article v-for="product in visibleProducts" :key="product.id" class="flex min-w-0 flex-col rounded-3xl border border-gray-100 bg-white shadow-lg sm:rounded-[2.5rem]">
        <router-link
          :to="{ name: 'product-detail', params: { id: product.id } }"
          :aria-label="product.name"
          class="relative grid aspect-[5/4] place-items-center overflow-hidden rounded-t-3xl bg-gray-50 sm:rounded-t-[2.5rem] p-3"
        >
          <img v-if="product.images?.[0]?.url" :src="product.images[0].url" alt="" loading="lazy" decoding="async" class="h-full min-h-0 w-full object-contain" />
          <PhotoIcon v-else class="h-8 w-8 text-gray-400" aria-hidden="true" />
          <span v-if="!isAvailable(product) || product.custom_label || product.en_promocion"
            class="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-lg bg-white px-1.5 py-1 text-xs font-semibold text-gray-800">
            {{ !isAvailable(product) ? 'Agotado' : product.custom_label || 'Oferta' }}
          </span>
        </router-link>

        <div class="flex flex-1 flex-col gap-2 p-2.5 sm:p-4">
          <h2 class="text-sm font-black italic leading-snug sm:text-lg">
            <router-link :to="{ name: 'product-detail', params: { id: product.id } }" class="break-words hover:underline">{{ product.name }}</router-link>
          </h2>
          <p v-if="isLowStock(product)" class="text-xs font-semibold text-orange-700">Últimas unidades</p>
          <p class="mt-auto text-base font-black tracking-tight tabular-nums sm:text-xl">${{ Number(product.price).toLocaleString('es-AR') }}</p>

          <button
            v-if="isAvailable(product)"
            type="button"
            :disabled="cartStore.getItemQuantity(product.id) >= cartLimit(product)"
            :aria-label="`Agregar ${product.name}`"
            class="flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-primary-600 px-1.5 text-sm font-semibold text-white hover:bg-primary-700 disabled:bg-primary-50 disabled:text-primary-600"
            @click="cartStore.addItem(product)"
          >
            <PlusIcon v-if="cartStore.getItemQuantity(product.id) < cartLimit(product)" class="h-4 w-4" aria-hidden="true" />
            {{ cartStore.getItemQuantity(product.id) ? `${cartStore.getItemQuantity(product.id)} en carrito` : 'Agregar' }}
          </button>
          <a v-else-if="settings.whatsapp_number" :href="consultationLink(product)" target="_blank" rel="noopener noreferrer" class="flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-2 text-sm font-semibold text-primary-600 hover:bg-gray-100">Consultar</a>
        </div>
      </article>
    </div>

    <p v-else class="py-12 text-center text-sm text-gray-600">{{ products.length ? 'Sin resultados.' : 'Todavía no hay productos.' }}</p>
  </section>
</template>

<script setup>
import { computed, inject, onMounted, ref, watchEffect } from 'vue';
import { MagnifyingGlassIcon, PhotoIcon, PlusIcon } from '@heroicons/vue/24/outline';
import api from '../../services/api';
import { demoUrl, isDemo } from '../../services/demoMode';
import { useCartStore } from '../../stores/cart';
import { cartLimit, isAvailable, isLowStock } from '../../services/stock';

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
    .sort((first, second) => Number(isAvailable(second)) - Number(isAvailable(first)) ||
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
      api.get('/public/products'),
      api.get('/public/categories')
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
