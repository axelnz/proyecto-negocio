const base = import.meta.env.BASE_URL;
const demoPath = `${base}demo`;

export const isDemo = window.location.pathname === demoPath || window.location.pathname.startsWith(`${demoPath}/`);
export const demoUrl = `${demoPath}/`;

// Borra lo cargado en este navegador: el demo vuelve a los productos de ejemplo.
export function resetDemo() {
  Object.keys(localStorage).filter(key => key.startsWith('almacen-mont.demo.')).forEach(key => localStorage.removeItem(key));
  window.location.assign(`${demoUrl}admin`);
}

export function storageKey(key) {
  return isDemo ? `almacen-mont.demo.${key}` : key;
}
