<template>
  <section class="mx-auto max-w-md">
    <p v-if="!order && !error" role="status" class="py-10 text-center text-gray-600">Buscando su pedido…</p>

    <div v-else-if="error" class="rounded-3xl border border-gray-200 bg-white p-6 text-center">
      <p class="font-semibold">{{ error }}</p>
      <router-link to="/" class="mt-4 inline-flex min-h-11 items-center font-semibold text-primary-700 underline">Ir a la tienda</router-link>
    </div>

    <article v-else class="overflow-hidden rounded-[2rem] border border-gray-100 bg-white shadow-xl">
      <header class="px-5 pb-5 pt-6 text-center sm:px-7" :class="current.tone">
        <Transition name="pop" mode="out-in">
          <component :is="current.icon" :key="order.status" class="mx-auto h-12 w-12" aria-hidden="true" />
        </Transition>
        <p class="mt-2 text-sm font-semibold opacity-80">Pedido #{{ order.id }}</p>
        <h1 class="mt-1 text-2xl font-black tracking-tight" aria-live="polite">{{ current.title }}</h1>
        <p v-if="current.text" class="mt-1 text-sm opacity-90">{{ current.text }}</p>
      </header>

      <ol v-if="order.status !== 'cancelled'" class="flex items-start px-4 pt-5 sm:px-6" aria-label="Estado del pedido">
        <li v-for="(stage, index) in stages" :key="stage.status" class="relative flex flex-1 flex-col items-center text-center">
          <span v-if="index" class="absolute right-1/2 top-3 h-1 w-full -translate-y-1/2 rounded-full transition-colors duration-500"
            :class="index <= stageIndex ? 'bg-primary-600' : 'bg-gray-200'" aria-hidden="true"></span>
          <span class="relative z-10 grid h-6 w-6 place-items-center rounded-full border-2 transition-colors duration-500"
            :class="index < stageIndex ? 'border-primary-600 bg-primary-600 text-white' : index === stageIndex ? 'border-primary-600 bg-white' : 'border-gray-300 bg-white'">
            <CheckIcon v-if="index < stageIndex" class="h-3.5 w-3.5" aria-hidden="true" />
            <span v-else-if="index === stageIndex" class="h-2.5 w-2.5 rounded-full bg-primary-600 current-dot"></span>
          </span>
          <span class="mt-1.5 text-xs font-semibold" :class="index <= stageIndex ? 'text-gray-900' : 'text-gray-500'"
            :aria-current="index === stageIndex ? 'step' : undefined">{{ stage.label }}</span>
        </li>
      </ol>

      <div class="space-y-4 px-5 py-5 sm:px-7">
        <p v-if="order.pickup_at && ['pending', 'confirmed', 'ready'].includes(order.status)"
          class="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2.5 text-sm font-semibold text-gray-800">
          <ClockIcon class="h-5 w-5 text-primary-600" aria-hidden="true" /> Retira {{ formatPickup(order.pickup_at) }} hs
          <span v-if="pickupDetails" class="font-normal text-gray-600">· {{ pickupDetails }}</span>
        </p>

        <ul class="divide-y divide-gray-100 text-sm">
          <li v-for="(item, index) in order.items" :key="index" class="flex justify-between gap-3 py-2">
            <span class="min-w-0 break-words">{{ itemLine(item) }}</span>
            <span class="shrink-0 tabular-nums text-gray-700">${{ (item.price * item.quantity).toLocaleString('es-AR') }}</span>
          </li>
        </ul>
        <div class="flex items-baseline justify-between border-t border-gray-200 pt-3">
          <span class="text-sm text-gray-700">{{ order.payment }} · {{ order.paid ? 'Pagado' : 'Pago pendiente' }}</span>
          <span class="text-xl font-black tabular-nums">${{ Number(order.total).toLocaleString('es-AR') }}</span>
        </div>

        <div class="flex flex-wrap gap-2 pt-1">
          <button type="button" class="min-h-11 flex-1 rounded-xl border border-gray-300 px-3 text-sm font-semibold hover:bg-gray-50" @click="copyLink">
            {{ copied ? 'Link copiado ✓' : 'Copiar link del pedido' }}
          </button>
          <router-link to="/" class="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700">Volver a la tienda</router-link>
        </div>
        <p v-if="!finished" class="text-center text-xs text-gray-500">{{ resting ? 'En pausa. Toque la pantalla para ver cómo sigue su pedido.' : 'Esta página se actualiza sola. Guarde el link para volver cuando quiera.' }}</p>
      </div>
    </article>
  </section>
</template>

<script setup>
import { computed, inject, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { CheckCircleIcon, CheckIcon, ClockIcon, FaceSmileIcon, ShoppingBagIcon, XCircleIcon } from '@heroicons/vue/24/outline';
import api from '../../services/api';
import { formatPickup } from '../../services/pickup';
import { forgetOrder } from '../../services/trackedOrders';
import { itemLine } from '../../services/productExtras';

// Página de seguimiento: se abre con el código del pedido (link) y consulta el estado cada pocos segundos.
// La base se paga por tiempo despierta: consulta cada 30 s y descansa a los 10 minutos sin tocar la pantalla.
const POLL_MS = 30000;
const IDLE_AFTER_MS = 10 * 60000;

const route = useRoute();
const settings = inject('storeSettings');
const order = ref(null);
const error = ref('');
const copied = ref(false);

const stages = [
  { status: 'pending', label: 'Recibido' },
  { status: 'confirmed', label: 'En preparación' },
  { status: 'ready', label: 'Listo' },
  { status: 'delivered', label: 'Entregado' }
];
const messages = {
  pending: { title: 'Recibimos su pedido', text: 'En breve lo confirmamos.', icon: ShoppingBagIcon, tone: 'bg-primary-50 text-primary-900' },
  confirmed: { title: 'Su pedido está en preparación', text: 'Le avisamos acá cuando esté listo.', icon: ShoppingBagIcon, tone: 'bg-primary-50 text-primary-900' },
  ready: { title: '¡Su pedido está listo para retirar!', text: 'Lo esperamos.', icon: CheckCircleIcon, tone: 'bg-green-700 text-white ready' },
  delivered: { title: '¡Gracias por su compra!', text: 'El pedido ya fue entregado.', icon: FaceSmileIcon, tone: 'bg-gray-50 text-gray-900' },
  cancelled: { title: 'El pedido fue cancelado', text: 'Si tiene dudas, consulte con la tienda.', icon: XCircleIcon, tone: 'bg-gray-100 text-gray-800' }
};

const current = computed(() => messages[order.value?.status] ?? messages.pending);
const stageIndex = computed(() => stages.findIndex(stage => stage.status === order.value?.status));
const finished = computed(() => ['delivered', 'cancelled'].includes(order.value?.status));
const pickupDetails = computed(() => settings?.pickup_details ?? '');

function celebrate() {
  try { navigator.vibrate?.([120, 60, 120]); } catch { /* sin vibración */ }
  try {
    const context = new AudioContext();
    [660, 880].forEach((frequency, i) => {
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.frequency.value = frequency;
      const start = context.currentTime + i * 0.18;
      volume.gain.setValueAtTime(0.15, start);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      tone.connect(volume).connect(context.destination);
      tone.start(start);
      tone.stop(start + 0.3);
    });
  } catch { /* sin sonido */ }
}

async function load() {
  try {
    const { data } = await api.get(`/public/orders/${route.params.token}`);
    const previous = order.value?.status;
    order.value = data.data;
    error.value = '';
    if (previous && previous !== 'ready' && data.data.status === 'ready') celebrate();
    if (finished.value) forgetOrder(route.params.token);
  } catch (problem) {
    if (!order.value) error.value = problem.response?.status === 404 ? 'No encontramos este pedido. Revise el link.' : 'No pudimos cargar el pedido. Pruebe de nuevo en un momento.';
  }
}

let timer;
let lastTouch = Date.now();
const resting = ref(false);
const onVisible = () => { if (!document.hidden) onTouch(true); };
function onTouch(changed) {
  lastTouch = Date.now();
  if ((changed === true || resting.value) && !finished.value) load();
  resting.value = false;
}
onMounted(() => {
  load();
  timer = setInterval(() => {
    if (document.hidden || finished.value) return;
    resting.value = Date.now() - lastTouch > IDLE_AFTER_MS;
    if (!resting.value) load();
  }, POLL_MS);
  window.addEventListener('pointerdown', onTouch, { passive: true });
  document.addEventListener('visibilitychange', onVisible);
});
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener('pointerdown', onTouch);
  document.removeEventListener('visibilitychange', onVisible);
});

watch(() => [order.value?.status, order.value?.id], ([status, id]) => {
  if (!id) return;
  document.title = status === 'ready' ? `✅ Listo · Pedido #${id}` : `Pedido #${id} · ${settings?.business_name ?? ''}`;
});

async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2000);
  } catch { /* sin portapapeles */ }
}
</script>

<style scoped>
.pop-enter-active { transition: transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms; }
.pop-enter-from { transform: scale(0.4); opacity: 0; }
.pop-leave-active { transition: opacity 120ms; }
.pop-leave-to { opacity: 0; }
.current-dot { animation: pulse 1.6s ease-in-out infinite; }
@keyframes pulse { 50% { transform: scale(0.6); opacity: 0.6; } }
@media (prefers-reduced-motion: reduce) {
  .pop-enter-active, .pop-leave-active { transition: none; }
  .current-dot { animation: none; }
}
</style>
