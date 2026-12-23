<template>
  <div class="mx-auto max-w-2xl lg:max-w-5xl">
    <router-link to="/admin/products" class="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary-600 hover:underline">
      <ArrowLeftIcon class="h-4 w-4" aria-hidden="true" /> Productos
    </router-link>
    <h1 class="mb-4 text-2xl font-bold tracking-tight">{{ isEditing ? 'Editar producto' : 'Nuevo producto' }}</h1>

    <p v-if="loadState === 'loading'" role="status" class="py-8 text-sm text-gray-600">Cargando producto…</p>
    <div v-else-if="loadState === 'error'" role="alert" class="rounded-2xl border border-gray-200 bg-white p-4 text-sm">
      <p>No se pudo cargar el producto. Revisá la conexión y probá de nuevo.</p>
      <button type="button" class="mt-2 min-h-11 font-semibold text-primary-700 underline" @click="load">Reintentar</button>
    </div>

    <form v-else @submit.prevent="saveProduct" class="lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-x-6">
      <div class="space-y-3">
        <section class="form-section" aria-labelledby="section-main">
          <h2 id="section-main" class="section-title">Lo principal</h2>
          <div v-if="savesOrders">
            <p class="field-label">Fotos <span class="font-normal text-gray-600">(hasta {{ MAX_PHOTOS }}; la primera es la del catálogo)</span></p>
            <ul class="mt-1 grid grid-cols-3 gap-2">
              <li v-for="(image, index) in photos" :key="image.slice(-24)" class="relative">
                <img :src="image" :alt="`Foto ${index + 1}`" class="aspect-square w-full rounded-xl border border-gray-200 bg-white object-contain" />
                <span v-if="index === 0" class="absolute left-1.5 top-1.5 rounded-md bg-primary-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">Principal</span>
                <div class="mt-1 flex justify-between">
                  <button v-if="index > 0" type="button" :aria-label="`Mover foto ${index + 1} antes`"
                    class="grid h-11 w-11 place-items-center rounded-lg text-gray-600 hover:bg-gray-100" @click="movePhoto(index, -1)">
                    <ArrowLeftIcon class="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span v-else></span>
                  <button type="button" :aria-label="`Quitar foto ${index + 1}`"
                    class="grid h-11 w-11 place-items-center rounded-lg text-gray-600 hover:bg-red-50 hover:text-red-700" @click="photos.splice(index, 1)">
                    <TrashIcon class="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
              <li v-if="photos.length < MAX_PHOTOS">
                <label class="grid aspect-square w-full cursor-pointer place-items-center rounded-xl border-2 border-dashed border-gray-300 text-center text-sm font-semibold text-primary-700 hover:bg-primary-50"
                  :class="{ 'opacity-60': isReadingPhoto }">
                  <span><PlusIcon class="mx-auto h-6 w-6" aria-hidden="true" />{{ isReadingPhoto ? 'Cargando…' : 'Agregar foto' }}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :disabled="isReadingPhoto" @change="loadPhoto" />
                </label>
              </li>
            </ul>
          </div>
          <label class="block">
            <span class="field-label">Nombre</span>
            <input v-model="form.name" type="text" required class="product-field" placeholder="Ej: Coca-Cola 1.5L" />
          </label>

          <label class="block">
            <span class="field-label">Categoría</span>
            <select v-model="form.category_id" class="product-field">
              <option :value="null">Sin categoría</option>
              <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
              <option value="NEW">Crear categoría</option>
            </select>
          </label>
          <label class="block">
            <span class="field-label">Descripción <span class="font-normal text-gray-600">(opcional)</span></span>
            <textarea v-model="form.short_description" rows="2" class="product-field"></textarea>
          </label>
        </section>

        <section class="form-section" aria-labelledby="section-price">
          <h2 id="section-price" class="section-title">Precio</h2>
          <div class="grid grid-cols-2 items-end gap-3">
            <label class="min-w-0">
              <span class="field-label">Precio ($)</span>
              <input v-model.number="form.price" type="number" inputmode="decimal" step="0.01" min="0" required class="product-field" />
            </label>
            <label class="min-w-0">
              <span class="field-label">Precio anterior</span>
              <input v-model.number="form.previous_price" type="number" inputmode="decimal" step="0.01" min="0" placeholder="Opcional" class="product-field" aria-describedby="previous-price-hint" />
            </label>
          </div>
          <p id="previous-price-hint" class="text-sm" :class="hasPreviousPrice && !formDiscount ? 'rounded-lg bg-amber-50 px-3 py-2 text-amber-900' : 'text-gray-600'">
            <template v-if="formDiscount">El cliente ve el precio anterior tachado y una rebaja del {{ formDiscount.percent }}%.</template>
            <template v-else-if="hasPreviousPrice">El precio anterior tiene que ser mayor al precio para que se vea la rebaja.</template>
            <template v-else>Si está rebajado, poné cuánto salía antes.</template>
          </p>

          <fieldset>
            <legend class="field-label">Se vende por</legend>
            <div class="grid grid-cols-2 gap-2">
              <button v-for="unit in SALE_UNITS" :key="unit.value" type="button" :aria-pressed="form.sale_unit === unit.value"
                :class="form.sale_unit === unit.value ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'"
                class="min-h-11 rounded-lg border px-2 text-sm font-semibold" @click="form.sale_unit = unit.value">{{ unit.label }}</button>
            </div>
            <p v-if="form.sale_unit === 'litro'" class="mt-1 text-xs text-gray-600">El precio es por litro y el cliente elige cuántos litros (hasta {{ MAX_PER_PRODUCT }}).</p>
          </fieldset>
          <SwitchField id="offer" v-model="form.en_promocion" label="Mostrar en Ofertas">
            {{ formDiscount ? 'Se prende solo cuando hay rebaja.' : 'Sirve también para promos sin precio anterior.' }}
          </SwitchField>
        </section>

        <section class="form-section" aria-labelledby="section-availability">
          <h2 id="section-availability" class="section-title">Disponibilidad</h2>
          <fieldset>
            <legend class="field-label">Stock</legend>
            <div class="grid grid-cols-3 gap-2">
              <button v-for="status in STOCK_STATUSES" :key="status.value" type="button"
                :aria-pressed="form.stock_status === status.value"
                :class="form.stock_status === status.value ? status.active : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'"
                class="min-h-11 rounded-lg border px-2 text-sm font-semibold"
                @click="form.stock_status = status.value">{{ status.label }}</button>
            </div>
          </fieldset>
          <SwitchField id="visible" v-model="shownInStore" label="Mostrar en la tienda">
            {{ shownInStore ? 'Los clientes lo ven.' : 'Está oculto: los clientes no lo ven ni lo pueden pedir.' }}
          </SwitchField>
        </section>

        <details class="form-details group" :open="flavorsOpen" @toggle="flavorsOpen = $event.target.open">
          <summary class="form-summary">
            <span class="min-w-0">
              <span class="block text-base font-bold">Sabores</span>
              <span class="block truncate text-sm text-gray-600">{{ flavorsSummary }}</span>
            </span>
            <ChevronDownIcon class="h-5 w-5 shrink-0 text-gray-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <div class="pb-4">
            <div>
              <div class="relative mb-1 flex items-center gap-1">
                <label for="new-option" class="text-sm font-semibold">Agregar sabores</label>
                <InfoTip id="options-help" label="Sabores para elegir">
                  Para productos que vienen en varios sabores, como alfajores o galletitas. Cargá cada sabor acá:
                  en la tienda, el cliente tiene que elegir antes de agregarlo al carrito, y en el pedido ves qué pidió.
                  Si puede combinar varios, como en 1/4 de helado, poné abajo hasta cuántos.
                  Si lo dejás vacío, el producto se vende como siempre.
                </InfoTip>
              </div>
              <ul v-if="form.options.length" class="mb-2 flex flex-wrap gap-2" aria-label="Sabores cargados">
                <li v-for="(option, index) in form.options" :key="option" class="inline-flex min-h-11 items-center gap-1 rounded-xl border border-primary-200 bg-primary-50 pl-3 text-sm font-semibold text-primary-900">
                  <button v-if="form.option_photos[option]" type="button" :aria-label="`Quitar la foto de ${option}`" class="relative -ml-2 h-10 w-10 shrink-0 rounded-lg" @click="delete form.option_photos[option]">
                    <img :src="form.option_photos[option]" alt="" class="h-full w-full rounded-lg border border-primary-200 bg-white object-contain" />
                    <span class="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-white text-red-700 shadow"><TrashIcon class="h-3 w-3" aria-hidden="true" /></span>
                  </button>
                  <label v-else-if="savesOrders" class="-ml-2 grid h-11 w-10 shrink-0 cursor-pointer place-items-center rounded-xl text-primary-700 hover:bg-primary-100 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-600/40">
                    <CameraIcon class="h-5 w-5" aria-hidden="true" />
                    <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" :aria-label="`Agregar foto de ${option}`" :disabled="isReadingPhoto" @change="loadOptionPhoto($event, option)" />
                  </label>
                  {{ option }}
                  <button type="button" :aria-label="`Quitar ${option}`" class="grid h-11 w-10 place-items-center rounded-xl text-primary-700 hover:bg-primary-100" @click="removeOption(index)">
                    <XMarkIcon class="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              </ul>
              <p v-if="form.options.length && savesOrders" class="mb-2 text-xs text-gray-600">Con la cámara le ponés una foto a cada sabor: el cliente la ve al tocarlo.</p>
              <div v-if="form.options.length < MAX_OPTIONS" class="flex gap-2">
                <input id="new-option" v-model="newOption" type="text" maxlength="600" enterkeyhint="done" placeholder="Ej: Chocolate" class="product-field" aria-describedby="options-hint" @keydown.enter.prevent="addOption" />
                <button type="button" class="min-h-11 shrink-0 rounded-lg border border-primary-600 px-4 text-sm font-semibold text-primary-700 hover:bg-primary-50" @click="addOption">Agregar</button>
              </div>
              <p id="options-hint" class="mt-1 text-xs text-gray-600">{{ optionHint || 'Podés escribir varios juntos, separados por coma.' }}</p>
              <label v-if="form.options.length > 1" class="mt-3 block">
                <span class="field-label">¿Cuántos sabores puede elegir el cliente?</span>
                <select v-model.number="form.max_options" class="product-field">
                  <option v-for="count in choiceCounts" :key="count" :value="count">{{ count === 1 ? 'Uno solo' : `Hasta ${count}` }}</option>
                </select>
              </label>
            </div>
          </div>
        </details>

        <section class="form-section" aria-labelledby="section-highlight">
          <h2 id="section-highlight" class="section-title">Destacar en la tienda</h2>
          <SwitchField id="featured" v-model="form.destacado" label="Mostrar entre los primeros">Aparece arriba en la tienda, con los demás destacados.</SwitchField>
          <label class="block">
            <span class="field-label">Cartelito en la foto <span class="font-normal text-gray-600">(opcional)</span></span>
            <input v-model.trim="form.custom_label" type="text" maxlength="50" placeholder="Ej: Nuevo" class="product-field" aria-describedby="label-hint" />
            <span v-if="form.custom_label && form.en_promocion" id="label-hint" class="mt-1 block rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Se ve en lugar de "{{ offerLabel(form) }}". Para que se vea la oferta, dejalo vacío.</span>
          </label>
        </section>

        <details class="form-details group">
          <summary class="form-summary">
            <span class="min-w-0">
              <span class="block text-base font-bold">Marca y proveedor</span>
              <span class="block truncate text-sm text-gray-600">{{ sourceSummary }}</span>
            </span>
            <ChevronDownIcon class="h-5 w-5 shrink-0 text-gray-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <div class="grid gap-3 pb-4 sm:grid-cols-2">
            <label class="min-w-0">
              <span class="field-label">Marca</span>
              <select v-model="form.brand_id" class="product-field">
                <option :value="null">Sin marca</option>
                <option v-for="brand in brands" :key="brand.id" :value="brand.id">{{ brand.name }}</option>
                <option value="NEW">Crear marca</option>
              </select>
            </label>
            <label class="min-w-0">
              <span class="field-label">Proveedor</span>
              <select v-model="form.supplier_id" class="product-field">
                <option :value="null">Sin proveedor</option>
                <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">{{ supplier.name }}</option>
                <option value="NEW">Crear proveedor</option>
              </select>
            </label>
            <p class="text-sm text-gray-600 sm:col-span-2">La marca se ve en la tienda. El proveedor, solo en el panel.</p>
          </div>
        </details>
      </div>

      <aside aria-labelledby="preview-title" class="hidden lg:sticky lg:top-0 lg:block">
        <h2 id="preview-title" class="section-title mb-2">Así lo ve el cliente</h2>
        <ProductCardPreview :product="form" :photo="photos[0]" :hidden="!shownInStore" />
        <p v-if="!shownInStore" class="mt-2 text-sm text-gray-600">Ahora está oculto.</p>
      </aside>

      <!-- Siempre a mano: el resultado de guardar sale acá, al lado del botón. -->
      <div class="sticky bottom-0 z-10 -mx-3 -mb-3 mt-4 border-t border-gray-200 bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:-mb-6 sm:rounded-t-2xl sm:border-x md:-bottom-6 lg:col-start-1">
        <p v-if="feedback" :role="feedback.type === 'error' ? 'alert' : 'status'" :class="feedback.type === 'error' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'" class="mb-2 rounded-lg p-3 text-sm">{{ feedback.msg }}</p>
        <div class="flex gap-2">
          <button type="button" class="min-h-12 shrink-0 rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-primary-700 hover:bg-primary-50 lg:hidden" @click="previewSheet.open()">Vista previa</button>
          <button type="submit" :disabled="isSaving || isSaved || isReadingPhoto" class="min-h-12 min-w-0 flex-1 rounded-xl bg-primary-600 px-4 font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
            {{ isSaving ? 'Guardando…' : (isEditing ? 'Guardar cambios' : 'Crear producto') }}
          </button>
        </div>
      </div>
    </form>

    <PreviewSheet ref="previewSheet">
      <ProductCardPreview class="mx-auto" :product="form" :photo="photos[0]" :hidden="!shownInStore" />
      <p v-if="!shownInStore" class="mt-3 text-center text-sm text-gray-700">Ahora está oculto: los clientes no lo ven.</p>
    </PreviewSheet>
    <UnsavedChangesDialog :has-changes="hasChanges" />
    <QuickCreateModal :is-open="quickModal.isOpen" :label="quickModal.label" :endpoint="quickModal.endpoint" @close="quickModal.isOpen = false" @created="onEntityCreated" />
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../../services/api';
import { savesOrders } from '../../services/amplifyMode';
import { MAX_PER_PRODUCT, STOCK_STATUSES } from '../../services/stock';
import { discountOf, MAX_CHOICES, MAX_OPTIONS, offerLabel, SALE_UNITS } from '../../services/productExtras';
import { compressOptionPhoto, compressPhoto, createThumb } from '../../services/photos';
import { ArrowLeftIcon, CameraIcon, ChevronDownIcon, PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/vue/24/outline';
import QuickCreateModal from '../../components/admin/QuickCreateModal.vue';
import InfoTip from '../../components/admin/InfoTip.vue';
import PreviewSheet from '../../components/admin/PreviewSheet.vue';
import ProductCardPreview from '../../components/admin/ProductCardPreview.vue';
import SwitchField from '../../components/admin/SwitchField.vue';
import UnsavedChangesDialog from '../../components/admin/UnsavedChangesDialog.vue';

const route = useRoute();
const router = useRouter();

const isEditing = ref(Boolean(route.params.id));
const loadState = ref('loading'); // 'loading', 'ready' o 'error'
const isSaving = ref(false);
const isSaved = ref(false);
const feedback = ref(null);
const previewSheet = ref(null);
// Fotos del producto: la primera es la principal (catálogo); las demás se ven en el detalle.
const MAX_PHOTOS = 3;
const photos = ref([]);
function movePhoto(index, delta) {
  const list = photos.value;
  [list[index], list[index + delta]] = [list[index + delta], list[index]];
}
const isReadingPhoto = ref(false);

// Colecciones para Selects
const categories = ref([]);
const brands = ref([]);
const suppliers = ref([]);

// Estado para el Modal de Creación Rápida
const quickModal = reactive({
   isOpen: false,
   label: '',
   endpoint: '',
   targetField: '' // 'category_id', 'brand_id' o 'supplier_id'
});

// State Formulario Centralizado
const form = reactive({
   id: null,
   name: '',
   category_id: null,
   brand_id: null,
   supplier_id: null,
   price: 0,
   stock_status: 'normal',
   visible_en_web: true,
   destacado: false,
   en_promocion: false,
   custom_label: '',
   short_description: '',
   activo: true,
   previous_price: '',
   sale_unit: 'unidad',
   options: [],
   max_options: 1,
   option_photos: {}
});

const newOption = ref('');
const optionHint = ref('');
const hasPreviousPrice = computed(() => form.previous_price !== '' && form.previous_price != null);
const formDiscount = computed(() => discountOf(form));

// Con rebaja, el producto pasa solo a Ofertas; si la rebaja se borra, vuelve a como estaba.
let offerWithoutDiscount = false;
watch(() => Boolean(formDiscount.value), hasDiscount => {
  if (loadState.value !== 'ready') return;
  if (hasDiscount) offerWithoutDiscount = form.en_promocion;
  form.en_promocion = hasDiscount || offerWithoutDiscount;
});

// "activo" y "visible_en_web" ocultan por igual: acá son un solo interruptor.
// Apagarlo toca solo la visibilidad; prenderlo corrige también los que habían quedado inactivos.
const shownInStore = computed({
  get: () => form.activo && form.visible_en_web,
  set: shown => {
    form.visible_en_web = shown;
    if (shown) form.activo = true;
  }
});

const flavorsOpen = ref(false);
const flavorsSummary = computed(() => {
  const count = form.options.length;
  if (!count) return 'No tiene. Tocá para agregar.';
  const choice = form.max_options > 1 ? `, elige hasta ${form.max_options}` : '';
  return `${count} ${count === 1 ? 'sabor' : 'sabores'}${choice}`;
});

const nameIn = (list, id) => list.find(entry => entry.id === id)?.name;
const sourceSummary = computed(() =>
  [nameIn(brands.value, form.brand_id), nameIn(suppliers.value, form.supplier_id)].filter(Boolean).join(' · ') || 'Sin marca ni proveedor');

// Para avisar antes de salir: compara con lo último cargado o guardado.
let savedState = '';
const currentState = () => JSON.stringify([form, photos.value, newOption.value.trim()]);
const hasChanges = () => loadState.value === 'ready' && currentState() !== savedState;

// Si hoy hay menos sabores que el máximo guardado, igual se muestra para no perderlo.
const choiceCounts = computed(() => Math.max(form.max_options, Math.min(MAX_CHOICES, form.options.length)));

// Acepta uno o varios separados por coma. Lo que no se pudo agregar queda escrito, con el motivo.
function addOption() {
  const pending = [];
  optionHint.value = '';
  for (const option of newOption.value.split(',').map(entry => entry.trim().replace(/\s+/g, ' ')).filter(Boolean)) {
    if (form.options.some(entry => entry.toLowerCase() === option.toLowerCase())) optionHint.value = `"${option}" ya está cargado.`;
    else if (option.length > 30) optionHint.value = `"${option}" es muy largo: hasta 30 letras.`;
    else if (form.options.length >= MAX_OPTIONS) optionHint.value = `Podés cargar hasta ${MAX_OPTIONS} sabores.`;
    else { form.options.push(option); continue; }
    pending.push(option);
  }
  newOption.value = pending.join(', ');
  return !pending.length;
}

function removeOption(index) {
  const [option] = form.options.splice(index, 1);
  delete form.option_photos[option];
}

const loadSelects = async () => {
   try {
      const [catRes, brandRes, supRes] = await Promise.all([
         api.get('/categories'),
         api.get('/brands'),
         api.get('/suppliers')
      ]);
      categories.value = catRes.data.data;
      brands.value = brandRes.data.data;
      suppliers.value = supRes.data.data;
   } catch (error) {
     console.error("Error al cargar selects", error);
   }
};

// "Crear…" en un selector abre la ventana y deja lo que estaba elegido, por si se cancela.
const QUICK_CREATE = {
   category_id: { label: 'Categoría', endpoint: '/categories' },
   brand_id: { label: 'Marca', endpoint: '/brands' },
   supplier_id: { label: 'Proveedor', endpoint: '/suppliers' }
};
for (const [field, options] of Object.entries(QUICK_CREATE)) {
   watch(() => form[field], (value, previous) => {
      if (value !== 'NEW') return;
      form[field] = previous;
      Object.assign(quickModal, options, { targetField: field, isOpen: true });
   });
}

const onEntityCreated = (newEntity) => {
   // Agregar al estado local sin recargar todo el backend
   if (quickModal.targetField === 'category_id') {
      categories.value.push(newEntity);
      categories.value.sort((a,b) => a.name.localeCompare(b.name));
   } else if (quickModal.targetField === 'brand_id') {
      brands.value.push(newEntity);
      brands.value.sort((a,b) => a.name.localeCompare(b.name));
   } else if (quickModal.targetField === 'supplier_id') {
      suppliers.value.push(newEntity);
      suppliers.value.sort((a,b) => a.name.localeCompare(b.name));
   }

   // Auto-seleccionar el nuevo registro
   form[quickModal.targetField] = newEntity.id;
   
   showFeedback('success', `Listo: quedó elegido "${newEntity.name}".`);
};

const loadProductData = async (targetId) => {
   const { data } = await api.get(`/products/${targetId}`);
   const p = data.data;
   form.id = p.id;
   form.name = p.name;
   form.category_id = p.category_id ?? null;
   form.brand_id = p.brand_id ?? null;
   form.supplier_id = p.supplier_id ?? null;
   form.price = Number(p.price);
   form.stock_status = p.stock_status || 'normal';
   form.visible_en_web = !!p.visible_en_web;
   form.destacado = !!p.destacado;
   form.en_promocion = !!p.en_promocion;
   form.custom_label = p.custom_label || '';
   form.short_description = p.short_description || '';
   form.activo = !!p.activo;
   form.previous_price = p.previous_price == null ? '' : Number(p.previous_price);
   form.sale_unit = p.sale_unit === 'litro' ? 'litro' : 'unidad';
   form.options = Array.isArray(p.options) ? [...p.options] : [];
   form.max_options = Number(p.max_options) || 1;
   form.option_photos = { ...p.option_photos };
   if (savesOrders) photos.value = [p.photo, ...(p.extra_photos ?? [])].filter(Boolean);
};

const showFeedback = (type, msg) => {
  feedback.value = { type, msg };
  if (type === 'success') setTimeout(() => { if (feedback.value?.msg === msg) feedback.value = null; }, 3000);
};

const loadPhoto = event => readPhoto(event.target, compressPhoto, photo => {
  if (photos.value.length < MAX_PHOTOS) photos.value.push(photo);
});
const loadOptionPhoto = (event, option) => readPhoto(event.target, compressOptionPhoto, photo => {
  if (form.options.includes(option)) form.option_photos[option] = photo;
});

async function readPhoto(input, compress, save) {
  const [file] = input.files;
  if (!file || isReadingPhoto.value) return;

  isReadingPhoto.value = true;
  feedback.value = null;
  let bitmap;
  try {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Formato de foto inválido.');
    bitmap = await createImageBitmap(file);
    const compressed = compress(bitmap);
    if (!compressed) throw new Error('La foto es demasiado grande.');
    save(compressed);
  } catch (error) {
    const message = error.message === 'La foto es demasiado grande.' ? error.message : 'Elegí una foto válida en JPG, PNG o WebP.';
    showFeedback('error', message);
  } finally {
    bitmap?.close();
    input.value = '';
    isReadingPhoto.value = false;
  }
}

let returnTimer;
onBeforeUnmount(() => clearTimeout(returnTimer));

const saveProduct = async () => {
   if (isSaving.value || isSaved.value || isReadingPhoto.value) return;
   isSaving.value = true;
   feedback.value = null;

   try {
      if (newOption.value.trim() && !addOption()) {
         flavorsOpen.value = true;
         return showFeedback('error', optionHint.value);
      }
      const payload = { ...form };
      if (savesOrders) {
        payload.photo = photos.value[0] ?? '';
        payload.photo_thumb = await createThumb(payload.photo);
        payload.extra_photos = photos.value.slice(1);
      }
      payload.previous_price = hasPreviousPrice.value ? Number(form.previous_price) : null;
      if (!payload.category_id) payload.category_id = null;
      if (!payload.brand_id) payload.brand_id = null;
      if (!payload.supplier_id) payload.supplier_id = null;

      if (isEditing.value) {
         await api.put(`/products/${form.id}`, payload);
         showFeedback('success', '¡Producto actualizado!');
      } else {
         await api.post('/products', payload);
         showFeedback('success', '¡Producto creado con éxito!');
      }
      isSaved.value = true;
      savedState = currentState();
      returnTimer = setTimeout(() => router.push('/admin/products'), 1000);
   } catch (error) {
      showFeedback('error', error.response?.data?.error || 'Falló el guardado. Revisá los datos.');
   } finally {
      isSaving.value = false;
   }
};

async function load() {
   loadState.value = 'loading';
   await loadSelects();
   try {
      if (isEditing.value) await loadProductData(route.params.id);
   } catch (error) {
      loadState.value = 'error';
      return;
   }
   await nextTick();
   savedState = currentState();
   loadState.value = 'ready';
}

onMounted(load);
</script>

<style scoped>
.field-label {
  @apply mb-1 block text-sm font-semibold;
}
.product-field {
  @apply min-h-11 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-base;
  scroll-margin: 5rem 0 8rem;
}
.form-section {
  @apply space-y-4 rounded-2xl border border-gray-200 bg-white p-4;
}
.form-details {
  @apply rounded-2xl border border-gray-200 bg-white px-4;
}
.form-summary {
  @apply flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 rounded-lg py-3;
}
.form-summary::-webkit-details-marker {
  display: none;
}
.section-title {
  @apply text-base font-bold;
}
</style>
