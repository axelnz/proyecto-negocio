<template>
  <fieldset class="min-w-0 border-t border-gray-200 pb-4 pt-3">
    <legend class="float-left mb-2 w-full text-sm font-semibold">¿Cuándo pasás a retirar?</legend>
    <p v-if="!quick.length && days.length" class="clear-both mb-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
      {{ openNow ? 'Hoy ya no llegamos a prepararlo.' : 'Ahora estamos cerrados.' }}
      Elegí un horario {{ days[0].offset === 0 ? 'de hoy' : days[0].offset === 1 ? 'de mañana' : `del ${days[0].label.toLowerCase()}` }}.
    </p>
    <p v-if="!days.length" class="clear-both text-sm text-gray-700">No hay horarios disponibles por ahora. Coordiná el retiro con la tienda.</p>

    <div v-else class="clear-both">
      <div class="grid gap-2" :class="quick.length ? 'grid-cols-3' : 'grid-cols-1'">
        <button v-for="option in quick" :key="option.id" type="button" :aria-pressed="choice === option.id"
          class="pickup-chip" :class="{ active: choice === option.id }" @click="choose(option.id)">
          <span class="block text-sm font-semibold">{{ option.label }}</span>
          <span class="block text-xs tabular-nums opacity-80">{{ formatTime(option.at) }}</span>
        </button>
        <button v-if="quick.length" type="button" :aria-pressed="choice === 'slot'" :aria-expanded="choice === 'slot'"
          class="pickup-chip" :class="{ active: choice === 'slot' }" @click="choose('slot')">
          <span class="block text-sm font-semibold">Elegir hora</span>
          <span class="block text-xs tabular-nums opacity-80">{{ choice === 'slot' && slot ? formatTime(slot) : 'Más tarde' }}</span>
        </button>
      </div>

      <Transition name="reveal">
        <div v-if="choice === 'slot'" class="mt-3">
          <div v-if="days.length > 1" role="group" aria-label="Día de retiro" class="mb-2 inline-flex rounded-lg bg-gray-100 p-0.5">
            <button v-for="(day, index) in days" :key="day.offset" type="button" :aria-pressed="dayIndex === index"
              class="min-h-9 rounded-md px-3 text-sm font-semibold"
              :class="dayIndex === index ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'"
              @click="pickDay(index)">{{ day.label }}</button>
          </div>
          <div role="listbox" :aria-label="`Horarios de ${days[dayIndex].label.toLowerCase()}`"
            class="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
            <button v-for="time in days[dayIndex].slots" :key="time.getTime()" type="button" role="option"
              :aria-selected="slot?.getTime() === time.getTime()"
              class="min-h-11 shrink-0 snap-start rounded-lg border px-3 text-sm font-semibold tabular-nums"
              :class="slot?.getTime() === time.getTime() ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'"
              @click="slot = time">{{ formatTime(time) }}</button>
          </div>
        </div>
      </Transition>
    </div>
  </fieldset>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { formatTime, isOpenAt, quickOptions, slotDays } from '../../services/pickup';

// v-model: la fecha y hora de retiro elegida (Date) o null si no hay horarios.
const props = defineProps({ hours: { type: Object, default: null } });
const model = defineModel({ type: Date, default: null });

const now = ref(new Date());
let clock;
onMounted(() => { clock = setInterval(() => { now.value = new Date(); }, 30000); });
onUnmounted(() => clearInterval(clock));

const quick = computed(() => quickOptions(now.value, props.hours));
const days = computed(() => slotDays(now.value, props.hours));
const openNow = computed(() => isOpenAt(now.value, props.hours));

// Sin fricción: viene elegido "En 30 min" o, si no se puede, el primer horario disponible.
const choice = ref('in30');
const dayIndex = ref(0);
const slot = ref(null);

function choose(id) {
  choice.value = id;
  if (id === 'slot' && !slot.value) slot.value = days.value[dayIndex.value]?.slots[0] ?? null;
}

function pickDay(index) {
  dayIndex.value = index;
  slot.value = days.value[index].slots[0];
}

watch([quick, days], () => {
  if (choice.value !== 'slot' && !quick.value.some(option => option.id === choice.value)) {
    choice.value = quick.value[0]?.id ?? 'slot';
  }
  if (dayIndex.value >= days.value.length) dayIndex.value = 0;
  if (choice.value === 'slot' && (!slot.value || slot.value < (days.value[0]?.slots[0] ?? 0))) {
    slot.value = days.value[dayIndex.value]?.slots[0] ?? null;
  }
}, { immediate: true });

watch([choice, slot, quick], () => {
  model.value = choice.value === 'slot' ? slot.value : quick.value.find(option => option.id === choice.value)?.at ?? null;
}, { immediate: true });
</script>

<style scoped>
.pickup-chip {
  min-height: 3.25rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(209 213 219);
  background: white;
  padding: 0.375rem 0.5rem;
  color: rgb(31 41 55);
  transition: background-color 150ms, border-color 150ms, color 150ms, transform 100ms;
}
.pickup-chip:hover { background: rgb(249 250 251); }
.pickup-chip:active { transform: scale(0.97); }
.pickup-chip.active {
  border-color: #4f46e5;
  background: #eef2ff;
  color: #3730a3;
  box-shadow: inset 0 0 0 1px #4f46e5;
}

.reveal-enter-active, .reveal-leave-active { transition: opacity 160ms ease, transform 160ms ease; }
.reveal-enter-from, .reveal-leave-to { opacity: 0; transform: translateY(-4px); }

@media (prefers-reduced-motion: reduce) {
  .pickup-chip, .reveal-enter-active, .reveal-leave-active { transition: none; }
}
</style>
