import { onBeforeUnmount, reactive, watch } from 'vue';

// Botón atrás del panel: sube un nivel (editar producto → Productos → Inicio) y en el Inicio
// pregunta antes de salir. Para eso el historial del navegador se mantiene igual a ese camino:
// bajar agrega una entrada, cambiar de sección la reemplaza y subir vuelve a la que ya estaba.
// Las ventanas abiertas y la pregunta de salida usan una entrada extra con la misma dirección
// (una "capa"): atrás la saca y la ventana se cierra.

const HOME = 'admin-dashboard';
const EXIT = 'salir';

const parentOf = name => {
  if (name === HOME) return null;
  if (name === 'admin-products-new' || name === 'admin-products-edit') return 'admin-products';
  return HOME;
};
const pathOf = name => {
  const path = [];
  for (let step = name; step; step = parentOf(step)) path.unshift(step);
  return path;
};
const isPanel = route => route.matched[0]?.path === '/admin';
const position = () => window.history.state?.position;

export const exitPrompt = reactive({ open: false });

let router;
const entries = new Map(); // posición en el historial → pantalla, solo lo visto desde que se cargó la página
const layers = []; // capas abiertas, de abajo hacia arriba
let internal = 0; // navegaciones propias en curso
const ownTargets = new Set(); // adónde van: esas no pasan por las reglas, las del usuario sí
let popping = false;
let leaving = false;
let arming = null;

const later = fn => setTimeout(fn);

async function own(method, location) {
  const target = router.resolve(location).fullPath;
  ownTargets.add(target);
  internal++;
  try { return await router[method](location); } finally { internal--; ownTargets.delete(target); }
}

// Vuelve atrás en el historial y espera a que el panel termine de cambiar de pantalla.
async function go(delta) {
  internal++;
  try {
    await new Promise(resolve => {
      const stop = router.afterEach(() => { stop(); resolve(); });
      router.go(delta);
    });
  } finally { internal--; }
}

function pushLayer(kind, onBack) {
  const layer = { kind, onBack, position: null };
  layers.push(layer);
  const { path, query, hash } = router.currentRoute.value;
  layer.ready = own('push', { path, query, hash, state: { layer: kind }, force: true })
    .then(failure => { if (!failure) layer.position = position(); else forget(layer); });
  return layer;
}

function forget(layer) {
  const index = layers.indexOf(layer);
  if (index >= 0) layers.splice(index, 1);
}

// Se cerró desde un botón: saca la entrada extra para que atrás no la tenga que recorrer.
async function dropLayer(layer) {
  forget(layer);
  await layer.ready;
  if (layer.position != null && position() === layer.position) await go(-1);
}

const trapArmed = () => router.currentRoute.value.name === HOME && window.history.state?.layer === EXIT;

function onExitBack() {
  if (router.currentRoute.value.name !== HOME || leaving) return;
  exitPrompt.open = !exitPrompt.open;
  later(armTrap);
}

// Si una preparación anterior se cortó (por ejemplo, por un toque), vuelve a intentar.
async function armTrap() {
  while (arming) await arming;
  if (leaving || router.currentRoute.value.name !== HOME || trapArmed()) return;
  arming = pushLayer(EXIT, onExitBack).ready.finally(() => { arming = null; });
  await arming;
}

// Vuelve a la entrada más cercana de esa pantalla. Si no está en el historial conocido
// (por ejemplo, después de recargar), arma el camino desde el Inicio.
async function climb(name) {
  const current = position();
  for (let index = current - 1; index >= 0; index--) {
    const entry = entries.get(index);
    if (!entry || !pathOf(entry).includes(name)) break;
    if (entry === name) return go(index - current);
  }
  await own('replace', { name: HOME });
  await armTrap();
  for (const step of pathOf(name).slice(1)) await own('push', { name: step });
}

async function moveTo(to, from) {
  const target = pathOf(to.name);
  const current = pathOf(from.name);
  let shared = 0;
  while (shared < target.length && target[shared] === current[shared]) shared++;

  if (from.name === HOME) await armTrap();
  if (target.length === current.length && shared === target.length - 1) {
    await own('replace', to.fullPath);
    return;
  }
  if (shared < current.length) await climb(target[shared - 1]);
  const rest = target.slice(shared);
  for (const [index, step] of rest.entries()) {
    await own('push', index === rest.length - 1 ? to.fullPath : { name: step });
  }
  if (!rest.length && router.currentRoute.value.fullPath !== to.fullPath) await own('replace', to.fullPath);
}

export function leavePanel() {
  exitPrompt.open = false;
  const trap = layers.find(layer => layer.kind === EXIT);
  leaving = true;
  layers.length = 0;
  // Si el panel es lo primero que se abrió en la pestaña no hay adónde volver: va a la tienda.
  if (trap?.position > 1) router.go(-2);
  else router.replace('/');
}

export function installAdminBack(appRouter) {
  router = appRouter;
  // Avisa que se apretó atrás antes de que corran las reglas (un "popstate" común llega tarde).
  router.options.history.listen(() => { popping = true; });

  router.beforeEach((to, from) => {
    if (ownTargets.has(to.fullPath) || popping || leaving || !isPanel(from) || to.name === from.name) return;
    if (!isPanel(to)) {
      if (from.name !== HOME || trapArmed()) return;
      later(async () => { await armTrap(); router.push(to.fullPath); });
      return false;
    }
    const target = pathOf(to.name);
    const isChild = target.length === pathOf(from.name).length + 1 && target.at(-2) === from.name;
    if (isChild && (from.name !== HOME || trapArmed())) return;
    later(() => moveTo(to, from));
    return false;
  });

  router.afterEach((to, from, failure) => {
    const wasPop = popping;
    popping = false;
    if (failure) return;
    if (!isPanel(to)) { leaving = false; layers.length = 0; return; }
    const here = position();
    entries.set(here, to.name);

    if (wasPop) {
      while (layers.length) {
        const top = layers.at(-1);
        if (top.position == null || top.position <= here) break;
        layers.pop();
        top.onBack();
      }
    }
    // Entrada de salida que quedó de antes (por ejemplo, tras recargar la página).
    if (trapArmed() && !layers.some(layer => layer.kind === EXIT)) {
      layers.unshift({ kind: EXIT, onBack: onExitBack, position: here, ready: Promise.resolve() });
    }
    if (to.name === HOME && !internal && navigator.userActivation?.hasBeenActive) later(armTrap);
  });

  // Sin un toque previo, el navegador puede saltear la entrada extra: se arma con el primer toque.
  const armOnTouch = () => { if (router.currentRoute.value.name === HOME) armTrap(); };
  window.addEventListener('pointerdown', armOnTouch, true);
  window.addEventListener('keydown', armOnTouch, true);
}

// Para ventanas: con una abierta, atrás la cierra en vez de cambiar de pantalla.
export function useBackCloses(isOpen, close) {
  let layer = null;
  watch(isOpen, open => {
    if (open && !layer) {
      layer = pushLayer('ventana', () => { layer = null; close(); });
    } else if (!open && layer) {
      const closing = layer;
      layer = null;
      dropLayer(closing);
    }
  });
  onBeforeUnmount(() => { if (layer) forget(layer); layer = null; });
}
