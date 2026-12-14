<template>
  <fieldset class="min-w-0 border-t border-gray-200 pb-4 pt-3">
    <legend class="sr-only">Horario de retiro</legend>
    <p v-if="!slots.length" class="text-sm text-gray-700">No hay horarios disponibles por ahora. Coordiná el retiro con la tienda.</p>

    <template v-else>
      <div class="flex flex-wrap items-center gap-x-2 gap-y-2 text-[15px] font-semibold text-gray-800">
        <span>Paso a retirar</span>
        <Transition name="word" mode="out-in">
          <span :key="dayWord" class="text-primary-700">{{ dayWord }}</span>
        </Transition>
        <span>a las</span>
        <div role="group" aria-label="Hora de retiro" class="ml-auto flex h-12 items-center overflow-hidden rounded-xl border-2 border-primary-600 bg-white">
          <button type="button" :disabled="index === 0" aria-label="15 minutos antes"
            class="grid h-full w-11 place-items-center text-primary-700 hover:bg-primary-50 active:scale-90 disabled:text-gray-300 disabled:hover:bg-transparent"
            @pointerdown="hold(-1)" @pointerup="release" @pointerleave="release" @pointercancel="release" @click="tap(-1)">
            <MinusIcon class="h-4 w-4" aria-hidden="true" />
          </button>

          <button type="button" :aria-label="`${formatTime(selected)}. Elegir otra hora`" :aria-expanded="picking"
            class="relative h-full w-[3.8rem] overflow-hidden rounded-md text-center text-lg font-black tabular-nums text-gray-900 hover:bg-primary-50"
            :class="{ 'bg-primary-50': picking }" @click="picking = !picking">
            <Transition :name="direction > 0 ? 'count-up' : 'count-down'" mode="out-in">
              <span :key="selected.getTime()" class="inline-block underline decoration-primary-300 decoration-dotted decoration-2 underline-offset-4">{{ formatTime(selected) }}</span>
            </Transition>
          </button>

          <button type="button" :disabled="index === slots.length - 1" aria-label="15 minutos después"
            class="grid h-full w-11 place-items-center bg-primary-600 text-white hover:bg-primary-700 active:scale-90 disabled:bg-gray-200 disabled:text-gray-500"
            @pointerdown="hold(1)" @pointerup="release" @pointerleave="release" @pointercancel="release" @click="tap(1)">
            <PlusIcon class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <Transition name="reveal">
        <div v-if="picking" class="mt-3 rounded-2xl border border-gray-200 bg-gray-50 p-3" @keydown.esc="picking = false">
          <div v-if="pickerDays.length > 1" role="group" aria-label="Día" class="mb-3 inline-flex rounded-lg bg-white p-0.5 shadow-sm">
            <button v-for="day in pickerDays" :key="day.offset" type="button" :aria-pressed="pickerDay === day.offset"
              class="min-h-11 rounded-md px-3 text-sm font-semibold capitalize"
              :class="pickerDay === day.offset ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'"
              @click="pickerDay = day.offset; pickerHour = null">{{ day.label }}</button>
          </div>
          <p class="mb-1.5 text-xs font-semibold text-gray-600">Hora</p>
          <div class="grid grid-cols-6 gap-1.5">
            <button v-for="hour in pickerHours" :key="hour" type="button" :aria-pressed="activeHour === hour"
              class="min-h-11 rounded-lg text-sm font-bold tabular-nums"
              :class="activeHour === hour ? 'bg-primary-600 text-white' : 'bg-white text-gray-800 hover:bg-primary-50'"
              @click="pickerHour = hour">{{ hour }}</button>
          </div>
          <p class="mb-1.5 mt-3 text-xs font-semibold text-gray-600">Minutos</p>
          <div class="grid grid-cols-4 gap-1.5">
            <button v-for="minute in [0, 15, 30, 45]" :key="minute" type="button" :disabled="!slotAt(activeHour, minute)"
              :aria-pressed="isSelected(activeHour, minute)"
              class="min-h-11 rounded-lg text-sm font-bold tabular-nums disabled:bg-transparent disabled:text-gray-300"
              :class="isSelected(activeHour, minute) ? 'bg-primary-600 text-white' : 'bg-white text-gray-800 hover:bg-primary-50'"
              @click="choose(activeHour, minute)">:{{ String(minute).padStart(2, '0') }}</button>
          </div>
        </div>
      </Transition>

      <!-- Hilo del día: se puede arrastrar el punto (o tocar la barra) para elegir la hora. -->
      <div ref="track" role="slider" tabindex="0" aria-label="Hora de retiro en el día"
        :aria-valuemin="0" :aria-valuemax="slots.length - 1" :aria-valuenow="index" :aria-valuetext="`${dayWord} ${formatTime(selected)}`"
        class="relative mt-1 h-11 cursor-pointer touch-pan-y rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
        @pointerdown="dragStart" @pointermove="dragMove" @pointerup="dragEnd" @pointercancel="dragCancel"
        @keydown.right.prevent="step(1)" @keydown.left.prevent="step(-1)">
        <div class="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gray-200">
          <span v-for="(segment, i) in daySegments" :key="i" class="absolute inset-y-0 rounded-full bg-primary-200"
            :style="{ left: `${segment.left}%`, width: `${segment.width}%` }"></span>
        </div>
        <span class="marker absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-primary-600 shadow-md"
          :class="{ dragging }" :style="{ left: `${markerLeft}%` }"></span>
      </div>

      <p class="mt-2 min-h-5 text-sm" :class="hint.warn ? 'text-amber-800' : 'text-gray-600'" aria-live="polite">
        <Transition name="word" mode="out-in"><span :key="hint.text">{{ hint.text }}</span></Transition>
      </p>
    </template>
  </fieldset>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { MinusIcon, PlusIcon } from '@heroicons/vue/24/outline';
import { formatTime, isOpenAt, rangesFor, slotDays } from '../../services/pickup';

// v-model: fecha y hora de retiro (Date). Arranca en el primer horario posible, así el que no
// toca nada ya tiene horario. − / + mueven de a 15 min y saltan lo cerrado; tocando la hora se escribe a mano.
const props = defineProps({ hours: { type: Object, default: null } });
const model = defineModel({ type: Date, default: null });

const now = ref(new Date());
let clock;
onMounted(() => { clock = setInterval(() => { now.value = new Date(); }, 30000); });
onUnmounted(() => { clearInterval(clock); release(); clearTimeout(noticeTimer); });

const slots = computed(() => slotDays(now.value, props.hours, 3).flatMap(day => day.slots));
const index = ref(0);
const direction = ref(1);
const notice = ref('');
const selected = computed(() => slots.value[index.value] ?? slots.value[0]);

// Si pasa el tiempo y el horario elegido ya no está, conserva la misma hora o vuelve al primero.
watch(slots, (list, previous) => {
  const keep = previous?.[index.value]?.getTime();
  const found = list.findIndex(slot => slot.getTime() === keep);
  index.value = found >= 0 ? found : 0;
});
watch(selected, value => { model.value = value ?? null; }, { immediate: true });

const startOfDay = date => { const day = new Date(date); day.setHours(0, 0, 0, 0); return day; };
const dayOffset = date => Math.round((startOfDay(date) - startOfDay(now.value)) / 86400000);
const minutesOf = date => date.getHours() * 60 + date.getMinutes();
const dayWord = computed(() => {
  const offset = dayOffset(selected.value);
  return offset === 0 ? 'hoy' : offset === 1 ? 'mañana' : selected.value.toLocaleDateString('es-AR', { weekday: 'long' });
});

const hint = computed(() => {
  if (notice.value) return { text: notice.value, warn: true };
  if (index.value === 0 && (dayOffset(selected.value) > 0 || !isOpenAt(now.value, props.hours))) return { text: 'Ahora estamos cerrados: elegí un horario para cuando abramos.', warn: true };
  const minutes = Math.round((selected.value - now.value) / 60000);
  if (dayOffset(selected.value) > 0 || minutes > 240) return { text: 'Tocá la hora o arrastrá el punto para cambiarla.', warn: false };
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return { text: `≈ en ${hours ? `${hours} h${rest ? ` ${rest} min` : ''}` : `${minutes} min`}`, warn: false };
});

let noticeTimer;
function flash(text) {
  notice.value = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.value = ''; }, 2600);
}

// Hilo: de la apertura al cierre del día.
const dayRange = computed(() => {
  const ranges = rangesFor(props.hours, selected.value.getDay());
  return { ranges, start: ranges[0]?.from ?? 0, end: ranges.at(-1)?.to ?? 1440 };
});
const toPercent = minutes => ((minutes - dayRange.value.start) / (dayRange.value.end - dayRange.value.start)) * 100;
const daySegments = computed(() => dayRange.value.ranges.map(range => ({ left: toPercent(range.from), width: toPercent(range.to) - toPercent(range.from) })));
const markerLeft = computed(() => Math.min(100, Math.max(0, toPercent(minutesOf(selected.value)))));

const closesAt = date => formatTime(new Date(date.getTime() + 15 * 60000));

function step(delta) {
  const next = index.value + delta;
  if (next < 0 || next >= slots.value.length) return;
  const from = slots.value[index.value];
  const to = slots.value[next];
  direction.value = delta;
  index.value = next;
  notice.value = '';

  if (Math.abs(to - from) / 60000 > 15) {
    const [early, late] = delta > 0 ? [from, to] : [to, from];
    flash(dayOffset(early) === dayOffset(late) ? `Cerrado de ${closesAt(early)} a ${formatTime(late)}` : `Ese día cerramos a las ${closesAt(early)}`);
  }
}

// Toque: un paso. Mantener apretado: avanza rápido.
let holdDelay;
let holdRepeat;
let repeated = false;
function hold(delta) {
  release();
  repeated = false;
  holdDelay = setTimeout(() => {
    holdRepeat = setInterval(() => { repeated = true; step(delta); }, 110);
  }, 400);
}
function release() {
  clearTimeout(holdDelay);
  clearInterval(holdRepeat);
}
function tap(delta) {
  if (repeated) { repeated = false; return; }
  step(delta);
}

// Elegir la hora tocándola: día, hora y minutos, solo con horarios disponibles.
const picking = ref(false);
const pickerDay = ref(0);
const pickerHour = ref(null);
const pickerDays = computed(() => {
  const seen = new Map();
  for (const slot of slots.value) {
    const offset = dayOffset(slot);
    if (!seen.has(offset)) seen.set(offset, { offset, label: offset === 0 ? 'Hoy' : offset === 1 ? 'Mañana' : slot.toLocaleDateString('es-AR', { weekday: 'long' }) });
  }
  return [...seen.values()];
});
const daySlots = computed(() => slots.value.filter(slot => dayOffset(slot) === pickerDay.value));
const pickerHours = computed(() => [...new Set(daySlots.value.map(slot => slot.getHours()))]);
const activeHour = computed(() => pickerHour.value ?? (dayOffset(selected.value) === pickerDay.value ? selected.value.getHours() : pickerHours.value[0]));
const slotAt = (hour, minute) => daySlots.value.find(slot => slot.getHours() === hour && slot.getMinutes() === minute);
const isSelected = (hour, minute) => slotAt(hour, minute)?.getTime() === selected.value.getTime();

watch(picking, open => {
  if (!open) return;
  pickerDay.value = dayOffset(selected.value);
  pickerHour.value = null;
});

function choose(hour, minute) {
  const slot = slotAt(hour, minute);
  if (!slot) return;
  const next = slots.value.findIndex(entry => entry.getTime() === slot.getTime());
  direction.value = next >= index.value ? 1 : -1;
  index.value = next;
  notice.value = '';
  picking.value = false;
}

// Arrastrar el punto del hilo: elige el horario disponible más cercano del día que se está viendo.
const track = ref(null);
const dragging = ref(false);
function pickFromPointer(event) {
  const box = track.value.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
  const minutes = dayRange.value.start + ratio * (dayRange.value.end - dayRange.value.start);
  const day = dayOffset(selected.value);
  let best = -1;
  slots.value.forEach((slot, i) => {
    if (dayOffset(slot) !== day) return;
    if (best < 0 || Math.abs(minutesOf(slot) - minutes) < Math.abs(minutesOf(slots.value[best]) - minutes)) best = i;
  });
  if (best >= 0 && best !== index.value) {
    direction.value = best > index.value ? 1 : -1;
    index.value = best;
    notice.value = '';
    navigator.vibrate?.(4);
  }
}
// Con el dedo, la hora cambia recién al deslizar de costado o al soltar un toque:
// así, apoyar el dedo en la barra para bajar por el carrito no la modifica.
const DRAG_THRESHOLD = 8;
let press = null;
function dragStart(event) {
  if (!event.isPrimary || event.button) return;
  press = { id: event.pointerId, x: event.clientX, y: event.clientY, index: index.value };
  if (event.pointerType !== 'touch') beginDrag(event);
}
function beginDrag(event) {
  dragging.value = true;
  track.value.setPointerCapture(event.pointerId);
  pickFromPointer(event);
}
function dragMove(event) {
  if (press?.id !== event.pointerId) return;
  if (dragging.value) return pickFromPointer(event);
  const x = Math.abs(event.clientX - press.x);
  const y = Math.abs(event.clientY - press.y);
  if (y > DRAG_THRESHOLD && y >= x) press = null;
  else if (x > DRAG_THRESHOLD) beginDrag(event);
}
function dragEnd(event) {
  if (press?.id !== event.pointerId) return;
  if (!dragging.value) pickFromPointer(event);
  press = null;
  dragging.value = false;
}
function dragCancel(event) {
  if (press?.id !== event.pointerId) return;
  if (dragging.value) index.value = press.index;
  press = null;
  dragging.value = false;
}
</script>

<style scoped>
.marker { transition: left 220ms cubic-bezier(0.34, 1.3, 0.64, 1), transform 120ms ease; }
.marker.dragging { transition: transform 120ms ease; transform: translate(-50%, -50%) scale(1.25); }

.reveal-enter-active, .reveal-leave-active { transition: opacity 160ms ease, transform 160ms ease; }
.reveal-enter-from, .reveal-leave-to { opacity: 0; transform: translateY(-4px); }

.word-enter-active, .word-leave-active { transition: opacity 140ms ease, transform 140ms ease; }
.word-enter-from { opacity: 0; transform: translateY(3px); }
.word-leave-to { opacity: 0; transform: translateY(-3px); }

.count-up-enter-active, .count-up-leave-active,
.count-down-enter-active, .count-down-leave-active { transition: opacity 100ms ease, transform 100ms ease; }
.count-up-enter-from, .count-down-leave-to { opacity: 0; transform: translateY(60%); }
.count-up-leave-to, .count-down-enter-from { opacity: 0; transform: translateY(-60%); }

@media (prefers-reduced-motion: reduce) {
  .marker, .marker.dragging, .reveal-enter-active, .reveal-leave-active, .word-enter-active, .word-leave-active,
  .count-up-enter-active, .count-up-leave-active,
  .count-down-enter-active, .count-down-leave-active { transition: none; }
}
</style>
