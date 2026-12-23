<template>
  <section class="mx-auto max-w-4xl">
    <router-link to="/" class="mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary-600 hover:underline">
      <ArrowLeftIcon class="h-4 w-4" aria-hidden="true" /> Productos
    </router-link>

    <p v-if="isLoading" role="status" class="py-10 text-gray-600">Cargando producto…</p>

    <div v-else-if="product" class="grid items-start gap-5 md:grid-cols-2 md:gap-10">
      <PhotoCarousel :images="product.images ?? []" :name="product.name" />

      <div class="min-w-0 space-y-4">
        <div class="space-y-1.5">
          <p v-if="product.brand_name || product.category_name" class="text-sm font-medium text-gray-600">{{ [product.category_name, product.brand_name].filter(Boolean).join(' · ') }}</p>
          <h1 class="break-words text-3xl font-black italic tracking-tighter sm:text-5xl">{{ product.name }}</h1>
          <p class="flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
            <span class="text-2xl font-bold">{{ formatPrice(product.price) }}</span>
            <span v-if="unitOf(product) === 'litro'" class="text-base font-semibold text-gray-600">por litro</span>
            <template v-if="discount">
              <s class="text-lg text-gray-500"><span class="sr-only">Antes </span>{{ formatPrice(discount.previous) }}</s>
              <span class="rounded-md bg-red-50 px-2 py-0.5 text-sm font-bold text-red-700">−{{ discount.percent }}%</span>
            </template>
          </p>
          <p v-if="!isAvailable(product)" class="text-sm font-semibold text-gray-600">Agotado</p>
          <p v-else-if="isLowStock(product)" class="text-sm font-semibold text-orange-700">Últimas unidades</p>
          <p v-if="product.custom_label || product.en_promocion" class="inline-block rounded-md bg-primary-100 px-2 py-1 text-xs font-semibold text-primary-600">{{ product.custom_label || 'Oferta' }}</p>
        </div>

        <fieldset v-if="isAvailable(product) && options.length" ref="optionsField" class="scroll-mt-4" :aria-describedby="optionError ? 'option-error' : undefined">
          <legend class="mb-2 text-base font-semibold">Elegí el sabor</legend>
          <div class="flex flex-wrap gap-2">
            <label v-for="option in options" :key="option"
              class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border-2 bg-white px-4 text-sm font-semibold text-gray-800 has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50 has-[:checked]:text-primary-800 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-600/40"
              :class="optionError ? 'border-red-400' : 'border-gray-300'">
              <input v-model="selectedOption" type="radio" name="product-option" :value="option" class="sr-only" @change="optionError = false" />
              {{ option }}
              <span v-if="cartStore.getItemQuantity(lineKey(product.id, option))" class="rounded-full bg-green-700 px-1.5 text-xs font-bold leading-5 text-white">
                <span class="sr-only">, en el carrito: </span>{{ cartStore.getItemQuantity(lineKey(product.id, option)) }}
              </span>
            </label>
          </div>
          <p v-if="optionError" id="option-error" role="alert" class="mt-2 flex items-start gap-1.5 text-sm font-medium text-red-700">
            <ExclamationCircleIcon class="mt-px h-5 w-5 shrink-0" aria-hidden="true" /> Elegí un sabor para agregarlo al carrito.
          </p>
        </fieldset>

        <CartStepper v-if="isAvailable(product)" :key="selectedOption ?? ''" :product="product" :option="selectedOption"
          :requires-option="options.length > 0" large @missing-option="showOptionError" />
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
import { ArrowLeftIcon, ExclamationCircleIcon } from '@heroicons/vue/24/outline';
import api from '../../services/api';
import { lineKey, useCartStore } from '../../stores/cart';
import { discountOf, formatPrice, optionsOf, unitOf } from '../../services/productExtras';
import { isAvailable, isLowStock } from '../../services/stock';
import CartStepper from '../../components/public/CartStepper.vue';
import PhotoCarousel from '../../components/public/PhotoCarousel.vue';

const route = useRoute();
const settings = inject('storeSettings');
const cartStore = useCartStore();
const product = ref(null);
const isLoading = ref(true);
const errorMessage = ref('');
const selectedOption = ref(null);
const optionError = ref(false);
const optionsField = ref(null);
const options = computed(() => optionsOf(product.value));
const discount = computed(() => discountOf(product.value));

function showOptionError() {
  optionError.value = true;
  optionsField.value?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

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
  selectedOption.value = null;
  optionError.value = false;

  try {
    const { data } = await api.get(`/public/products/${id}`, { signal: request.signal });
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
