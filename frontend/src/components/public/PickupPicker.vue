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
        <div role="group" aria-label="Hora de retiro" class="ml-auto flex h-11 items-center rounded-xl border-2 border-primary-600 bg-white p-0.5">
          <button type="button" :disabled="index === 0" aria-label="15 minutos antes"
            class="grid h-full aspect-square place-items-center rounded-lg text-primary-700 hover:bg-primary-50 active:scale-90 disabled:text-gray-300 disabled:hover:bg-transparent"
            @pointerdown="hold(-1)" @pointerup="release" @pointerleave="release" @pointercancel="release" @click="tap(-1)">
            <MinusIcon class="h-4 w-4" aria-hidden="true" />
          </button>

          <input v-if="typing" ref="timeInput" type="time" step="900" :value="toInput(selected)" aria-label="Escribí la hora de retiro"
            class="h-full w-[4.6rem] rounded-md border-0 bg-primary-50 px-1 text-center text-lg font-black tabular-nums text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-400"
            @change="typed($event.target.value)" @blur="typing = false" @keydown.enter.prevent="typing = false" @keydown.esc="typing = false" />
          <button v-else type="button" :aria-label="`${formatTime(selected)}. Tocá para escribir otra hora`"
            class="relative h-full w-[3.8rem] overflow-hidden rounded-md text-center text-lg font-black tabular-nums text-gray-900 hover:bg-primary-50"
            @click="startTyping">
            <Transition :name="direction > 0 ? 'count-up' : 'count-down'" mode="out-in">
              <span :key="selected.getTime()" class="inline-block underline decoration-primary-300 decoration-dotted decoration-2 underline-offset-4">{{ formatTime(selected) }}</span>
            </Transition>
          </button>

          <button type="button" :disabled="index === slots.length - 1" aria-label="15 minutos después"
            class="grid h-full aspect-square place-items-center rounded-lg bg-primary-600 text-white hover:bg-primary-700 active:scale-90 disabled:bg-gray-200 disabled:text-gray-500"
            @pointerdown="hold(1)" @pointerup="release" @pointerleave="release" @pointercancel="release" @click="tap(1)">
            <PlusIcon class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <!-- Hilo del día: turnos abiertos y dónde cae la hora elegida. Solo decorativo. -->
      <div class="relative mt-3 h-1.5 rounded-full bg-gray-200" aria-hidden="true">
        <span v-for="(segment, i) in daySegments" :key="i" class="absolute inset-y-0 rounded-full bg-primary-200"
          :style="{ left: `${segment.left}%`, width: `${segment.width}%` }"></span>
        <span class="marker absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary-600 shadow"
          :style="{ left: `${markerLeft}%` }"></span>
      </div>

      <p class="mt-2 min-h-5 text-sm" :class="hint.warn ? 'text-amber-800' : 'text-gray-600'" aria-live="polite">
        <Transition name="word" mode="out-in"><span :key="hint.text">{{ hint.text }}</span></Transition>
      </p>
    </template>
  </fieldset>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { MinusIcon, PlusIcon } from '@heroicons/vue/24/outline';
import { formatTime, normalizeHours, slotDays } from '../../services/pickup';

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
  if (index.value === 0 && dayOffset(selected.value) > 0) return { text: 'Ahora estamos cerrados: elegí un horario para cuando abramos.', warn: true };
  const minutes = Math.round((selected.value - now.value) / 60000);
  if (dayOffset(selected.value) > 0 || minutes > 240) return { text: 'Tocá la hora para escribirla.', warn: false };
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
  const { ranges } = normalizeHours(props.hours);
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

// Escribir la hora a mano: se busca el horario disponible más cercano de ese día.
const typing = ref(false);
const timeInput = ref(null);
const toInput = date => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

async function startTyping() {
  typing.value = true;
  await nextTick();
  timeInput.value?.focus();
  try { timeInput.value?.showPicker?.(); } catch { /* algunos navegadores no lo permiten */ }
}

function typed(value) {
  typing.value = false;
  notice.value = '';
  const [hours, minutes] = value.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return;
  const wanted = hours * 60 + minutes;
  const day = dayOffset(selected.value);
  const sameDay = slots.value.map((slot, i) => ({ slot, i })).filter(entry => dayOffset(entry.slot) === day);
  const later = sameDay.find(entry => minutesOf(entry.slot) >= wanted);
  const chosen = later ?? sameDay.at(-1);
  if (!chosen) return;

  direction.value = chosen.i >= index.value ? 1 : -1;
  index.value = chosen.i;
  const got = minutesOf(chosen.slot);
  if (!later) flash(`Ese día el último horario es ${formatTime(chosen.slot)}`);
  else if (chosen === sameDay[0] && got - wanted >= 15) {
    flash(chosen.i === 0 && day === 0 ? `Lo antes posible es ${formatTime(chosen.slot)}` : `Ese día abrimos a las ${formatTime(chosen.slot)}`);
  }
  else if (got - wanted >= 15) flash(`A esa hora está cerrado: te pusimos ${formatTime(chosen.slot)}`);
}
</script>

<style scoped>
.marker { transition: left 220ms cubic-bezier(0.34, 1.3, 0.64, 1); }

.word-enter-active, .word-leave-active { transition: opacity 140ms ease, transform 140ms ease; }
.word-enter-from { opacity: 0; transform: translateY(3px); }
.word-leave-to { opacity: 0; transform: translateY(-3px); }

.count-up-enter-active, .count-up-leave-active,
.count-down-enter-active, .count-down-leave-active { transition: opacity 100ms ease, transform 100ms ease; }
.count-up-enter-from, .count-down-leave-to { opacity: 0; transform: translateY(60%); }
.count-up-leave-to, .count-down-enter-from { opacity: 0; transform: translateY(-60%); }

@media (prefers-reduced-motion: reduce) {
  .marker, .word-enter-active, .word-leave-active,
  .count-up-enter-active, .count-up-leave-active,
  .count-down-enter-active, .count-down-leave-active { transition: none; }
}
</style>
