<template>
  <div class="cart-stepper" :class="large ? 'h-12' : 'h-11'">
    <Transition name="stepper" mode="out-in">
      <button v-if="!quantity" key="add" type="button" :aria-label="`Agregar ${product.name}`"
        class="flex h-full w-full items-center justify-center gap-1 rounded-xl bg-primary-600 px-2 font-semibold text-white hover:bg-primary-700 active:scale-[0.97]"
        :class="large ? 'text-base' : 'text-sm'"
        @click="add">
        <PlusIcon class="h-4 w-4" aria-hidden="true" />
        {{ large ? 'Agregar al carrito' : 'Agregar' }}
      </button>

      <div v-else-if="editing" key="edit" role="group" :aria-label="`Cantidad de ${product.name}`"
        class="flex h-full w-full items-center justify-between rounded-xl border-2 border-primary-600 bg-white p-0.5">
        <button type="button" :aria-label="quantity === 1 ? `Quitar ${product.name}` : `Restar uno de ${product.name}`"
          class="grid h-full aspect-square place-items-center rounded-lg text-primary-700 hover:bg-primary-50 active:scale-90"
          @click="change(-1)">
          <TrashIcon v-if="quantity === 1" class="h-4 w-4" aria-hidden="true" />
          <MinusIcon v-else class="h-4 w-4" aria-hidden="true" />
        </button>
        <span class="relative min-w-[2ch] overflow-hidden text-center font-black tabular-nums text-gray-900" :class="large ? 'text-lg' : 'text-base'" aria-live="polite">
          <Transition :name="direction > 0 ? 'count-up' : 'count-down'" mode="out-in">
            <span :key="quantity" class="inline-block">{{ quantity }}</span>
          </Transition>
        </span>
        <button type="button" :disabled="quantity >= limit" :aria-label="`Sumar uno de ${product.name}`"
          :title="quantity >= limit ? `Máximo ${limit} por producto` : undefined"
          class="grid h-full aspect-square place-items-center rounded-lg bg-primary-600 text-white hover:bg-primary-700 active:scale-90 disabled:bg-gray-200 disabled:text-gray-500"
          @click="change(1)">
          <PlusIcon class="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <button v-else key="done" type="button" :aria-label="`${quantity} de ${product.name} en el carrito. Cambiar cantidad`"
        class="confirmed flex h-full w-full items-center justify-center gap-1.5 rounded-xl bg-green-600 px-2 font-semibold text-white hover:bg-green-700"
        :class="large ? 'text-base' : 'text-sm'"
        @click="edit">
        <CheckIcon class="check h-4 w-4" aria-hidden="true" />
        {{ quantity }} en carrito
      </button>
    </Transition>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue';
import { CheckIcon, MinusIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline';
import { useCartStore } from '../../stores/cart';
import { cartLimit } from '../../services/stock';

// Agregar abre el contador − N +; tras 3 s sin tocarlo queda confirmado en verde.
// Cada toque actualiza el carrito al momento: el verde es solo la confirmación visual.
const CONFIRM_MS = 3000;

const props = defineProps({
  product: { type: Object, required: true },
  large: { type: Boolean, default: false }
});

const cartStore = useCartStore();
const quantity = computed(() => cartStore.getItemQuantity(props.product.id));
const limit = computed(() => cartLimit(props.product));
const editing = ref(false);
const direction = ref(1);
let timer = null;

function scheduleConfirm() {
  clearTimeout(timer);
  timer = setTimeout(() => { editing.value = false; }, CONFIRM_MS);
}

function edit() {
  editing.value = true;
  scheduleConfirm();
}

function add() {
  cartStore.addItem(props.product);
  direction.value = 1;
  edit();
}

function change(delta) {
  direction.value = delta;
  if (delta > 0) cartStore.addItem(props.product);
  else cartStore.updateQuantity(props.product.id, -1);

  if (quantity.value) scheduleConfirm();
  else {
    clearTimeout(timer);
    editing.value = false;
  }
}

onUnmounted(() => clearTimeout(timer));
</script>

<style scoped>
.cart-stepper button { transition: background-color 150ms, transform 100ms; }

.stepper-enter-active, .stepper-leave-active { transition: opacity 140ms ease, transform 140ms ease; }
.stepper-enter-from { opacity: 0; transform: scale(0.94); }
.stepper-leave-to { opacity: 0; transform: scale(0.98); }

.count-up-enter-active, .count-up-leave-active,
.count-down-enter-active, .count-down-leave-active { transition: opacity 110ms ease, transform 110ms ease; }
.count-up-enter-from, .count-down-leave-to { opacity: 0; transform: translateY(60%); }
.count-up-leave-to, .count-down-enter-from { opacity: 0; transform: translateY(-60%); }

.confirmed .check { animation: check-in 320ms cubic-bezier(0.34, 1.56, 0.64, 1); }
@keyframes check-in {
  from { transform: scale(0) rotate(-30deg); }
  to { transform: scale(1) rotate(0); }
}

@media (prefers-reduced-motion: reduce) {
  .stepper-enter-active, .stepper-leave-active,
  .count-up-enter-active, .count-up-leave-active,
  .count-down-enter-active, .count-down-leave-active { transition: none; }
  .confirmed .check { animation: none; }
  .cart-stepper button { transition: none; }
}
</style>
