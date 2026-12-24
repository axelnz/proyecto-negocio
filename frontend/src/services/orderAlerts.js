// Avisos de pedidos nuevos en este dispositivo, aunque el panel esté cerrado.
// El navegador guarda el permiso; la base, a qué dispositivos avisar; y functions/avisos los manda.
import { reactive } from 'vue';
import api from './api';
import { isDemo, storageKey } from './demoMode';
import { usesAmplify } from './amplifyMode';

const publicKey = import.meta.env.VITE_PUSH_PUBLIC_KEY;
const demoKey = storageKey('alerts');

// Mientras la función no esté publicada, el panel no ofrece los avisos.
export const alertsAvailable = isDemo || Boolean(usesAmplify && publicKey && import.meta.env.VITE_PUSH_URL);

// checking | unsupported | install (iPhone sin instalar) | off | blocked | on
export const alerts = reactive({ status: 'checking', busy: false, error: '' });

const base = import.meta.env.BASE_URL;
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const supported = () => 'serviceWorker' in navigator && 'Notification' in window && (isDemo || 'PushManager' in window);

const registration = () => navigator.serviceWorker.getRegistration(base);

async function register() {
  await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
  return navigator.serviceWorker.ready;
}

function save(subscription) {
  const { endpoint, keys } = subscription.toJSON();
  return api.post('/alerts', { endpoint, p256dh: keys.p256dh, auth: keys.auth });
}

export async function checkAlerts() {
  if (!alertsAvailable) return;
  if (!supported()) {
    alerts.status = isApple && !isInstalled() ? 'install' : 'unsupported';
    return;
  }
  if (Notification.permission === 'denied') {
    alerts.status = 'blocked';
    return;
  }
  alerts.status = 'off';
  if (Notification.permission !== 'granted') return;
  try {
    if (isDemo) {
      if (localStorage.getItem(demoKey)) alerts.status = 'on';
      return;
    }
    const subscription = await (await registration())?.pushManager.getSubscription();
    if (!subscription) return;
    // Se vuelve a guardar al abrir el panel, por si la base lo había dado de baja.
    await save(subscription);
    alerts.status = 'on';
  } catch {
    // Queda apagado: el panel sigue consultando y se puede activar de nuevo.
  }
}

export async function turnOnAlerts() {
  alerts.busy = true;
  alerts.error = '';
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      alerts.status = permission === 'denied' ? 'blocked' : 'off';
      return;
    }
    const worker = await register();
    if (isDemo) {
      localStorage.setItem(demoKey, '1');
    } else {
      await (await worker.pushManager.getSubscription())?.unsubscribe();
      await save(await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }));
    }
    alerts.status = 'on';
  } catch {
    alerts.error = 'No se pudieron activar los avisos. Probá de nuevo.';
  } finally {
    alerts.busy = false;
  }
}

export async function turnOffAlerts() {
  alerts.busy = true;
  alerts.error = '';
  try {
    if (isDemo) {
      localStorage.removeItem(demoKey);
    } else if (supported()) {
      const subscription = await (await registration())?.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
        await api.delete('/alerts', { data: { endpoint: subscription.endpoint } });
      }
    }
    if (alerts.status === 'on') alerts.status = 'off';
  } catch {
    alerts.error = 'No se pudieron apagar los avisos. Probá de nuevo.';
  } finally {
    alerts.busy = false;
  }
}
