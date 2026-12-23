<template>
  <span ref="root" class="inline-flex" @pointerenter="onEnter" @pointerleave="onLeave" @keydown.esc="close">
    <button type="button" :aria-label="`Qué es ${label}`" :aria-expanded="isOpen" :aria-controls="id"
      class="-my-3 grid h-11 w-11 place-items-center rounded-full text-primary-700 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
      @click="pinned = !pinned">
      <InformationCircleIcon class="h-5 w-5" aria-hidden="true" />
    </button>
    <span v-show="isOpen" :id="id" role="tooltip"
      class="absolute left-0 top-full z-20 mt-1 w-full max-w-sm rounded-xl bg-gray-900 p-3 text-sm font-normal leading-snug text-white shadow-lg">
      <slot />
    </span>
  </span>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue';
import { InformationCircleIcon } from '@heroicons/vue/24/outline';

// El cuadro se ubica bajo el contenedor con position: relative más cercano (el renglón del título).
// Ayuda corta: en la compu se abre al pasar el mouse; en el celu, al tocar el ícono (y se cierra tocando afuera).
defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true }
});

const root = ref(null);
const hovering = ref(false);
const pinned = ref(false);
const isOpen = computed(() => hovering.value || pinned.value);

// Solo el mouse abre al pasar: en el celu el toque ya cuenta como clic.
function onEnter(event) { if (event.pointerType === 'mouse') hovering.value = true; }
function onLeave(event) { if (event.pointerType === 'mouse') hovering.value = false; }
function close() { hovering.value = false; pinned.value = false; }

function closeOutside(event) {
  if (!root.value?.contains(event.target)) pinned.value = false;
}

watch(pinned, value => {
  if (value) document.addEventListener('pointerdown', closeOutside);
  else document.removeEventListener('pointerdown', closeOutside);
});

onUnmounted(() => document.removeEventListener('pointerdown', closeOutside));
</script>
