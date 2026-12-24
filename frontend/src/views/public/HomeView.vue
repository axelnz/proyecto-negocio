<template>
  <section aria-labelledby="catalog-title">
    <h1 id="catalog-title" class="sr-only">Productos</h1>
    <div class="rounded-[1.75rem] border border-gray-100 bg-white p-3 shadow-xl sm:rounded-[2.5rem] sm:p-4">
      <div class="relative w-full max-w-sm">
        <MagnifyingGlassIcon aria-hidden="true" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
        <input v-model="catalogView.query" type="search" enterkeyhint="search" aria-label="Buscar productos" placeholder="Buscar productos" class="h-11 w-full rounded-2xl border border-gray-200 bg-gray-50 pl-9 pr-3 text-base font-medium placeholder:text-gray-500 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-500 sm:h-10 sm:text-sm" />
      </div>

      <CategoryChips v-model="catalogView.category" :categories="categories" :offers-count="offersCount" />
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
          <CatalogPhoto :key="product.photo_version" :product="product" />
          <span v-if="cardBadge(product)"
            class="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-lg bg-white px-1.5 py-1 text-xs font-semibold text-gray-800">
            {{ cardBadge(product) }}
          </span>
        </router-link>

        <div class="flex flex-1 flex-col gap-2 p-2.5 sm:p-4">
          <h2 class="text-sm font-black italic leading-snug sm:text-lg">
            <router-link :to="{ name: 'product-detail', params: { id: product.id } }" class="break-words hover:underline">{{ product.name }}</router-link>
          </h2>
          <p v-if="isLowStock(product)" class="text-xs font-semibold text-orange-700">Últimas unidades</p>
          <p class="mt-auto flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
            <span class="text-base font-black tracking-tight sm:text-xl">{{ formatPrice(product.price) }}</span>
            <span v-if="unitOf(product) === 'litro'" class="text-xs font-semibold text-gray-600 sm:text-sm">por litro</span>
            <s v-if="discountOf(product)" class="text-xs text-gray-500 sm:text-sm"><span class="sr-only">Antes </span>{{ formatPrice(discountOf(product).previous) }}</s>
          </p>

          <router-link v-if="isAvailable(product) && optionsOf(product).length" :to="{ name: 'product-detail', params: { id: product.id } }"
            class="flex min-h-12 items-center justify-center gap-1.5 rounded-xl px-2 text-center text-sm font-semibold text-white"
            :class="cartStore.productQuantity(product.id) ? 'bg-green-700 hover:bg-green-800' : 'bg-primary-600 hover:bg-primary-700'">
            <template v-if="cartStore.productQuantity(product.id)"><CheckIcon class="h-4 w-4 shrink-0" aria-hidden="true" /> {{ cartStore.productQuantity(product.id) }} en carrito</template>
            <template v-else>{{ maxOptionsOf(product) > 1 ? 'Elegir sabores' : 'Elegir sabor' }}</template>
          </router-link>
          <CartStepper v-else-if="isAvailable(product)" :product="product" />
          <a v-else-if="settings.whatsapp_number" :href="consultationLink(product)" target="_blank" rel="noopener noreferrer" class="flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-2 text-sm font-semibold text-primary-600 hover:bg-gray-100">Consultar</a>
        </div>
      </article>
    </div>

    <div v-else class="py-12 text-center text-sm text-gray-600">
      <template v-if="products.length">
        <p role="status" class="break-words">{{ catalogView.query.trim() ? `No encontramos "${catalogView.query.trim()}"${catalogView.category === null ? '' : ' en esta categoría'}.` : 'No hay productos en esta categoría.' }}</p>
        <button type="button" class="mt-2 min-h-11 rounded-lg px-3 font-semibold text-primary-700 underline" @click="showAll">Ver todos los productos</button>
      </template>
      <p v-else>Todavía no hay productos.</p>
    </div>
  </section>
</template>

<script setup>
import { computed, inject, onMounted, ref, watchEffect } from 'vue';
import { CheckIcon, MagnifyingGlassIcon } from '@heroicons/vue/24/outline';
import CartStepper from '../../components/public/CartStepper.vue';
import CatalogPhoto from '../../components/public/CatalogPhoto.vue';
import CategoryChips from '../../components/public/CategoryChips.vue';
import { CATALOG_FRESH_MS, catalogCache, catalogView, OFFERS } from '../../services/catalog';
import { forgetOldPhotos } from '../../services/catalogPhotos';
import { matchesSearch } from '../../services/search';
import api from '../../services/api';
import { demoUrl, isDemo } from '../../services/demoMode';
import { useCartStore } from '../../stores/cart';
import { isAvailable, isLowStock } from '../../services/stock';
import { cardBadge, discountOf, formatPrice, maxOptionsOf, optionsOf, unitOf } from '../../services/productExtras';

const products = ref([]);
const categories = ref([]);
const isLoading = ref(true);
const loadError = ref(false);
const settings = inject('storeSettings');
const cartStore = useCartStore();

watchEffect(() => { document.title = settings.business_name; });

const offersCount = computed(() => products.value.filter(product => product.en_promocion).length);

const visibleProducts = computed(() => {
  const { query, category: selected } = catalogView;
  const categoryName = categories.value.find(category => category.id === selected)?.name;
  return products.value
    .filter(product => matchesSearch(query, product.name, product.category_name, product.brand_name) &&
      (selected === null || (selected === OFFERS && product.en_promocion) || product.category_id === selected ||
        (categoryName && product.category_name === categoryName)))
    .sort((first, second) => Number(isAvailable(second)) - Number(isAvailable(first)) ||
      Number(Boolean(second.destacado)) - Number(Boolean(first.destacado)));
});

function showAll() {
  catalogView.query = '';
  catalogView.category = null;
}

function consultationLink(product) {
  const text = encodeURIComponent(`Hola, quisiera consultar por ${product.name}.`);
  return `https://wa.me/${settings.whatsapp_number}?text=${text}`;
}

async function fetchData() {
  isLoading.value = true;
  loadError.value = false;
  try {
    if (Date.now() - catalogCache.at > CATALOG_FRESH_MS) {
      const [productResponse, categoryResponse] = await Promise.all([
        api.get('/public/products'),
        api.get('/public/categories')
      ]);
      Object.assign(catalogCache, { at: Date.now(), products: productResponse.data.data, categories: categoryResponse.data.data });
      forgetOldPhotos(catalogCache.products).catch(() => {});
    }
    products.value = catalogCache.products;
    categories.value = catalogCache.categories;
    // Si la categoría recordada ya no existe, vuelve a Todas.
    const { category } = catalogView;
    const exists = category === OFFERS ? offersCount.value > 0 : categories.value.some(({ id }) => id === category);
    if (category !== null && !exists) catalogView.category = null;
    cartStore.refreshProducts(products.value, true);
  } catch (error) {
    loadError.value = true;
  } finally {
    isLoading.value = false;
  }
}

onMounted(fetchData);
</script>
