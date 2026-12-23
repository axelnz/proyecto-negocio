<template>
  <div class="flex w-44 min-w-0 flex-col rounded-3xl border border-gray-200 bg-white" :class="{ 'opacity-60': hidden }">
    <div class="relative grid aspect-[5/4] place-items-center overflow-hidden rounded-t-3xl bg-gray-50 p-3">
      <img v-if="photo" :src="photo" alt="" class="h-full min-h-0 w-full object-contain" />
      <PhotoIcon v-else class="h-8 w-8 text-gray-400" aria-hidden="true" />
      <span v-if="badge" class="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-lg bg-white px-1.5 py-1 text-xs font-semibold text-gray-800">{{ badge }}</span>
    </div>
    <div class="flex flex-1 flex-col gap-2 p-2.5">
      <p class="break-words text-sm font-black italic leading-snug">{{ product.name || 'Nombre del producto' }}</p>
      <p v-if="isLowStock(product)" class="text-xs font-semibold text-orange-700">Últimas unidades</p>
      <p class="mt-auto flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
        <span class="text-base font-black tracking-tight">{{ formatPrice(product.price || 0) }}</span>
        <span v-if="unitOf(product) === 'litro'" class="text-xs font-semibold text-gray-600">por litro</span>
        <s v-if="discount" class="text-xs text-gray-500"><span class="sr-only">Antes </span>{{ formatPrice(discount.previous) }}</s>
      </p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { PhotoIcon } from '@heroicons/vue/24/outline';
import { cardBadge, discountOf, formatPrice, unitOf } from '../../services/productExtras';
import { isLowStock } from '../../services/stock';

// Muestra la tarjeta del catálogo (views/public/HomeView.vue) con lo que se está editando.
const props = defineProps({
  product: { type: Object, required: true },
  photo: { type: String, default: '' },
  hidden: { type: Boolean, default: false }
});
const badge = computed(() => cardBadge(props.product));
const discount = computed(() => discountOf(props.product));
</script>
