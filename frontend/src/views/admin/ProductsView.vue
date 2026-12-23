<template>
  <div class="pb-20">
    <div class="mb-4 flex items-center justify-between gap-3">
      <h1 class="text-2xl font-bold tracking-tight">Productos</h1>
      <router-link to="/admin/products/new" aria-label="Nuevo producto" class="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700">
        <PlusIcon class="h-5 w-5" aria-hidden="true" /> Nuevo
      </router-link>
    </div>

    <!-- Barra de Acción de Pedido (Sticky/Float) -->
    <div v-if="selectedIds.size > 0" class="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-lg bg-indigo-900 text-white p-4 rounded-3xl shadow-2xl flex items-center justify-between animate-in slide-in-from-bottom-10 duration-500 border border-indigo-700/50 backdrop-blur-md">
       <div class="flex items-center gap-3 pl-2">
          <div class="w-10 h-10 bg-indigo-500/30 rounded-full flex items-center justify-center text-xl">🛒</div>
          <div>
             <p class="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-300 leading-none mb-1">Seleccionados</p>
             <p class="text-xl font-black leading-none">{{ selectedIds.size }} productos</p>
          </div>
       </div>
       <button @click="isOrderModalOpen = true" class="bg-white text-indigo-900 px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-50 transition-all active:scale-95 shadow-xl">
          Generar Pedido
       </button>
    </div>

    <div v-if="feedback" :class="feedback.type === 'error' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'" class="p-4 rounded-xl border mb-6 shadow-sm font-medium">
      {{ feedback.msg }}
    </div>

    <div v-if="products.length" class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
      <div class="relative w-full max-w-md">
        <MagnifyingGlassIcon aria-hidden="true" class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />
        <input v-model="searchQuery" type="search" enterkeyhint="search" aria-label="Buscar productos" placeholder="Buscar por nombre, marca o proveedor"
          class="h-12 w-full rounded-xl border border-gray-300 bg-white pl-10 pr-3 text-base placeholder:text-gray-500" />
      </div>
      <p v-if="searchQuery.trim()" role="status" class="text-sm text-gray-600">{{ filteredProducts.length }} de {{ products.length }}</p>
    </div>

    <div v-if="products.length" role="group" aria-label="Filtrar productos" class="mb-4 grid max-w-md grid-cols-4 gap-1 rounded-2xl border border-gray-200 bg-white p-1">
      <button v-for="filter in filters" :key="filter.id" type="button" :aria-pressed="activeFilter === filter.id" @click="setFilter(filter.id)"
        class="min-h-14 min-w-0 rounded-xl py-1.5 transition-colors"
        :class="activeFilter === filter.id ? 'bg-primary-600 text-white' : 'text-gray-700 hover:bg-gray-100'">
        <span class="block text-lg font-bold leading-tight tabular-nums"
          :class="activeFilter !== filter.id && (filter.id === 'low-stock' && filter.count ? 'text-orange-700' : 'text-gray-900')">{{ filter.count }}</span>
        <span class="block text-xs font-semibold">{{ filter.label }}</span>
      </button>
    </div>

    <!-- Tabla -->
    <div class="bg-white shadow-xl rounded-3xl border border-gray-100 overflow-hidden">
      <div v-if="isLoading" class="p-20 text-center">
         <div class="inline-block w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mb-4"></div>
         <p class="text-gray-600 font-medium">Sincronizando inventario...</p>
      </div>
      
      <div v-else>
      <ul class="divide-y divide-gray-200 lg:hidden" aria-label="Productos">
        <li v-for="product in filteredProducts" :key="product.id" class="space-y-2 p-3">
          <div class="flex items-start gap-2">
            <label class="grid h-11 w-11 shrink-0 place-items-center rounded-lg">
              <input type="checkbox" :checked="selectedIds.has(product.id)" :aria-label="`Seleccionar ${product.name}`"
                class="h-5 w-5 accent-primary-600" @change="toggleSelection(product.id)" />
            </label>
            <div class="min-w-0 flex-1 py-1">
              <p class="break-words text-sm font-semibold">{{ product.name }}</p>
              <p class="text-sm text-gray-600">${{ Number(product.price).toLocaleString('es-AR') }}</p>
              <p v-if="isHidden(product)" class="mt-1 inline-flex items-center gap-1 rounded-md bg-gray-200 px-1.5 py-0.5 text-xs font-semibold text-gray-800"><EyeSlashIcon class="h-3.5 w-3.5" aria-hidden="true" /> Oculto</p>
            </div>
            <router-link :to="`/admin/products/${product.id}/edit`" :aria-label="`Editar ${product.name}`"
              class="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-gray-300 px-2 text-sm font-semibold hover:bg-gray-100">Editar</router-link>
            <button type="button" :aria-label="`Eliminar ${product.name}`" @click="productToDelete = product"
              class="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-gray-300 text-red-700 hover:bg-red-50">
              <TrashIcon class="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div class="inline-flex gap-1" role="group" :aria-label="`Stock de ${product.name}`">
            <button v-for="status in STOCK_STATUSES" :key="status.value" type="button"
              :aria-pressed="product.stock_status === status.value" :disabled="updatingRows[product.id]?.loading"
              :class="product.stock_status === status.value ? status.active : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'"
              class="min-h-11 rounded-lg border px-2 text-xs font-semibold disabled:opacity-60"
              @click="updateStock(product, status.value)">{{ status.label }}</button>
          </div>
          <span v-if="updatingRows[product.id]?.success" role="status" class="ml-2 text-sm text-green-800">Guardado</span>
        </li>
      </ul>
      <div v-if="!filteredProducts.length" class="px-4 py-8 text-center text-sm text-gray-600">{{ emptyMessage }}</div>
      <div v-else class="hidden overflow-x-auto lg:block">
        <table class="w-full text-left border-collapse whitespace-nowrap">
          <thead class="bg-gray-50/50 text-gray-400 border-b border-gray-100 uppercase text-[10px] font-black tracking-widest">
            <tr>
              <th class="p-5 w-10">
                 <input 
                   type="checkbox" 
                   :checked="isAllSelected" 
                   @change="toggleAll"
                   class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                 />
              </th>
              <th class="p-5">Producto</th>
              <th class="p-5">Proveedor / Marca</th>
              <th class="p-5 text-center">Stock</th>
              <th class="p-5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-50">
            <tr v-for="product in filteredProducts" :key="product.id" class="hover:bg-gray-50/50 transition duration-150 group" :class="{'bg-indigo-50/30': selectedIds.has(product.id)}">
              <td class="p-5">
                 <input 
                   type="checkbox" 
                   :checked="selectedIds.has(product.id)" 
                   @change="toggleSelection(product.id)"
                   class="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                 />
              </td>
              <td class="p-5" @click="toggleSelection(product.id)">
                <div class="font-bold text-gray-900 text-lg leading-tight cursor-pointer">{{ product.name }}</div>
                <div class="flex gap-2 mt-2">
                   <span v-if="isHidden(product)" class="inline-flex items-center gap-1 rounded-md bg-gray-200 px-1.5 py-0.5 text-xs font-semibold text-gray-800"><EyeSlashIcon class="h-3.5 w-3.5" aria-hidden="true" /> Oculto</span>
                   <span v-if="product.destacado" class="px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded-lg text-[10px] font-black uppercase tracking-tighter">Destacado</span>
                   <span v-if="product.en_promocion" class="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-lg text-[10px] font-black uppercase tracking-tighter">Promo</span>
                </div>
              </td>
              <td class="p-5">
                 <div class="text-sm font-bold text-gray-700">{{ product.supplier_name || '-- Sin Proveedor --' }}</div>
                 <div class="text-xs text-gray-400 font-medium italic mt-0.5">{{ product.brand_name || 'Sin marca' }}</div>
              </td>
              <!-- Celda Stock Editable -->
              <td class="p-5 text-center">
                 <div class="inline-flex items-center">
                    <div class="inline-flex gap-1" role="group" :aria-label="`Stock de ${product.name}`">
                      <button v-for="status in STOCK_STATUSES" :key="status.value" type="button"
                        :aria-pressed="product.stock_status === status.value" :disabled="updatingRows[product.id]?.loading"
                        :class="product.stock_status === status.value ? status.active : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'"
                        class="min-h-11 rounded-lg border px-2 text-xs font-semibold disabled:opacity-60"
                        @click="updateStock(product, status.value)">{{ status.label }}</button>
                    </div>
                    <div class="ml-2 w-5 flex items-center justify-center">
                       <span v-if="updatingRows[product.id]?.loading" class="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></span>
                       <span v-if="updatingRows[product.id]?.success" class="text-green-500 font-bold text-lg">✓</span>
                    </div>
                 </div>
              </td>
              <td class="p-5 text-right space-x-2">
                <router-link :to="`/admin/products/${product.id}/edit`" class="inline-flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-bold text-xs hover:bg-indigo-600 hover:text-white transition shadow-sm border-b-2 border-gray-200 hover:border-indigo-700">
                   Editar
                </router-link>
                <button type="button" :aria-label="`Eliminar ${product.name}`" @click="productToDelete = product"
                  title="Eliminar"
                  class="inline-flex items-center rounded-xl border-b-2 border-gray-200 bg-gray-100 px-2.5 py-2 align-middle text-red-700 shadow-sm transition hover:border-red-800 hover:bg-red-700 hover:text-white">
                  <TrashIcon class="h-4 w-4" aria-hidden="true" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        </div>
      </div>
    </div>

    <DeleteProductDialog :product="productToDelete" @close="productToDelete = null" @deleted="removeFromList" />

    <!-- Modal de Pedido -->
    <PurchaseOrderModal 
      :isOpen="isOrderModalOpen"
      :selectedProducts="selectedProductsForOrder"
      @close="isOrderModalOpen = false"
    />
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../../services/api';
import DeleteProductDialog from '../../components/admin/DeleteProductDialog.vue';
import PurchaseOrderModal from '../../components/admin/PurchaseOrderModal.vue';
import { STOCK_STATUSES } from '../../services/stock';
import { matchesSearch } from '../../services/search';
import { fillMissingThumbs } from '../../services/photos';
import { savesOrders } from '../../services/amplifyMode';
import { EyeSlashIcon, MagnifyingGlassIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline';

const route = useRoute();
const router = useRouter();

const products = ref([]);
// No aparece en la tienda ("Mostrar en la tienda" apagado).
const isHidden = product => !product.activo || !product.visible_en_web;
const searchQuery = ref('');
const isLoading = ref(true);
const feedback = ref(null);
const selectedIds = ref(new Set());
const isOrderModalOpen = ref(false);
const productToDelete = ref(null);

const updatingRows = reactive({});

// El filtro vive en la dirección (?filter=), así el inicio puede abrir Productos ya filtrado.
// Las condiciones son las mismas que usa el resumen del inicio.
const FILTERS = [
   { id: 'all', label: 'Todos', matches: () => true },
   { id: 'low-stock', label: 'Stock bajo', matches: p => p.activo && p.stock_status !== 'normal' },
   { id: 'promo', label: 'Ofertas', matches: p => Boolean(p.en_promocion) },
   { id: 'featured', label: 'Destacados', matches: p => Boolean(p.destacado) }
];
const currentFilter = computed(() => FILTERS.find(filter => filter.id === route.query.filter) ?? FILTERS[0]);
const activeFilter = computed(() => currentFilter.value.id);
const filters = computed(() => FILTERS.map(filter => ({ ...filter, count: products.value.filter(filter.matches).length })));

const filteredProducts = computed(() => products.value.filter(p =>
   currentFilter.value.matches(p) && matchesSearch(searchQuery.value, p.name, p.brand_name, p.supplier_name, p.category_name)));

const emptyMessage = computed(() => {
   const query = searchQuery.value.trim();
   const place = activeFilter.value === 'all' ? '' : ` en "${currentFilter.value.label}"`;
   if (query) return `No encontramos "${query}"${place}.`;
   return place ? `No hay productos${place}.` : 'Sin productos.';
});

const isAllSelected = computed(() => {
   return filteredProducts.value.length > 0 && filteredProducts.value.every(p => selectedIds.value.has(p.id));
});

const selectedProductsForOrder = computed(() => {
   return Array.from(selectedIds.value).map(id => products.value.find(p => p.id === id)).filter(Boolean);
});

const toggleSelection = (id) => {
   if (selectedIds.value.has(id)) {
      selectedIds.value.delete(id);
   } else {
      selectedIds.value.add(id);
   }
};

const toggleAll = () => {
   if (isAllSelected.value) {
      filteredProducts.value.forEach(p => selectedIds.value.delete(p.id));
   } else {
      filteredProducts.value.forEach(p => selectedIds.value.add(p.id));
   }
};

const setFilter = (id) => {
   if (id === activeFilter.value) return;
   router.replace({ query: id === 'all' ? {} : { filter: id } });
   selectedIds.value.clear();
};

const removeFromList = (id) => {
   const { name } = products.value.find(p => p.id === id);
   products.value = products.value.filter(p => p.id !== id);
   selectedIds.value.delete(id);
   showFeedback('success', `Eliminaste "${name}".`);
};

const fetchProducts = async () => {
  try {
    isLoading.value = true;
    const res = await api.get('/products');
    products.value = res.data.data;
  } catch (error) {
    showFeedback('error', 'Error al cargar inventario.');
  } finally {
    isLoading.value = false;
  }
};

const updateStock = async (product, status) => {
   if (product.stock_status === status || updatingRows[product.id]?.loading) return;

   const previous = product.stock_status;
   product.stock_status = status;
   updatingRows[product.id] = { loading: true, success: false };

   try {
      await api.put(`/products/${product.id}`, { stock_status: status });
      updatingRows[product.id].loading = false;
      updatingRows[product.id].success = true;
      setTimeout(() => { if (updatingRows[product.id]) updatingRows[product.id].success = false; }, 3000);
   } catch (error) {
      product.stock_status = previous;
      updatingRows[product.id].loading = false;
      showFeedback('error', 'Error al actualizar stock');
   }
};

const showFeedback = (type, msg) => {
  feedback.value = { type, msg };
  setTimeout(() => feedback.value = null, 4000);
};

onMounted(async () => {
  await fetchProducts();
  if (savesOrders) fillMissingThumbs();
});
</script>
