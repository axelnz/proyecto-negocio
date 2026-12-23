<template>
  <div class="relative">
    <div ref="track" class="flex aspect-[5/4] max-h-96 snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-[2rem] border border-gray-100 bg-white shadow-xl [scrollbar-width:none] sm:rounded-[3rem] md:aspect-square [&::-webkit-scrollbar]:hidden"
      tabindex="0" :aria-label="images.length > 1 ? `Fotos de ${name}, ${images.length} en total` : undefined" @scroll.passive="onScroll"
      @keydown.right.prevent="go(current + 1)" @keydown.left.prevent="go(current - 1)">
      <div v-for="(image, index) in images" :key="index" class="grid w-full shrink-0 snap-center place-items-center p-4">
        <img :src="image.url" :alt="index === 0 ? name : `${name}, foto ${index + 1}`" :loading="index ? 'lazy' : 'eager'" draggable="false"
          class="h-full min-h-0 w-full select-none object-contain" />
      </div>
      <div v-if="!images.length" class="grid w-full place-items-center">
        <PhotoIcon class="h-11 w-11 text-gray-400" aria-hidden="true" />
      </div>
    </div>

    <template v-if="images.length > 1">
      <button type="button" :disabled="current === 0" aria-label="Foto anterior"
        class="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-gray-800 shadow md:grid disabled:opacity-0"
        @click="go(current - 1)"><ChevronLeftIcon class="h-5 w-5" aria-hidden="true" /></button>
      <button type="button" :disabled="current === images.length - 1" aria-label="Foto siguiente"
        class="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-gray-800 shadow md:grid disabled:opacity-0"
        @click="go(current + 1)"><ChevronRightIcon class="h-5 w-5" aria-hidden="true" /></button>
      <div class="mt-1 flex justify-center">
        <button v-for="(image, index) in images" :key="index" type="button" :aria-label="`Ver foto ${index + 1}`" :aria-current="index === current"
          class="grid h-11 w-11 place-items-center" @click="go(index)">
          <span class="block h-2 rounded-full transition-all duration-200" :class="index === current ? 'w-5 bg-primary-600' : 'w-2 bg-gray-300'"></span>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { ChevronLeftIcon, ChevronRightIcon, PhotoIcon } from '@heroicons/vue/24/outline';

// Carrusel del detalle: se desliza con el dedo (scroll con imán), sin zoom. En compu, flechas y puntitos.
defineProps({
  images: { type: Array, default: () => [] },
  name: { type: String, default: '' }
});

defineExpose({ go });

const track = ref(null);
const current = ref(0);

function onScroll() {
  const element = track.value;
  current.value = Math.round(element.scrollLeft / element.clientWidth);
}
function go(index) {
  const element = track.value;
  const target = Math.max(0, Math.min(index, element.children.length - 1));
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollTo({ left: target * element.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
}
</script>
