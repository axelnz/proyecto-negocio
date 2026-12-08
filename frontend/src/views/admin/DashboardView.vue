<template>
  <div>
    <h1 class="text-3xl font-bold text-gray-900 mb-8">Inicio</h1>
    
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
      
      <!-- Card: Categorías -->
      <router-link 
        to="/admin/categories"
        class="bg-white p-3 sm:p-5 rounded-xl shadow-sm border-l-4 border-indigo-500 flex flex-col justify-between min-h-28 transition-all hover:shadow-md hover:scale-[1.02] cursor-pointer group"
      >
        <h3 class="text-xs font-bold text-gray-400 uppercase tracking-widest group-hover:text-indigo-600 transition-colors">Categorías</h3>
        <div v-if="isLoading" class="mt-2 text-indigo-500 animate-pulse font-medium text-lg">Cargando...</div>
        <div v-else class="flex items-baseline gap-2">
            <p class="text-3xl font-black text-gray-900 mt-2">{{ stats.totalCategories }}</p>
            <span class="text-xs text-gray-400 font-medium">rubros activos</span>
        </div>
      </router-link>

      <!-- Card: Stock Bajo -->
      <router-link 
        to="/admin/products?filter=low-stock"
        class="bg-white p-3 sm:p-5 rounded-xl shadow-sm border-l-4 border-red-500 flex flex-col justify-between min-h-28 transition-all hover:shadow-md hover:scale-[1.02] cursor-pointer group"
      >
        <h3 class="text-xs font-bold text-gray-400 uppercase tracking-widest group-hover:text-red-600 transition-colors">Stock Bajo</h3>
        <div v-if="isLoading" class="mt-2 text-red-500 animate-pulse font-medium text-lg">Cargando...</div>
        <div v-else class="flex flex-col">
            <p :class="stats.lowStockProducts > 0 ? 'text-red-600' : 'text-gray-900'" class="text-3xl font-black mt-2">{{ stats.lowStockProducts }}</p>
            <p class="text-xs text-red-400 font-bold mt-2 uppercase tracking-tighter">{{ stats.lowStockProducts > 0 ? '¡Reponer pronto!' : 'Todo en orden' }}</p>
        </div>
      </router-link>

      <!-- Card: Destacados -->
      <router-link 
        to="/admin/products?filter=featured"
        class="bg-white p-3 sm:p-5 rounded-xl shadow-sm border-l-4 border-yellow-400 flex flex-col justify-between min-h-28 transition-all hover:shadow-md hover:scale-[1.02] cursor-pointer group"
      >
        <h3 class="text-xs font-bold text-gray-400 uppercase tracking-widest group-hover:text-yellow-600 transition-colors">Destacados</h3>
        <div v-if="isLoading" class="mt-2 text-yellow-500 animate-pulse font-medium text-lg">Cargando...</div>
        <div v-else class="flex items-baseline gap-2">
            <p class="text-3xl font-black text-gray-900 mt-2">{{ stats.featuredProducts }}</p>
            <span class="text-xs text-gray-400 font-medium">en vidriera</span>
        </div>
      </router-link>

      <!-- Card: En Promoción -->
      <router-link 
        to="/admin/products?filter=promo"
        class="bg-white p-3 sm:p-5 rounded-xl shadow-sm border-l-4 border-blue-500 flex flex-col justify-between min-h-28 transition-all hover:shadow-md hover:scale-[1.02] cursor-pointer group"
      >
        <h3 class="text-xs font-bold text-gray-400 uppercase tracking-widest group-hover:text-blue-600 transition-colors">Ofertas</h3>
        <div v-if="isLoading" class="mt-2 text-blue-500 animate-pulse font-medium text-lg">Cargando...</div>
        <div v-else class="flex items-baseline gap-2">
            <p class="text-3xl font-black text-gray-900 mt-2">{{ stats.promotionProducts }}</p>
            <span class="text-xs text-gray-400 font-medium">activas</span>
        </div>
      </router-link>

    </div>

    <!-- Feedback de error si ocurre -->
    <div v-if="error" class="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl mb-8 flex items-center shadow-sm">
       <span class="mr-3 text-xl">⚠️</span>
       <span class="font-medium">{{ error }}</span>
    </div>

    <router-link to="/admin/products/new" class="inline-flex min-h-12 items-center rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700">Nuevo producto</router-link>
      </div>
</template>

<script setup>
import { ref, onMounted, reactive } from 'vue';
import api from '../../services/api';

const stats = reactive({
    totalCategories: 0,
    lowStockProducts: 0,
    featuredProducts: 0,
    promotionProducts: 0
});

const isLoading = ref(true);
const error = ref(null);

const fetchStats = async () => {
   try {
     isLoading.value = true;
     const { data } = await api.get('/dashboard/stats');
     Object.assign(stats, data.data);
   } catch (err) {
     console.error("Dashboard error:", err);
     error.value = err.response?.data?.error || 'Error de conexión con las estadísticas reales.';
   } finally {
     isLoading.value = false;
   }
};

onMounted(() => {
   fetchStats();
});
</script>
