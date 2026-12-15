<template>
  <dialog ref="dialog" aria-labelledby="delete-product-title" class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-5 text-gray-900 shadow-xl backdrop:bg-black/50"
    @cancel="busy && $event.preventDefault()" @close="$emit('close')">
    <h2 id="delete-product-title" class="break-words text-lg font-bold leading-snug">¿Eliminar "{{ product?.name }}"?</h2>
    <p class="mt-2 text-sm text-gray-700">No se puede deshacer. Los pedidos que ya lo incluyen no cambian.</p>
    <p class="mt-2 text-sm text-gray-700">Si es solo por un tiempo, editalo y destildá "Mostrar en la tienda".</p>
    <p v-if="error" role="alert" class="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{{ error }}</p>
    <div class="mt-5 grid grid-cols-2 gap-2">
      <button type="button" autofocus :disabled="busy" class="min-h-12 rounded-xl border border-gray-300 px-3 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50" @click="dialog.close()">No, volver</button>
      <button type="button" :disabled="busy" class="min-h-12 rounded-xl bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50" @click="remove">{{ busy ? 'Eliminando…' : 'Sí, eliminar' }}</button>
    </div>
  </dialog>
</template>

<script setup>
import { useBackCloses } from '../../services/adminBack';
import { ref, watch } from 'vue';
import api from '../../services/api';

// Se abre cuando recibe un producto.
const props = defineProps({ product: { type: Object, default: null } });
const emit = defineEmits(['close', 'deleted']);

const dialog = ref(null);
const busy = ref(false);
const error = ref('');
useBackCloses(() => Boolean(props.product), () => dialog.value?.close());

watch(() => props.product, product => {
  if (!product) return;
  error.value = '';
  dialog.value.showModal();
}, { flush: 'post' });

async function remove() {
  const { id } = props.product;
  busy.value = true;
  error.value = '';
  try {
    await api.delete(`/products/${id}`);
    emit('deleted', id);
    dialog.value.close();
  } catch (problem) {
    error.value = problem.response?.data?.error || 'No se pudo eliminar el producto. Probá de nuevo.';
  } finally {
    busy.value = false;
  }
}
</script>
