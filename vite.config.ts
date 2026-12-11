import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// En el programa de Windows (Tauri) y en el APK de Android (Capacitor) la app se sirve desde la raíz y no usa service worker.
const nativo = !!process.env.TAURI_ENV_PLATFORM || !!process.env.CAPACITOR
const base = nativo ? '/' : '/Tus-Peluditos-OS/'

export default defineConfig({
  base,
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  plugins: [
    react(),
    ...(nativo ? [] : [VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'], navigateFallback: base + 'index.html', cleanupOutdatedCaches: true },
      manifest: {
        name: 'Tus Peluditos OS', short_name: 'Peluditos', description: 'Sistema de gestión de la tienda Tus Peluditos',
        lang: 'es', start_url: base, scope: base, display: 'standalone', background_color: '#FAF6F0', theme_color: '#FAF6F0',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    })]),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
