<template>
  <dialog ref="dialog" aria-labelledby="preview-sheet-title"
    class="preview-sheet mx-auto mb-0 mt-auto w-full max-w-lg rounded-t-2xl bg-gray-50 p-0 text-gray-900 shadow-xl backdrop:bg-black/50"
    @click="$event.target === dialog && close()" @close="isOpen = dialog.open">
    <div class="px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
      <div class="mb-3 flex items-center justify-between gap-3">
        <h2 id="preview-sheet-title" class="text-base font-bold">Así lo ve el cliente</h2>
        <button type="button" aria-label="Cerrar vista previa" class="-mr-2 grid h-11 w-11 place-items-center rounded-lg text-gray-700 hover:bg-gray-200" @click="close">
          <XMarkIcon class="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      <slot />
    </div>
  </dialog>
</template>

<script setup>
import { ref } from 'vue';
import { XMarkIcon } from '@heroicons/vue/24/outline';
import { useBackCloses } from '../../services/adminBack';

// Panel que sube desde abajo. Se cierra con la X, tocando afuera, con Escape o con el botón atrás.
const dialog = ref(null);
const isOpen = ref(false);
useBackCloses(isOpen, close);

// No espera el evento "close": puede llegar tarde, con el panel ya abierto de nuevo.
function close() {
  dialog.value?.close();
  isOpen.value = false;
}

function open() {
  dialog.value.showModal();
  isOpen.value = true;
}
defineExpose({ open });
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .preview-sheet[open] {
    animation: sheet-up 220ms cubic-bezier(0.16, 1, 0.3, 1);
  }
}
@keyframes sheet-up {
  from { transform: translateY(100%); }
}
</style>
