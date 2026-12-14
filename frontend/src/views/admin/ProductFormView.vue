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

      <div class="grid grid-cols-2 gap-3">
        <label class="min-w-0">
          <span class="field-label">Precio ($)</span>
          <input v-model.number="form.price" type="number" inputmode="decimal" step="0.01" min="0" required class="product-field" />
        </label>
      </div>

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

      <div v-if="savesOrders">
        <label class="block">
          <span class="field-label">{{ isDemo ? 'Foto de prueba' : 'Foto del producto' }}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" class="product-field text-sm" @change="loadPhoto" />
        </label>
        <div v-if="photo" class="mt-2 flex items-center gap-2">
          <img :src="photo" alt="Foto del producto" class="h-16 w-16 rounded-lg border border-gray-200 object-contain" />
          <button type="button" class="min-h-11 px-2 text-sm font-semibold text-primary-700 underline" @click="photo = ''">Quitar foto</button>
        </div>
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
import { ref, reactive, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../../services/api';
import { isDemo } from '../../services/demoMode';
import { savesOrders } from '../../services/amplifyMode';
import { STOCK_STATUSES } from '../../services/stock';
import QuickCreateModal from '../../components/admin/QuickCreateModal.vue';

const route = useRoute();
const router = useRouter();

const isEditing = ref(false);
const isSaving = ref(false);
const feedback = ref(null);
const photo = ref('');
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
   activo: true
});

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
      if (savesOrders) photo.value = p.photo || '';
   } catch (error) {
      showFeedback('error', 'No se pudo consultar el producto.');
   }
};

const showFeedback = (type, msg) => {
  feedback.value = { type, msg };
  if(type === 'success') setTimeout(() => feedback.value = null, 3000);
};

async function loadPhoto(event) {
  const input = event.target;
  const [file] = input.files;
  if (!file || isReadingPhoto.value) return;

  isReadingPhoto.value = true;
  feedback.value = null;
  let bitmap;
  try {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Formato de foto inválido.');
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', 0.72);
    const compressed = image.length <= 245760 ? image : canvas.toDataURL('image/jpeg', 0.45);
    if (compressed.length > 245760) throw new Error('La foto es demasiado grande.');
    photo.value = compressed;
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
      const payload = { ...form };
      if (savesOrders) payload.photo = photo.value;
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
