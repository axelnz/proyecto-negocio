<template>
  <img v-if="url" :src="url" alt="" decoding="async" class="h-full min-h-0 w-full object-contain" />
  <span v-else ref="placeholder" class="grid h-full w-full place-items-center">
    <PhotoIcon class="h-8 w-8" :class="product.photo_version ? 'text-gray-200' : 'text-gray-400'" aria-hidden="true" />
  </span>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { PhotoIcon } from '@heroicons/vue/24/outline';
import { catalogPhoto } from '../../services/catalogPhotos';

const props = defineProps({ product: { type: Object, required: true } });
const url = ref('');
const placeholder = ref(null);
let observer;

onMounted(() => {
  if (!props.product.photo_version) return;
  // Se pide un poco antes de que la tarjeta entre en pantalla.
  observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    try {
      url.value = await catalogPhoto(props.product) ?? '';
    } catch {
      if (placeholder.value) setTimeout(() => placeholder.value && observer.observe(placeholder.value), 5000);
    }
  }, { rootMargin: '400px 0px' });
  observer.observe(placeholder.value);
});
onUnmounted(() => observer?.disconnect());
</script>
