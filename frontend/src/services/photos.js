import api from './api';

// Fotos de productos, siempre en JPEG. La normal se ve en el detalle; la miniatura, en el catálogo.
const PHOTO = { side: 800, maxLength: 245760, qualities: [0.72, 0.45] };
// La de cada sabor: puede haber hasta 30 en un producto.
const OPTION_PHOTO = { side: 800, maxLength: 163840, qualities: [0.85, 0.7, 0.5, 0.35] };
const THUMB = { side: 400, maxLength: 61440, qualities: [0.7, 0.5, 0.35] };

// Devuelve la imagen como data URL, o '' si ni con la calidad más baja entra en el límite.
function toJpeg(source, width, height, { side, maxLength, qualities }) {
  const scale = Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { alpha: false });
  context.imageSmoothingQuality = 'high';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  for (const quality of qualities) {
    const image = canvas.toDataURL('image/jpeg', quality);
    if (image.length <= maxLength) return image;
  }
  return '';
}

export const compressPhoto = bitmap => toJpeg(bitmap, bitmap.width, bitmap.height, PHOTO);
export const compressOptionPhoto = bitmap => toJpeg(bitmap, bitmap.width, bitmap.height, OPTION_PHOTO);

// Sin miniatura el catálogo usa la foto normal, así que un fallo acá no impide guardar el producto.
export async function createThumb(photo) {
  if (!photo) return '';
  let bitmap;
  try {
    bitmap = await createImageBitmap(await (await fetch(photo)).blob());
    const thumb = toJpeg(bitmap, bitmap.width, bitmap.height, THUMB);
    // Una foto que ya es liviana sirve tal cual como miniatura.
    return thumb && thumb.length < photo.length ? thumb : photo.length <= THUMB.maxLength ? photo : '';
  } catch {
    return '';
  } finally {
    bitmap?.close();
  }
}

// Crea de a una las miniaturas de las fotos cargadas antes de que existieran. Se llama desde el panel.
let filling = false;
export async function fillMissingThumbs() {
  if (filling) return;
  filling = true;
  try {
    const { data } = await api.get('/products/missing-thumbs');
    for (const id of data.data) {
      const { data: product } = await api.get(`/products/${id}`);
      const thumb = await createThumb(product.data.photo);
      if (thumb) await api.patch(`/products/${id}/thumb`, { photo_thumb: thumb });
    }
  } catch (error) {
    console.error('No se pudieron crear las miniaturas pendientes:', error);
  } finally {
    filling = false;
  }
}
