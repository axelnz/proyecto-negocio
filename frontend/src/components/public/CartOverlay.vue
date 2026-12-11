<template>
  <dialog
    ref="cartDialog"
    aria-labelledby="cart-title"
    class="store-cart fixed inset-auto bottom-0 right-0 m-0 h-fit max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-[2rem] bg-white p-0 text-gray-900 shadow-2xl sm:inset-y-0 sm:right-2 sm:my-auto sm:max-h-[90dvh] sm:max-w-md sm:rounded-[3rem]"
    @click.self="cartDialog.close()"
    @close="emit('close')"
  >
    <section class="flex max-h-[92dvh] min-h-0 flex-col sm:max-h-[90dvh]">
      <header class="flex shrink-0 items-center justify-between gap-3 border-b border-gray-50 bg-gray-50/20 px-5 py-4 sm:px-8 sm:py-8">
        <div>
          <h2 id="cart-title" class="text-2xl font-black uppercase italic tracking-tighter sm:text-3xl">Tu pedido</h2>
          <p class="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-primary-600">{{ cartStore.totalCount }} {{ cartStore.totalCount === 1 ? 'producto seleccionado' : 'productos seleccionados' }}</p>
        </div>
        <button type="button" aria-label="Cerrar carrito" autofocus class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gray-100 text-gray-500 transition hover:bg-primary-50 hover:text-primary-600 sm:h-12 sm:w-12" @click="cartDialog.close()">
          <XMarkIcon class="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <div v-if="savedOrder" class="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
        <div role="status">
          <h3 class="text-lg font-bold">{{ isDemo ? 'Pedido de prueba' : 'Pedido' }} #{{ savedOrder.id }}</h3>
          <p class="text-sm text-gray-700">Pendiente de confirmación</p>
        </div>
        <p class="whitespace-pre-line break-words text-sm text-gray-700">{{ pickupDetails }}</p>
        <p v-if="savedOrder.notify" class="text-sm text-gray-700">{{ isDemo ? 'El aviso por WhatsApp se simula desde el panel.' : 'Te avisamos por WhatsApp cuando esté listo.' }}</p>
        <p v-else-if="!isDemo && !settings.whatsapp_number" class="text-sm text-gray-700">Guardá el número de pedido para consultar con la tienda.</p>
        <details v-if="isDemo" class="rounded-xl border border-gray-200 p-3">
          <summary class="flex min-h-8 cursor-pointer items-center text-sm font-semibold text-primary-700">Ver mensaje de WhatsApp simulado</summary>
          <p class="mt-2 whitespace-pre-line break-words text-sm text-gray-700">{{ savedOrderMessage }}</p>
        </details>
        <a v-else-if="settings.whatsapp_number" :href="savedOrderWhatsApp" target="_blank" rel="noopener noreferrer" class="flex min-h-11 items-center justify-center rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700">Coordinar el retiro por WhatsApp</a>
        <router-link v-if="isDemo || authStore.isAuthenticated" :to="{ name: 'shop-orders' }" class="flex min-h-11 items-center justify-center rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700">Ver en el panel</router-link>
        <button type="button" class="min-h-11 px-2 text-sm font-semibold text-primary-700 underline" @click="cartDialog.close()">Seguir comprando</button>
      </div>

      <div v-else-if="cartStore.items.length" class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6">
        <ul class="divide-y divide-gray-200">
          <li v-for="item in cartStore.items" :key="item.id" class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
            <div class="min-w-0 flex-1 basis-28">
              <p class="break-words text-sm font-black italic">{{ item.name }}</p>
              <p class="text-sm tabular-nums text-gray-700">${{ (item.price * item.quantity).toLocaleString('es-AR') }}</p>
              <p v-if="item.availableStock === 0" class="mt-1 text-xs text-red-700">Agotado</p>
              <p v-else-if="item.availableStock != null && item.quantity > item.availableStock" class="mt-1 text-xs text-red-700">Disponibles: {{ item.availableStock }}</p>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" :aria-label="item.quantity === 1 ? `Quitar ${item.name}` : `Restar una unidad de ${item.name}`"
                class="grid h-11 w-11 place-items-center rounded-lg border border-gray-300 hover:bg-gray-100"
                @click="cartStore.updateQuantity(item.id, -1)">
                <MinusIcon class="h-4 w-4" aria-hidden="true" />
              </button>
              <span class="min-w-5 text-center text-sm tabular-nums">{{ item.quantity }}</span>
              <button type="button" :aria-label="`Sumar una unidad de ${item.name}`"
                :disabled="item.availableStock == null || item.quantity >= item.availableStock"
                class="grid h-11 w-11 place-items-center rounded-lg border border-gray-300 hover:bg-gray-100 disabled:bg-gray-100 disabled:text-gray-400"
                @click="cartStore.updateQuantity(item.id, 1)">
                <PlusIcon class="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        </ul>

        <div v-if="savesOrders" class="mt-2 grid gap-3 border-t border-gray-200 py-3 text-sm font-semibold">
          <label>
            {{ isDemo ? 'Nombre de prueba' : 'Nombre para el retiro' }} <span class="font-normal text-gray-600">(opcional)</span>
            <input v-model="customer" type="text" maxlength="60" :placeholder="isDemo ? 'Cliente de prueba' : ''" class="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3 text-base font-normal" />
          </label>
          <label>
            WhatsApp para avisarte <span class="font-normal text-gray-600">(opcional)</span>
            <input v-model="customerWhatsapp" type="tel" :autocomplete="isDemo ? 'off' : 'tel'" maxlength="30" placeholder="+54 9 11 …" class="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3 text-base font-normal" />
          </label>
        </div>

        <fieldset class="border-t border-gray-200 pb-4 pt-3">
          <legend class="float-left mb-2 w-full text-sm font-semibold">Forma de pago</legend>
          <div class="clear-both grid gap-2">
            <label v-if="acceptedPayments.includes('transferencia')" class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-gray-300 px-3 text-sm has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50">
              <input v-model="paymentMethod" name="payment" type="radio" value="Transferencia" class="h-4 w-4 accent-primary-600" />
              Transferencia
            </label>
            <label v-if="acceptedPayments.includes('efectivo')" class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-gray-300 px-3 text-sm has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50">
              <input v-model="paymentMethod" name="payment" type="radio" value="Efectivo" class="h-4 w-4 accent-primary-600" />
              Efectivo al retirar
            </label>
          </div>
        </fieldset>

        <details class="mb-3 border-t border-gray-200">
          <summary class="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary-600">Nota del pedido</summary>
          <textarea v-model="cartStore.observations" aria-label="Nota del pedido" rows="2" maxlength="300" class="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-base"></textarea>
        </details>
      </div>

      <div v-else class="grid min-h-[min(48dvh,22rem)] place-items-center px-4 py-8 text-center sm:min-h-[min(68dvh,28rem)] sm:px-6">
        <div>
          <div aria-hidden="true" class="mb-4 text-7xl opacity-10 sm:text-8xl">🛒</div>
          <p class="text-xs font-black uppercase italic tracking-widest text-gray-500">El carrito está vacío</p>
          <button type="button" class="mt-4 min-h-11 px-2 text-[11px] font-bold uppercase tracking-wider text-primary-600 underline" @click="cartDialog.close()">Ver productos</button>
        </div>
      </div>

      <div v-if="!savedOrder && cartStore.items.length" class="shrink-0 space-y-2 border-t border-gray-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
        <div class="flex flex-wrap items-baseline justify-between gap-x-2">
          <span class="text-sm font-medium">Total</span>
          <span class="text-2xl font-black tracking-tighter tabular-nums">${{ cartStore.totalAmount.toLocaleString('es-AR') }}</span>
        </div>
        <p v-if="savesOrders" class="whitespace-pre-line break-words text-sm text-gray-700">{{ pickupDetails }}</p>
        <p v-if="blockingMessage" role="status" class="text-sm text-gray-700">{{ blockingMessage }}</p>
        <p v-if="orderError" role="alert" class="text-sm text-red-700">{{ orderError }}</p>
        <button v-if="savesOrders" type="button" :disabled="!paymentMethod || !!blockingMessage || isSubmitting"
          class="min-h-12 w-full rounded-2xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:bg-gray-100 disabled:text-gray-600"
          @click="checkout">
          {{ isSubmitting ? 'Guardando…' : paymentMethod ? (isDemo ? 'Hacer pedido de prueba' : 'Hacer pedido') : 'Elegí cómo pagar' }}
        </button>
        <a v-else-if="paymentMethod && !blockingMessage" :href="whatsappLink" target="_blank" rel="noopener noreferrer"
          class="flex min-h-12 items-center justify-center rounded-2xl bg-primary-600 px-3 text-center text-sm font-semibold text-white hover:bg-primary-700">
          Continuar a WhatsApp
        </a>
        <button v-else type="button" disabled class="min-h-12 w-full rounded-xl bg-gray-100 px-3 text-sm font-semibold text-gray-600">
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
import { useAuthStore } from '../../stores/auth';
import api from '../../services/api';
import { isDemo } from '../../services/demoMode';
import { savesOrders } from '../../services/amplifyMode';

const props = defineProps({ isOpen: Boolean });
const emit = defineEmits(['close']);
const cartStore = useCartStore();
const authStore = useAuthStore();
const settings = inject('storeSettings');
const cartDialog = ref(null);
const paymentMethod = ref('');
const customer = ref('');
const customerWhatsapp = ref('');
const savedOrder = ref(null);
const orderError = ref('');
const isSubmitting = ref(false);
let lastRequest;

const acceptedPayments = computed(() => (settings.payment_methods ?? 'transferencia,efectivo').split(',').filter(Boolean));
const pickupDetails = computed(() => settings.pickup_details ? `Retiro · ${settings.pickup_details}` : 'Retiro a coordinar con la tienda.');
const whatsappNumber = computed(() => customerWhatsapp.value.trim().replace(/[\s()-]/g, ''));
const blockingMessage = computed(() => {
  if (!acceptedPayments.value.length) return 'La tienda todavía no habilitó formas de pago.';
  if (cartStore.items.some(item => item.availableStock == null)) return 'Volvé al catálogo para actualizar el stock.';
  if (cartStore.items.some(item => item.quantity > item.availableStock)) return 'Revisá las cantidades disponibles.';
  if (!savesOrders && !settings.whatsapp_number) return 'WhatsApp de la tienda no disponible.';
  if (customerWhatsapp.value.trim() && !/^\+[1-9]\d{7,14}$/.test(whatsappNumber.value)) return 'Ingresá el WhatsApp con código de país, por ejemplo +54.';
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

const savedOrderMessage = computed(() => {
  const order = savedOrder.value;
  if (!order) return '';
  return [
    `${isDemo ? 'Pedido de prueba' : 'Pedido'} #${order.id} · ${order.customer}`,
    ...order.items.map(item => `${item.quantity} × ${item.name}`),
    `Total: $${order.total.toLocaleString('es-AR')}`,
    `Retiro · ${order.payment}`,
    order.notes
  ].filter(Boolean).join('\n');
});

const savedOrderWhatsApp = computed(() => `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(savedOrderMessage.value)}`);

async function checkout() {
  if (isSubmitting.value || !paymentMethod.value || blockingMessage.value) return;
  isSubmitting.value = true;
  orderError.value = '';
  try {
    const payload = {
      items: cartStore.items.map(({ id, quantity }) => ({ id, quantity })),
      customer: customer.value,
      payment: paymentMethod.value,
      notes: cartStore.observations,
      whatsapp: whatsappNumber.value.slice(1)
    };
    const fingerprint = JSON.stringify(payload);
    if (lastRequest?.fingerprint !== fingerprint) lastRequest = { fingerprint, id: crypto.randomUUID() };
    const { data } = await api.post('/public/orders', { ...payload, request_id: lastRequest.id });
    savedOrder.value = { ...data.data, notify: Boolean(payload.whatsapp) };
    lastRequest = undefined;
    cartStore.clearCart();
    customer.value = '';
    customerWhatsapp.value = '';
    paymentMethod.value = '';
  } catch (error) {
    orderError.value = error.response?.data?.error || 'No se pudo guardar el pedido.';
  } finally {
    isSubmitting.value = false;
  }
}

watch(acceptedPayments, methods => {
  if (!methods.includes(paymentMethod.value.toLowerCase())) paymentMethod.value = '';
});

watch(() => props.isOpen, isOpen => {
  if (isOpen && !cartDialog.value.open) cartDialog.value.showModal();
  if (!isOpen && cartDialog.value.open) cartDialog.value.close();
  if (!isOpen) {
    savedOrder.value = null;
    orderError.value = '';
  }
}, { flush: 'post' });
</script>

<style>
.store-cart::backdrop {
  background: rgb(17 24 39 / 40%);
  backdrop-filter: blur(12px);
}
html:has(.store-cart[open]) {
  overflow: hidden;
}
</style>
