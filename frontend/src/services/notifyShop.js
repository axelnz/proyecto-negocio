import { isDemo, storageKey } from './demoMode';
import { usesAmplify } from './amplifyMode';

const url = import.meta.env.VITE_PUSH_URL;

// Le avisa a la tienda que entró un pedido. El pedido ya quedó guardado: si esto falla, no se pierde.
export async function notifyShop(requestId, order) {
  try {
    if (isDemo) {
      // El demo no tiene servidor: muestra el aviso en este mismo dispositivo.
      if (!localStorage.getItem(storageKey('alerts'))) return;
      const worker = await navigator.serviceWorker?.getRegistration(import.meta.env.BASE_URL);
      worker?.active?.postMessage({ type: 'demo-order', title: `Pedido nuevo #${order.id}`, body: `$${order.total.toLocaleString('es-AR')} · Demo`, tag: `pedido-${order.id}` });
    } else if (usesAmplify && url) {
      // keepalive: sale aunque el cliente cierre la página enseguida.
      await fetch(url, { method: 'POST', keepalive: true, credentials: 'omit', body: JSON.stringify({ request_id: requestId }) });
    }
  } catch {
    // El panel lo va a mostrar igual cuando consulte.
  }
}
