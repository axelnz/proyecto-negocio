// Búsqueda de productos: ignora tildes y mayúsculas, y acepta palabras sueltas en cualquier orden.
const normalize = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function matchesSearch(query, ...fields) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = normalize(fields.filter(Boolean).join(' '));
  return words.every(word => text.includes(word));
}
