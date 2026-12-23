<template>
  <div class="mx-auto max-w-2xl">
    <router-link to="/admin/products" class="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary-600 hover:underline">
      <span aria-hidden="true">←</span> Productos
    </router-link>
    <h1 class="mb-4 text-2xl font-bold tracking-tight">{{ isEditing ? 'Editar producto' : 'Nuevo producto' }}</h1>

    <p v-if="feedback" role="status" :class="feedback.type === 'error' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'" class="mb-3 rounded-lg p-3 text-sm">{{ feedback.msg }}</p>

    <form @submit.prevent="saveProduct" class="space-y-4 rounded-2xl border border-gray-200 bg-white p-3 sm:p-5">
      <label class="block">
        <span class="field-label">Nombre</span>
        <input v-model="form.name" type="text" required class="product-field" placeholder="Ej: Coca-Cola 1.5L" />
      </label>

      <div class="grid grid-cols-2 items-end gap-3">
        <label class="min-w-0">
          <span class="field-label">Precio anterior <span class="font-normal text-gray-600">(oferta)</span></span>
          <input v-model.number="form.previous_price" type="number" inputmode="decimal" step="0.01" min="0" placeholder="Opcional" class="product-field" aria-describedby="previous-price-hint" />
        </label>
        <label class="min-w-0">
          <span class="field-label">Precio ($)</span>
          <input v-model.number="form.price" type="number" inputmode="decimal" step="0.01" min="0" required class="product-field" />
        </label>
      </div>
      <p v-if="hasPreviousPrice" id="previous-price-hint" class="-mt-2 rounded-lg px-3 py-2 text-sm"
        :class="formDiscount ? 'bg-green-50 text-green-900' : 'bg-amber-50 text-amber-900'">
        <template v-if="formDiscount">En la tienda se ve <strong>${{ Number(form.price).toLocaleString('es-AR') }}</strong> <s>${{ Number(form.previous_price).toLocaleString('es-AR') }}</s> <strong>−{{ formDiscount.percent }}%</strong> y queda en Ofertas.</template>
        <template v-else>Tiene que ser mayor al precio para que se vea la rebaja.</template>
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

      <label class="block">
        <span class="field-label">Categoría</span>
        <select v-model="form.category_id" @change="checkQuickCreate($event, 'category')" class="product-field">
          <option :value="null">Sin categoría</option>
          <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
          <option value="NEW">Crear categoría</option>
        </select>
      </label>

      <label class="block">
        <span class="field-label">Descripción <span class="font-normal text-gray-600">(opcional)</span></span>
        <textarea v-model="form.short_description" rows="2" class="product-field"></textarea>
      </label>

      <div>
        <div class="relative mb-1 flex items-center gap-1">
          <label for="new-option" class="text-sm font-semibold">Sabores para elegir <span class="font-normal text-gray-600">(opcional)</span></label>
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

      <div v-if="savesOrders">
        <p class="field-label">Fotos <span class="font-normal text-gray-600">(hasta {{ MAX_PHOTOS }} · la primera es la del catálogo)</span></p>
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

      <label class="check-field">
        <input v-model="form.visible_en_web" type="checkbox" class="h-5 w-5 accent-primary-600" />
        Mostrar en la tienda
      </label>

      <details class="border-t border-gray-200">
        <summary class="flex min-h-11 cursor-pointer items-center py-2 text-sm font-semibold text-primary-600">Más opciones <span aria-hidden="true" class="ml-2">⌄</span></summary>
        <div class="grid gap-3 py-2 sm:grid-cols-2">
          <label class="min-w-0">
            <span class="field-label">Marca</span>
            <select v-model="form.brand_id" @change="checkQuickCreate($event, 'brand')" class="product-field">
              <option :value="null">Sin marca</option>
              <option v-for="brand in brands" :key="brand.id" :value="brand.id">{{ brand.name }}</option>
              <option value="NEW">Crear marca</option>
            </select>
          </label>
          <label class="min-w-0">
            <span class="field-label">Proveedor</span>
            <select v-model="form.supplier_id" @change="checkQuickCreate($event, 'supplier')" class="product-field">
              <option :value="null">Sin proveedor</option>
              <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">{{ supplier.name }}</option>
              <option value="NEW">Crear proveedor</option>
            </select>
          </label>
          <label class="min-w-0">
            <span class="field-label">Etiqueta</span>
            <input v-model="form.custom_label" type="text" maxlength="50" placeholder="Ej: Nuevo" class="product-field" />
          </label>
          <label class="check-field">
            <input v-model="form.activo" type="checkbox" class="h-5 w-5 accent-primary-600" /> Activo
          </label>
          <label class="check-field">
            <input v-model="form.destacado" type="checkbox" class="h-5 w-5 accent-primary-600" /> Destacado
          </label>
          <label class="check-field">
            <input v-model="form.en_promocion" type="checkbox" class="h-5 w-5 accent-primary-600" /> En oferta
          </label>
        </div>
      </details>

      <button type="submit" :disabled="isSaving || isReadingPhoto" class="min-h-12 w-full rounded-xl bg-primary-600 px-4 font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
        {{ isSaving ? 'Guardando…' : (isEditing ? 'Guardar cambios' : 'Crear producto') }}
      </button>
    </form>

    <QuickCreateModal :is-open="quickModal.isOpen" :label="quickModal.label" :endpoint="quickModal.endpoint" @close="quickModal.isOpen = false" @created="onEntityCreated" />
  </div>
</template>

<script setup>
import { computed, ref, reactive, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../../services/api';
import { isDemo } from '../../services/demoMode';
import { savesOrders } from '../../services/amplifyMode';
import { MAX_PER_PRODUCT, STOCK_STATUSES } from '../../services/stock';
import { discountOf, MAX_CHOICES, MAX_OPTIONS, SALE_UNITS } from '../../services/productExtras';
import { compressOptionPhoto, compressPhoto, createThumb } from '../../services/photos';
import { ArrowLeftIcon, CameraIcon, PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/vue/24/outline';
import QuickCreateModal from '../../components/admin/QuickCreateModal.vue';
import InfoTip from '../../components/admin/InfoTip.vue';

const route = useRoute();
const router = useRouter();

const isEditing = ref(false);
const isSaving = ref(false);
const feedback = ref(null);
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

// Con precio anterior mayor, el producto pasa solo a Ofertas.
watch(formDiscount, discount => { if (discount) form.en_promocion = true; });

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

const checkQuickCreate = (event, type) => {
   if (event.target.value === 'NEW') {
      // Revertir selección temporalmente para que no quede "NEW" seleccionado si se cancela
      form[`${type}_id`] = null;
      
      quickModal.targetField = `${type}_id`;
      quickModal.isOpen = true;
      
      if (type === 'category') {
         quickModal.label = 'Categoría';
         quickModal.endpoint = '/categories';
      } else if (type === 'brand') {
         quickModal.label = 'Marca';
         quickModal.endpoint = '/brands';
      } else if (type === 'supplier') {
         quickModal.label = 'Proveedor';
         quickModal.endpoint = '/suppliers';
      }
   }
};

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
   
   showFeedback('success', `${quickModal.label} creada y seleccionada.`);
};

const loadProductData = async (targetId) => {
   try {
      const { data } = await api.get(`/products/${targetId}`);
      const p = data.data;
      form.id = p.id;
      form.name = p.name;
      form.category_id = p.category_id;
      form.brand_id = p.brand_id;
      form.supplier_id = p.supplier_id;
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
   } catch (error) {
      showFeedback('error', 'No se pudo consultar el producto.');
   }
};

const showFeedback = (type, msg) => {
  feedback.value = { type, msg };
  if(type === 'success') setTimeout(() => feedback.value = null, 3000);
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

const saveProduct = async () => {
   if (isSaving.value || isReadingPhoto.value) return;
   isSaving.value = true;
   feedback.value = null;

   try {
      if (newOption.value.trim() && !addOption()) return showFeedback('error', optionHint.value);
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
         setTimeout(() => router.push('/admin/products'), 1000);
      } else {
         await api.post('/products', payload);
         showFeedback('success', '¡Producto creado con éxito!');
         setTimeout(() => router.push('/admin/products'), 1000);
      }
   } catch (error) {
      showFeedback('error', error.response?.data?.error || 'Falló el guardado. Revisa los datos.');
   } finally {
      isSaving.value = false;
   }
};

onMounted(async () => {
   await loadSelects();
   if (route.params.id) {
     isEditing.value = true;
     await loadProductData(route.params.id);
   }
});
</script>

<style scoped>
.field-label {
  @apply mb-1 block text-sm font-semibold;
}
.product-field {
  @apply min-h-11 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-base;
}
.check-field {
  @apply flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-gray-300 p-3 text-sm font-medium;
}
</style>
