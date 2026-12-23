<template>
  <label class="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-1">
    <span class="min-w-0">
      <span class="block text-sm font-semibold">{{ label }}</span>
      <span :id="hintId" class="block text-sm text-gray-600"><slot /></span>
    </span>
    <span class="relative inline-flex shrink-0">
      <input v-model="model" type="checkbox" role="switch" :aria-label="label" :aria-describedby="hintId" class="peer sr-only" />
      <span aria-hidden="true" class="h-7 w-12 rounded-full bg-gray-400 transition-colors peer-checked:bg-primary-600 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-600 peer-focus-visible:ring-offset-2"></span>
      <span aria-hidden="true" class="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5 motion-reduce:transition-none"></span>
    </span>
  </label>
</template>

<script setup>
import { computed } from 'vue';

// Interruptor con una línea que explica qué cambia al prenderlo.
const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true }
});
const model = defineModel({ type: Boolean, required: true });
const hintId = computed(() => `${props.id}-hint`);
</script>
