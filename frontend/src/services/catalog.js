import { reactive } from 'vue';

// Id del chip 'Ofertas': junta los productos tildados como En promoción.
export const OFFERS = 'ofertas';

// Búsqueda y categoría elegidas: se conservan al entrar a un producto y volver.
export const catalogView = reactive({ query: '', category: null });
