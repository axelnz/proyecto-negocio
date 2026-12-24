import { reactive } from 'vue';

// Id del chip 'Ofertas': junta los productos tildados como En promoción.
export const OFFERS = 'ofertas';

// Búsqueda y categoría elegidas: se conservan al entrar a un producto y volver.
// Último catálogo cargado: al volver de un producto se muestra enseguida, sin consultar de nuevo la base.
// Se descarta al entrar al panel, donde pudo cambiar.
export const catalogCache = { at: 0, products: [], categories: [] };
export const CATALOG_FRESH_MS = 2 * 60000;

export const catalogView = reactive({ query: '', category: null });
