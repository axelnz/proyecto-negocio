<template>
  <div class="cart-stepper" :class="large ? 'h-14' : 'h-12'">
    <Transition name="stepper" mode="out-in">
      <button v-if="!quantity" key="add" type="button" :aria-label="`Agregar ${label}`"
        class="flex h-full w-full items-center justify-center gap-1 rounded-xl bg-primary-600 px-2 font-semibold text-white hover:bg-primary-700 active:scale-[0.97]"
        :class="large ? 'text-base' : 'text-sm'"
        @click="add">
        <PlusIcon class="h-4 w-4" aria-hidden="true" />
        {{ large ? 'Agregar al carrito' : 'Agregar' }}
      </button>

      <div v-else-if="editing" key="edit" role="group" :aria-label="`Cantidad de ${label}`"
        class="flex h-full w-full items-center justify-between overflow-hidden rounded-xl border-2 border-primary-600 bg-white">
        <button type="button" :aria-label="quantity === 1 ? `Quitar ${label}` : `Restar ${unitName} de ${label}`"
          class="grid h-full min-w-11 place-items-center text-primary-700 hover:bg-primary-50 active:scale-90"
          @click="change(-1)">
          <TrashIcon v-if="quantity === 1" class="h-4 w-4" aria-hidden="true" />
          <MinusIcon v-else class="h-4 w-4" aria-hidden="true" />
        </button>
        <span class="relative min-w-[2ch] overflow-hidden text-center font-black tabular-nums text-gray-900" :class="large ? 'text-lg' : 'text-base'" aria-live="polite">
          <Transition :name="direction > 0 ? 'count-up' : 'count-down'" mode="out-in">
            <span :key="quantity" class="inline-block">{{ formatQuantity(quantity, unit) }}</span>
          </Transition>
        </span>
        <button type="button" :disabled="atLimit" :aria-label="`Sumar ${unitName} de ${label}`"
          :title="atLimit ? `Máximo ${formatQuantity(limit, unit)} por producto` : undefined"
          class="grid h-full min-w-11 place-items-center bg-primary-600 text-white hover:bg-primary-700 active:scale-90 disabled:bg-gray-200 disabled:text-gray-500"
          @click="change(1)">
          <PlusIcon class="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <button v-else key="done" type="button" :aria-label="`${formatQuantity(quantity, unit)} de ${label} en el carrito. Cambiar cantidad`"
        class="confirmed flex h-full w-full items-center justify-center gap-1.5 rounded-xl bg-green-700 px-2 font-semibold text-white hover:bg-green-800"
        :class="large ? 'text-base' : 'text-sm'"
        @click="edit">
        <CheckIcon class="check h-4 w-4" aria-hidden="true" />
        {{ formatQuantity(quantity, unit) }} en carrito
      </button>
    </Transition>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue';
import { CheckIcon, MinusIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline';
import { lineKey, useCartStore } from '../../stores/cart';
import { cartLimit } from '../../services/stock';
import { formatQuantity, optionLabel, sortOptions, unitOf } from '../../services/productExtras';

// Agregar abre el contador − N +; tras 3 s sin tocarlo queda confirmado en verde.
// Cada toque actualiza el carrito al momento: el verde es solo la confirmación visual.
const CONFIRM_MS = 3000;

const props = defineProps({
  product: { type: Object, required: true },
  large: { type: Boolean, default: false },
  // Sabores elegidos, para productos con opciones.
  options: { type: Array, default: () => [] },
  // Si el producto pide sabor y todavía no se eligió, avisa en lugar de agregar.
  requiresOption: { type: Boolean, default: false }
});
const emit = defineEmits(['missing-option']);

const cartStore = useCartStore();
const option = computed(() => optionLabel(sortOptions(props.product, props.options)));
const key = computed(() => lineKey(props.product.id, option.value));
const quantity = computed(() => cartStore.getItemQuantity(key.value));
const limit = computed(() => cartLimit(props.product));
const atLimit = computed(() => cartStore.productQuantity(props.product.id) >= limit.value);
const unit = computed(() => unitOf(props.product));
const unitName = computed(() => (unit.value === 'litro' ? 'un litro' : 'uno'));
const label = computed(() => (option.value ? `${props.product.name}, ${option.value}` : props.product.name));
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
  if (props.requiresOption && !option.value) return emit('missing-option');
  cartStore.addItem(props.product, props.options);
  direction.value = 1;
  edit();
}

function change(delta) {
  direction.value = delta;
  if (delta > 0) cartStore.addItem(props.product, props.options);
  else cartStore.updateQuantity(key.value, -1);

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
