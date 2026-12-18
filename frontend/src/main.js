import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'
import './index.css'
import App from './App.vue'
import { demoUrl, isDemo } from './services/demoMode'

// El sitio de pruebas (GitHub Pages, rama develop) solo tiene el demo: la portada lleva ahí.
if (import.meta.env.VITE_DEMO_SITE === 'true' && !isDemo) {
  window.location.replace(demoUrl)
} else {
  const app = createApp(App)
  app.use(createPinia())
  app.use(router)
  app.mount('#app')
}
