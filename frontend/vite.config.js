import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

export default defineConfig({
  // El sitio de pruebas de GitHub Pages vive en /proyecto-negocio/; Amplify, en la raíz.
  base: process.env.DEMO_BASE || '/',
  plugins: [vue()],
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
