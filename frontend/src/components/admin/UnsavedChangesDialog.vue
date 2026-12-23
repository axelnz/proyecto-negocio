<template>
  <dialog ref="dialog" aria-labelledby="unsaved-title" class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-5 text-gray-900 shadow-xl backdrop:bg-black/50" @close="!dialog.open && answer(false)">
    <h2 id="unsaved-title" class="text-lg font-bold">¿Salir sin guardar?</h2>
    <p class="mt-2 text-sm text-gray-700">Vas a perder los cambios que hiciste en este producto.</p>
    <div class="mt-5 grid grid-cols-2 gap-2">
      <button type="button" autofocus class="min-h-12 rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700" @click="answer(false)">Seguir editando</button>
      <button type="button" class="min-h-12 rounded-xl border border-gray-300 px-3 text-sm font-semibold text-red-700 hover:bg-red-50" @click="answer(true)">Salir sin guardar</button>
    </div>
  </dialog>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

const props = defineProps({ hasChanges: { type: Function, required: true } });

const dialog = ref(null);
let resolve = null;
// El botón atrás del panel puede dar varios pasos seguidos: se pregunta una sola vez.
let confirmed = false;

function answer(leave) {
  const pending = resolve;
  resolve = null;
  if (dialog.value?.open) dialog.value.close();
  pending?.(leave);
}

onBeforeRouteLeave(async () => {
  if (confirmed || !props.hasChanges()) return;
  answer(false);
  const leave = await new Promise(done => { resolve = done; dialog.value.showModal(); });
  confirmed = leave;
  return leave;
});

// Recargar o cerrar la pestaña: el aviso lo muestra el navegador.
function warnOnClose(event) {
  if (!confirmed && props.hasChanges()) event.preventDefault();
}
onMounted(() => window.addEventListener('beforeunload', warnOnClose));
onBeforeUnmount(() => { window.removeEventListener('beforeunload', warnOnClose); answer(false); });
</script>
