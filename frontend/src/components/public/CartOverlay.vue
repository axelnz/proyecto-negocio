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
          <h2 id="cart-title" class="text-2xl font-black uppercase italic tracking-tighter sm:text-3xl">{{ savedOrder ? 'Pedido recibido' : 'Tu pedido' }}</h2>
          <p v-if="cartStore.totalCount" class="mt-1 text-xs font-semibold text-primary-700">{{ cartStore.totalCount }} {{ cartStore.totalCount === 1 ? 'producto seleccionado' : 'productos seleccionados' }}</p>
        </div>
        <button type="button" aria-label="Cerrar carrito" autofocus class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gray-100 text-gray-500 transition hover:bg-primary-50 hover:text-primary-600 sm:h-12 sm:w-12" @click="cartDialog.close()">
          <XMarkIcon class="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <div v-if="savedOrder" role="status" class="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
        <div>
          <h3 class="text-xl font-bold">{{ isDemo ? 'Pedido de prueba' : 'Pedido' }} #{{ savedOrder.id }}</h3>
          <p class="mt-1 text-sm text-gray-700">La tienda todavía tiene que confirmarlo. Guardá este número para retirar.</p>
        </div>
        <div v-if="savedOrder.pickup_at || pickupDetails" class="rounded-xl bg-primary-50 px-3 py-2.5 text-primary-900">
          <p v-if="savedOrder.pickup_at" class="text-base font-semibold">Retiro elegido: {{ formatPickup(savedOrder.pickup_at) }} hs</p>
          <p v-if="pickupDetails" class="whitespace-pre-line break-words text-sm">{{ pickupDetails }}</p>
        </div>
        <ul class="divide-y divide-gray-100 text-sm">
          <li v-for="item in savedOrder.items" :key="lineKey(item.id, item.option)" class="flex justify-between gap-3 py-2">
            <span class="min-w-0 break-words">{{ itemLine(item) }}</span>
            <span class="shrink-0 tabular-nums text-gray-700">${{ (item.price * item.quantity).toLocaleString('es-AR') }}</span>
          </li>
        </ul>
        <div class="flex items-baseline justify-between gap-3 border-t border-gray-200 pt-3">
          <span class="text-sm text-gray-700">Total · {{ savedOrder.payment }}</span>
          <span class="text-xl font-black tabular-nums">${{ Number(savedOrder.total).toLocaleString('es-AR') }}</span>
        </div>
        <div class="flex flex-wrap gap-2 pt-1">
          <button type="button" class="min-h-11 flex-1 rounded-xl border border-gray-300 px-3 text-sm font-semibold hover:bg-gray-50" @click="copyOrder">{{ copyState || 'Copiar pedido' }}</button>
          <button type="button" class="min-h-11 flex-1 rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700" @click="cartDialog.close()">Seguir comprando</button>
        </div>
      </div>

      <div v-else-if="cartStore.items.length" class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6">
        <ul class="divide-y divide-gray-200">
          <li v-for="item in cartStore.items" :key="item.key" class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
            <div class="min-w-0 flex-1 basis-28">
              <p class="break-words text-sm font-black italic">{{ item.name }}</p>
              <p v-if="item.option" class="text-sm font-semibold text-primary-700">{{ item.option }}</p>
              <p class="text-sm tabular-nums text-gray-700">${{ (item.price * item.quantity).toLocaleString('es-AR') }}</p>
              <p v-if="item.availableStock === 0" class="mt-1 text-xs text-red-700">Agotado</p>
              <p v-else-if="item.optionChanged" class="mt-1 text-xs text-red-700">Cambiaron los sabores. Quitalo y elegilo de nuevo.</p>
              <p v-else-if="item.availableStock != null && item.quantity > item.availableStock" class="mt-1 text-xs text-red-700">Disponibles: {{ item.availableStock }}</p>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" :aria-label="item.quantity === 1 ? `Quitar ${lineName(item)}` : `Restar ${item.unit === 'litro' ? 'un litro' : 'una unidad'} de ${lineName(item)}`"
                class="grid h-11 w-11 place-items-center rounded-lg border border-gray-300 hover:bg-gray-100"
                @click="cartStore.updateQuantity(item.key, -1)">
                <MinusIcon class="h-4 w-4" aria-hidden="true" />
              </button>
              <span class="min-w-5 whitespace-nowrap text-center text-sm tabular-nums">{{ formatQuantity(item.quantity, item.unit) }}</span>
              <button type="button" :aria-label="`Sumar ${item.unit === 'litro' ? 'un litro' : 'una unidad'} de ${lineName(item)}`"
                :disabled="item.availableStock == null || cartStore.productQuantity(item.id) >= item.availableStock"
                class="grid h-11 w-11 place-items-center rounded-lg border border-gray-300 hover:bg-gray-100 disabled:bg-gray-100 disabled:text-gray-400"
                @click="cartStore.updateQuantity(item.key, 1)">
                <PlusIcon class="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        </ul>

        <div v-if="savesOrders" class="mt-2 grid gap-3 border-t border-gray-200 py-3 text-sm font-semibold">
          <div>
            <label for="customer-name">Tu nombre para el retiro</label>
            <input id="customer-name" ref="customerInput" v-model="customer" type="text" maxlength="60" autocomplete="name" enterkeyhint="done" required
              :aria-invalid="nameError ? 'true' : 'false'" :aria-describedby="nameError ? 'customer-name-error' : 'customer-name-hint'"
              :class="nameError ? 'border-red-600 bg-red-50 ring-1 ring-red-600' : 'border-gray-300'"
              class="mt-1 min-h-11 w-full scroll-mt-4 rounded-lg border px-3 text-base font-normal focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/30"
              @input="nameError = ''" />
            <p v-if="nameError" id="customer-name-error" role="alert" class="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-red-700">
              <ExclamationCircleIcon class="mt-px h-5 w-5 shrink-0" aria-hidden="true" /> {{ nameError }}
            </p>
            <p v-else id="customer-name-hint" class="mt-1 text-xs font-normal text-gray-600">Con este nombre buscamos tu pedido cuando venís.</p>
          </div>
        </div>

        <PickupPicker v-if="savesOrders" v-model="pickupAt" :hours="settings.opening_hours" />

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
        <p v-if="savesOrders && pickupDetails" class="whitespace-pre-line break-words text-sm text-gray-700">{{ pickupDetails }}</p>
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
import { ExclamationCircleIcon, MinusIcon, PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline';
import PickupPicker from './PickupPicker.vue';
import { useRouter } from 'vue-router';
import { rememberOrder } from '../../services/trackedOrders';
import { notifyShop } from '../../services/notifyShop';
import { formatPickup } from '../../services/pickup';
import { chosenOptions, lineKey, useCartStore } from '../../stores/cart';
import { formatQuantity, itemLine } from '../../services/productExtras';
import api from '../../services/api';
import { isDemo } from '../../services/demoMode';
import { savesOrders } from '../../services/amplifyMode';

const props = defineProps({ isOpen: Boolean });
const emit = defineEmits(['close']);
const cartStore = useCartStore();
const router = useRouter();
const settings = inject('storeSettings');
const cartDialog = ref(null);
const paymentMethod = ref('');
const customer = ref('');
const customerInput = ref(null);
const nameError = ref('');
const pickupAt = ref(null);
const savedOrder = ref(null);
const orderError = ref('');
const copyState = ref('');
const isSubmitting = ref(false);
let lastRequest;

const lineName = item => (item.option ? `${item.name}, ${item.option}` : item.name);

const acceptedPayments = computed(() => (settings.payment_methods ?? 'transferencia,efectivo').split(',').filter(Boolean));
const pickupDetails = computed(() => settings.pickup_details ? `Retiro en ${settings.pickup_details}` : '');
const blockingMessage = computed(() => {
  if (!acceptedPayments.value.length) return 'La tienda todavía no habilitó formas de pago.';
  if (cartStore.items.some(item => item.availableStock == null)) return 'Volvé al catálogo para actualizar el stock.';
  if (cartStore.items.some(item => item.quantity > item.availableStock)) return 'Revisá las cantidades disponibles.';
  if (cartStore.items.some(item => item.optionChanged)) return 'Revisá los sabores marcados en rojo.';
  if (!savesOrders && !settings.whatsapp_number) return 'WhatsApp de la tienda no disponible.';
  return '';
});

const whatsappLink = computed(() => {
  const lines = cartStore.items.map(item => `• ${itemLine(item)}`);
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


async function checkout() {
  if (isSubmitting.value || !paymentMethod.value || blockingMessage.value) return;
  if (customer.value.trim().length < 2) {
    nameError.value = 'Escribí tu nombre para que sepamos de quién es el pedido.';
    customerInput.value?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    customerInput.value?.focus({ preventScroll: true });
    return;
  }
  isSubmitting.value = true;
  orderError.value = '';
  try {
    const payload = {
      items: cartStore.items.map(item => ({ id: item.id, quantity: item.quantity, ...(item.option && { options: chosenOptions(item) }) })),
      customer: customer.value,
      payment: paymentMethod.value,
      notes: cartStore.observations,
      pickup_at: pickupAt.value?.toISOString() ?? null
    };
    const fingerprint = JSON.stringify(payload);
    if (lastRequest?.fingerprint !== fingerprint) lastRequest = { fingerprint, id: crypto.randomUUID() };
    const { data } = await api.post('/public/orders', { ...payload, request_id: lastRequest.id });
    const token = lastRequest.id;
    rememberOrder(token, { ...data.data, pickup_at: data.data.pickup_at ?? payload.pickup_at });
    notifyShop(token, data.data);
    lastRequest = undefined;
    cartStore.clearCart();
    if (settings.order_tracking) {
      // El cliente pasa a la página de su pedido, que se actualiza sola cuando la tienda lo marca listo.
      cartDialog.value.close();
      router.push({ name: 'order-tracking', params: { token } });
    } else {
      savedOrder.value = { ...data.data, pickup_at: data.data.pickup_at ?? payload.pickup_at };
    }
    customer.value = '';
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
    orderError.value = '';
    copyState.value = '';
  }
}, { flush: 'post' });

// El último pedido sigue a la vista al reabrir el carrito, hasta que se empieza otro.
watch(() => cartStore.items.length, count => { if (count) savedOrder.value = null; });

async function copyOrder() {
  const order = savedOrder.value;
  const text = [
    `${settings.business_name} · Pedido #${order.id}`,
    ...order.items.map(itemLine),
    `Total: $${Number(order.total).toLocaleString('es-AR')} · ${order.payment}`,
    order.pickup_at && `Retiro: ${formatPickup(order.pickup_at)} hs`
  ].filter(Boolean).join('\n');
  try {
    await navigator.clipboard.writeText(text);
    copyState.value = 'Pedido copiado';
  } catch {
    copyState.value = 'No se pudo copiar. Anotá el número.';
  }
}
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
