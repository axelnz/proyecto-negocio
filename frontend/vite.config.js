import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

// Amplify no permite encabezados propios en un sitio estático: la política de seguridad va dentro de la página.
// Solo corre código del sitio y solo se conecta con la base y con la función de avisos.
function securityPolicy() {
  const origins = [process.env.AMPLIFY_BACKEND_URL, process.env.VITE_PUSH_URL].filter(Boolean).map(url => new URL(url).origin)
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    ["connect-src 'self' data: blob:", ...origins].join(' '),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ')
  return {
    name: 'security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' }, injectTo: 'head' }
    ]
  }
}

export default defineConfig({
  // El sitio de pruebas de GitHub Pages vive en /proyecto-negocio/; Amplify, en la raíz.
  base: process.env.DEMO_BASE || '/',
  plugins: [vue(), securityPolicy()],
  define: {
    'import.meta.env.VITE_AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL || ''),
    'import.meta.env.VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || ''),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
