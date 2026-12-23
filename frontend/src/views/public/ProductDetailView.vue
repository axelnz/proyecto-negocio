<template>
  <section class="mx-auto max-w-4xl">
    <router-link to="/" class="mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary-600 hover:underline">
      <ArrowLeftIcon class="h-4 w-4" aria-hidden="true" /> Productos
    </router-link>

    <p v-if="isLoading" role="status" class="py-10 text-gray-600">Cargando producto…</p>

    <div v-else-if="product" class="grid items-start gap-5 md:grid-cols-2 md:gap-10">
      <div ref="photoArea" class="scroll-mt-20">
        <PhotoCarousel ref="carousel" :images="images" :name="optionPhoto ? `${product.name}, ${optionPhoto.option}` : product.name" />
        <p class="sr-only" aria-live="polite">{{ optionPhoto ? `Foto de ${optionPhoto.option}` : '' }}</p>
      </div>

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
          <legend class="mb-2 text-base font-semibold">
            {{ maxOptions > 1 ? `Elegí hasta ${maxOptions} sabores` : 'Elegí el sabor' }}
            <span v-if="maxOptions > 1" class="ml-1 text-sm font-normal text-gray-600" aria-live="polite">{{ selectedOptions.length }} de {{ maxOptions }}</span>
          </legend>
          <div class="flex flex-wrap gap-2">
            <label v-for="option in options" :key="option"
              class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border-2 bg-white px-4 has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-gray-50 has-[:disabled]:text-gray-500 text-sm font-semibold text-gray-800 has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50 has-[:checked]:text-primary-800 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-600/40"
              :class="optionError ? 'border-red-400' : 'border-gray-300'">
              <input :type="maxOptions > 1 ? 'checkbox' : 'radio'" name="product-option" :value="option" class="sr-only"
                :checked="selectedOptions.includes(option)" :disabled="maxOptions > 1 && isFull && !selectedOptions.includes(option)" @change="toggleOption(option)" />
              <CheckIcon v-if="maxOptions > 1 && selectedOptions.includes(option)" class="-ml-1 h-4 w-4" aria-hidden="true" />
              {{ option }}
              <span v-if="maxOptions === 1 && cartStore.getItemQuantity(lineKey(product.id, option))" class="rounded-full bg-green-700 px-1.5 text-xs font-bold leading-5 text-white">
                <span class="sr-only">, en el carrito: </span>{{ cartStore.getItemQuantity(lineKey(product.id, option)) }}
              </span>
            </label>
          </div>
          <p v-if="optionError" id="option-error" role="alert" class="mt-2 flex items-start gap-1.5 text-sm font-medium text-red-700">
            <ExclamationCircleIcon class="mt-px h-5 w-5 shrink-0" aria-hidden="true" /> {{ maxOptions > 1 ? 'Elegí al menos un sabor para agregarlo al carrito.' : 'Elegí un sabor para agregarlo al carrito.' }}
          </p>
          <p v-else-if="maxOptions > 1 && isFull" class="mt-2 text-sm text-gray-600">Llegaste al máximo. Para cambiar un sabor, tocá uno elegido.</p>
        </fieldset>

        <CartStepper v-if="isAvailable(product)" :key="selectedKey" :product="product" :options="selectedOptions"
          :requires-option="options.length > 0" large @missing-option="showOptionError" />
        <div v-if="maxOptions > 1 && cartLines.length" class="rounded-xl bg-green-50 px-3 py-2.5 text-sm text-green-900">
          <p class="font-semibold">Ya en tu carrito</p>
          <ul class="mt-1 space-y-0.5">
            <li v-for="line in cartLines" :key="line.key" class="break-words">{{ line.quantity }} × {{ line.option }}</li>
          </ul>
        </div>
        <a v-if="!isAvailable(product) && settings.whatsapp_number" :href="consultationLink" target="_blank" rel="noopener noreferrer" class="flex min-h-12 items-center justify-center rounded-xl border border-gray-300 px-4 font-semibold text-primary-600 hover:bg-gray-100">Consultar por WhatsApp</a>
        <p v-if="product.full_description || product.short_description" class="whitespace-pre-line break-words text-base leading-relaxed text-gray-700">{{ product.full_description || product.short_description }}</p>
      </div>
    </div>

    <p v-else role="status" class="py-10 text-gray-600">{{ errorMessage }}</p>
  </section>
</template>

<script setup>
import { computed, inject, nextTick, ref, watch, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { ArrowLeftIcon, CheckIcon, ExclamationCircleIcon } from '@heroicons/vue/24/outline';
import api from '../../services/api';
import { lineKey, useCartStore } from '../../stores/cart';
import { discountOf, formatPrice, maxOptionsOf, optionLabel, optionsOf, sortOptions, unitOf } from '../../services/productExtras';
import { isAvailable, isLowStock } from '../../services/stock';
import CartStepper from '../../components/public/CartStepper.vue';
import PhotoCarousel from '../../components/public/PhotoCarousel.vue';

const route = useRoute();
const settings = inject('storeSettings');
const cartStore = useCartStore();
const product = ref(null);
const isLoading = ref(true);
const errorMessage = ref('');
const selectedOptions = ref([]);
const optionError = ref(false);
const optionsField = ref(null);
// Foto del último sabor tocado. Va primera en el carrusel; las del producto quedan atrás.
const optionPhoto = ref(null);
const optionPhotos = new Map();
const photoArea = ref(null);
const carousel = ref(null);
const images = computed(() => [...(optionPhoto.value ? [{ url: optionPhoto.value.url }] : []), ...(product.value?.images ?? [])]);
const options = computed(() => optionsOf(product.value));
const maxOptions = computed(() => maxOptionsOf(product.value));
const isFull = computed(() => selectedOptions.value.length >= maxOptions.value);
const selectedKey = computed(() => optionLabel(sortOptions(product.value, selectedOptions.value)));
const cartLines = computed(() => cartStore.items.filter(item => item.id === product.value?.id && item.option));
const discount = computed(() => discountOf(product.value));

function toggleOption(option) {
  optionError.value = false;
  const chosen = selectedOptions.value;
  if (maxOptions.value === 1) selectedOptions.value = [option];
  else if (chosen.includes(option)) selectedOptions.value = chosen.filter(entry => entry !== option);
  else if (!isFull.value) selectedOptions.value = [...chosen, option];
  showOptionPhoto(selectedOptions.value.at(-1));
}

async function showOptionPhoto(option) {
  if (!product.value.photo_options?.includes(option)) {
    optionPhoto.value = null;
    return;
  }
  const { id } = product.value;
  try {
    if (!optionPhotos.has(option)) {
      const { data } = await api.get(`/public/products/${id}/option-photo/${encodeURIComponent(option)}`);
      if (product.value?.id !== id) return;
      optionPhotos.set(option, data.data);
    }
  } catch {
    // Sin la foto igual se puede comprar: queda la del producto.
    if (product.value?.id === id && selectedOptions.value.at(-1) === option) optionPhoto.value = null;
    return;
  }
  // Mientras cargaba pudo haber tocado otro sabor.
  if (selectedOptions.value.at(-1) !== option) return;
  optionPhoto.value = { option, url: optionPhotos.get(option) };
  await nextTick();
  carousel.value?.go(0);
  // Solo sube si la foto quedó tapada; si ya se ve, la pantalla no se mueve.
  const area = photoArea.value?.getBoundingClientRect();
  if (area && area.top + area.height / 2 < 72) {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    photoArea.value.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  }
}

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
  selectedOptions.value = [];
  optionError.value = false;
  optionPhoto.value = null;
  optionPhotos.clear();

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
