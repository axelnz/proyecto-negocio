<template>
  <details class="settings-section group rounded-2xl border border-gray-200 bg-white" :open="open">
    <summary class="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 hover:bg-gray-50 sm:px-5 [&::-webkit-details-marker]:hidden">
      <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700">
        <component :is="icon" class="h-5 w-5" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block font-semibold text-gray-900">{{ title }}</span>
        <span class="block truncate text-sm text-gray-600">{{ summary }}</span>
      </span>
      <ChevronDownIcon class="chevron h-5 w-5 shrink-0 text-gray-500" aria-hidden="true" />
    </summary>
    <div class="space-y-4 border-t border-gray-100 px-4 pb-5 pt-4 sm:px-5">
      <slot />
    </div>
  </details>
</template>

<script setup>
import { ChevronDownIcon } from '@heroicons/vue/24/outline';

// Sección plegable de Configuración: título, qué se configura y el valor actual resumido.
defineProps({
  title: { type: String, required: true },
  summary: { type: String, default: '' },
  icon: { type: [Object, Function], required: true },
  open: { type: Boolean, default: false }
});
</script>

<style scoped>
.chevron { transition: transform 200ms ease; }
.settings-section[open] .chevron { transform: rotate(180deg); }
.settings-section[open] > div { animation: open-section 180ms ease; }
@keyframes open-section {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .chevron { transition: none; }
  .settings-section[open] > div { animation: none; }
}
</style>
