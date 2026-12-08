const base = import.meta.env.BASE_URL;
const demoPath = `${base}demo`;

export const isDemo = window.location.pathname === demoPath || window.location.pathname.startsWith(`${demoPath}/`);
export const demoUrl = `${demoPath}/`;

export function storageKey(key) {
  return isDemo ? `almacen-mont.demo.${key}` : key;
}
