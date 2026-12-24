import { onUnmounted } from 'vue';
import { isDemo } from './demoMode';

// Permite instalar el panel (no la tienda) en la pantalla de inicio: en iPhone los avisos lo necesitan.
// También va en el ingreso: así lo que se instala desde ahí abre el panel, o pide la cuenta si no hay sesión.
export function usePanelManifest() {
  const manifest = document.createElement('link');
  manifest.rel = 'manifest';
  manifest.href = `${import.meta.env.BASE_URL}${isDemo ? 'panel-demo' : 'panel'}.webmanifest`;
  document.head.append(manifest);
  onUnmounted(() => manifest.remove());
}
