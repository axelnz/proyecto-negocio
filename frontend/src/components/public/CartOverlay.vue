<template>
  <dialog
    ref="cartDialog"
    aria-labelledby="cart-title"
    class="store-cart fixed inset-auto bottom-0 right-0 m-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-stone-900 sm:top-0 sm:h-[100dvh] sm:max-h-none sm:max-w-md sm:rounded-none"
    @click.self="cartDialog.close()"
    @close="emit('close')"
  >
    <section class="flex max-h-[92dvh] min-h-0 flex-col sm:h-full sm:max-h-none">
      <header class="flex shrink-0 items-center justify-between gap-3 border-b border-stone-200 px-4 py-3 sm:px-6">
        <h2 id="cart-title" class="text-xl font-bold tracking-tight">Tu carrito</h2>
        <button type="button" aria-label="Cerrar carrito" autofocus class="grid h-11 w-11 place-items-center rounded-lg hover:bg-stone-100" @click="cartDialog.close()">
          <XMarkIcon class="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <div v-if="cartStore.items.length" class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6">
        <ul class="divide-y divide-stone-200">
          <li v-for="item in cartStore.items" :key="item.id" class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
            <div class="min-w-0 flex-1 basis-28">
              <p class="break-words text-sm font-semibold">{{ item.name }}</p>
              <p class="text-sm tabular-nums text-stone-700">${{ (item.price * item.quantity).toLocaleString('es-AR') }}</p>
              <p v-if="item.availableStock === 0" class="mt-1 text-xs text-red-700">Agotado</p>
              <p v-else-if="item.availableStock != null && item.quantity > item.availableStock" class="mt-1 text-xs text-red-700">Disponibles: {{ item.availableStock }}</p>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" :aria-label="item.quantity === 1 ? `Quitar ${item.name}` : `Restar una unidad de ${item.name}`"
                class="grid h-11 w-11 place-items-center rounded-lg border border-stone-300 hover:bg-stone-100"
                @click="cartStore.updateQuantity(item.id, -1)">
                <MinusIcon class="h-4 w-4" aria-hidden="true" />
              </button>
              <span class="min-w-5 text-center text-sm tabular-nums">{{ item.quantity }}</span>
              <button type="button" :aria-label="`Sumar una unidad de ${item.name}`"
                :disabled="item.availableStock == null || item.quantity >= item.availableStock"
                class="grid h-11 w-11 place-items-center rounded-lg border border-stone-300 hover:bg-stone-100 disabled:bg-stone-100 disabled:text-stone-400"
                @click="cartStore.updateQuantity(item.id, 1)">
                <PlusIcon class="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        </ul>

        <fieldset class="border-t border-stone-200 pb-4 pt-3">
          <legend class="float-left mb-2 w-full text-sm font-semibold">Forma de pago</legend>
          <div class="clear-both grid gap-2">
            <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-stone-300 px-3 text-sm has-[:checked]:border-[#214432] has-[:checked]:bg-[#edf0e8]">
              <input v-model="paymentMethod" name="payment" type="radio" value="Transferencia" class="h-4 w-4 accent-[#214432]" />
              Transferencia
            </label>
            <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-stone-300 px-3 text-sm has-[:checked]:border-[#214432] has-[:checked]:bg-[#edf0e8]">
              <input v-model="paymentMethod" name="payment" type="radio" value="Efectivo" class="h-4 w-4 accent-[#214432]" />
              Efectivo al retirar
            </label>
          </div>
        </fieldset>

        <details class="mb-3 border-t border-stone-200">
          <summary class="min-h-11 cursor-pointer py-3 text-sm font-semibold text-[#214432]">Nota del pedido</summary>
          <textarea v-model="cartStore.observations" aria-label="Nota del pedido" rows="2" maxlength="300" class="w-full resize-y rounded-lg border border-stone-300 bg-white px-3 py-2 text-base"></textarea>
        </details>
      </div>

      <div v-else class="px-4 py-8 text-center sm:px-6">
        <p class="text-sm text-stone-600">Tu carrito está vacío.</p>
        <button type="button" class="mt-2 min-h-11 px-2 text-sm font-semibold text-[#214432] underline" @click="cartDialog.close()">Ver productos</button>
      </div>

      <div v-if="cartStore.items.length" class="shrink-0 space-y-2 border-t border-stone-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
        <div class="flex flex-wrap items-baseline justify-between gap-x-2">
          <span class="text-sm font-medium">Total</span>
          <span class="text-xl font-bold tabular-nums">${{ cartStore.totalAmount.toLocaleString('es-AR') }}</span>
        </div>
        <p v-if="blockingMessage" role="status" class="text-sm text-stone-700">{{ blockingMessage }}</p>
        <a v-if="paymentMethod && !blockingMessage" :href="whatsappLink" target="_blank" rel="noopener noreferrer"
          class="flex min-h-12 items-center justify-center rounded-xl bg-[#214432] px-3 text-center text-sm font-semibold text-white hover:bg-[#163426]">
          Continuar a WhatsApp
        </a>
        <button v-else type="button" disabled class="min-h-12 w-full rounded-xl bg-stone-100 px-3 text-sm font-semibold text-stone-600">
          {{ paymentMethod ? 'Continuar a WhatsApp' : 'Elegí cómo pagar' }}
        </button>
      </div>
    </section>
  </dialog>
</template>

<script setup>
import { computed, inject, ref, watch } from 'vue';
import { MinusIcon, PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline';
import { useCartStore } from '../../stores/cart';

const props = defineProps({ isOpen: Boolean });
const emit = defineEmits(['close']);
const cartStore = useCartStore();
const settings = inject('storeSettings');
const cartDialog = ref(null);
const paymentMethod = ref('');

const blockingMessage = computed(() => {
  if (cartStore.items.some(item => item.availableStock == null)) return 'Volvé al catálogo para actualizar el stock.';
  if (cartStore.items.some(item => item.quantity > item.availableStock)) return 'Revisá las cantidades disponibles.';
  if (!settings.whatsapp_number) return 'WhatsApp de la tienda no disponible.';
  return '';
});

const whatsappLink = computed(() => {
  const lines = cartStore.items.map(item => `• ${item.quantity} × ${item.name}`);
  const message = [
    `Hola, quiero hacer un pedido en ${settings.business_name}.`,
    '',
    ...lines,
    '',
    `Total: $${cartStore.totalAmount.toLocaleString('es-AR')}`,
    `Forma de pago: ${paymentMethod.value}`
  ];
  if (cartStore.observations.trim()) message.push(`Notas: ${cartStore.observations.trim()}`);
  return `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(message.join('\n'))}`;
});

watch(() => props.isOpen, isOpen => {
  if (isOpen && !cartDialog.value.open) cartDialog.value.showModal();
  if (!isOpen && cartDialog.value.open) cartDialog.value.close();
}, { flush: 'post' });
</script>

<style>
.store-cart::backdrop {
  background: rgb(18 29 22 / 55%);
}
html:has(.store-cart[open]) {
  overflow: hidden;
}
</style>
