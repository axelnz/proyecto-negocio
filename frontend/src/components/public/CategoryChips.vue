<template>
  <nav v-if="chips.length > 1" aria-label="Categorías" class="mt-2">
    <ul ref="list" class="flex flex-wrap gap-1.5 overflow-hidden sm:gap-2"
      :style="!expanded && limit === Infinity ? { maxHeight: `${twoRows}px` } : null">
      <li v-for="chip in shown" :key="chip.id ?? 'all'">
        <button type="button" :aria-pressed="modelValue === chip.id" class="chip" :class="chipClass(chip)" @click="emit('update:modelValue', chip.id)">
          <FireIcon v-if="chip.id === OFFERS" class="h-4 w-4" aria-hidden="true" />
          {{ chip.name }}
          <span v-if="chip.count" class="tabular-nums opacity-80">· {{ chip.count }}</span>
        </button>
      </li>
      <li v-if="hiddenCount || expanded">
        <button type="button" class="chip border-dashed border-primary-300 bg-white text-primary-700 hover:bg-primary-50" :aria-expanded="expanded"
          @click="expanded = !expanded">
          {{ expanded ? 'Ver menos' : `+${hiddenCount} más` }}
          <ChevronDownIcon class="h-4 w-4 transition-transform" :class="{ 'rotate-180': expanded }" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </nav>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { ChevronDownIcon, FireIcon } from '@heroicons/vue/24/outline';
import { OFFERS } from '../../services/catalog';

// Categorías en hasta dos filas, sin deslizar. Si no entran, el último lugar es "+N más".

const props = defineProps({
  categories: { type: Array, default: () => [] },
  offersCount: { type: Number, default: 0 },
  modelValue: { type: [Number, String], default: null }
});
const emit = defineEmits(['update:modelValue']);

const chips = computed(() => [
  { id: null, name: 'Todas' },
  ...(props.offersCount ? [{ id: OFFERS, name: 'Ofertas', count: props.offersCount }] : []),
  ...props.categories.map(category => ({ id: category.id, name: category.name }))
]);

const expanded = ref(false);
const limit = ref(Infinity);
const list = ref(null);
const twoRows = 2 * 44 + 8;

const shown = computed(() => {
  if (expanded.value || limit.value >= chips.value.length) return chips.value;
  const visible = chips.value.slice(0, limit.value);
  // La categoría elegida siempre a la vista.
  const active = chips.value.findIndex(chip => chip.id === props.modelValue);
  if (active >= limit.value) visible[visible.length - 1] = chips.value[active];
  return visible;
});
const hiddenCount = computed(() => expanded.value ? 0 : chips.value.length - shown.value.length);

// Medición: con todos los chips en pantalla, cuenta cuántos entran en dos filas
// y deja un lugar para "+N más".
async function measure() {
  if (expanded.value) return;
  limit.value = Infinity;
  await nextTick();
  const items = [...(list.value?.children ?? [])];
  if (!items.length) return;
  const top = items[0].offsetTop;
  const rows = [...new Set(items.map(item => item.offsetTop))].sort((a, b) => a - b);
  if (rows.length <= 2) return;
  const fits = items.filter(item => item.offsetTop - top <= rows[1] - top).length;
  limit.value = Math.max(1, fits - 1);
}

let observer;
let lastWidth = 0;
onMounted(() => {
  measure();
  observer = new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    if (width !== lastWidth) { lastWidth = width; measure(); }
  });
});
// La lista aparece cuando cargan las categorías: recién ahí se la observa.
watch(list, (element, previous) => {
  if (previous) observer?.unobserve(previous);
  if (element) observer?.observe(element);
});
onUnmounted(() => observer?.disconnect());
watch(chips, measure);
watch(expanded, open => { if (!open) measure(); });

function chipClass(chip) {
  const active = props.modelValue === chip.id;
  if (chip.id === OFFERS) return active ? 'border-amber-400 bg-amber-400 text-amber-950' : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100';
  return active ? 'border-primary-600 bg-primary-600 text-white shadow-sm' : 'border-gray-100 bg-gray-50 text-gray-700 hover:bg-primary-50';
}
</script>

<style scoped>
.chip {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.3rem;
  border-radius: 1rem;
  border-width: 1px;
  padding: 0 0.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.025em;
  transition: background-color 150ms, color 150ms, border-color 150ms;
}
@media (prefers-reduced-motion: reduce) { .chip { transition: none; } }
</style>
