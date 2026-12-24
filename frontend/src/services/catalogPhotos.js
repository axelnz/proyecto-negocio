// Fotos del catálogo: se piden de a tandas, solo las que se van viendo, y quedan guardadas en el dispositivo.
// Cada foto se guarda con su versión: si la cambian en el panel, la versión cambia y se baja la nueva.
import api from './api';
import { isDemo } from './demoMode';

const STORE = 'mont-photos';
const BATCH = 24;
const memory = new Map();
const keyOf = ({ id, photo_version }) => `${id}-${photo_version}`;
const urlOf = key => `/_foto/${key}`;
// En el demo las fotos ya están en este navegador.
const savedPhotos = () => (isDemo || !('caches' in window) ? Promise.resolve(null) : caches.open(STORE).catch(() => null));

let queue = [];
let timer = null;

async function flush() {
  timer = null;
  const pending = queue;
  queue = [];
  for (let start = 0; start < pending.length; start += BATCH) {
    const batch = pending.slice(start, start + BATCH);
    try {
      const { data } = await api.get(`/public/products/photos/${batch.map(({ product }) => product.id).join(',')}`);
      const store = await savedPhotos();
      for (const { product, resolve } of batch) {
        const photo = data.data[product.id] ?? null;
        resolve(photo);
        if (photo) store?.put(urlOf(keyOf(product)), new Response(photo)).catch(() => {});
      }
    } catch (error) {
      batch.forEach(({ reject }) => reject(error));
    }
  }
}

async function find(product) {
  const saved = await savedPhotos().then(store => store?.match(urlOf(keyOf(product)))).catch(() => null);
  if (saved) return saved.text();
  return new Promise((resolve, reject) => {
    queue.push({ product, resolve, reject });
    timer ??= setTimeout(flush, 40);
  });
}

export function catalogPhoto(product) {
  const key = keyOf(product);
  if (!memory.has(key)) {
    const photo = find(product);
    memory.set(key, photo);
    // Si falló, se vuelve a pedir la próxima vez que se vea.
    photo.catch(() => memory.delete(key));
  }
  return memory.get(key);
}

// Borra las fotos guardadas de productos que ya no están o cambiaron.
export async function forgetOldPhotos(products) {
  const store = await savedPhotos();
  if (!store) return;
  const current = new Set(products.map(product => urlOf(keyOf(product))));
  const saved = await store.keys();
  await Promise.all(saved.filter(request => !current.has(new URL(request.url).pathname)).map(request => store.delete(request)));
}
