import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Регистрируем сами в main.tsx: внутри APK service worker не нужен.
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      // Шрифты (woff2) и PNG-иконки тоже в офлайн-кэше.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
      manifest: {
        name: 'CashPilot',
        short_name: 'CashPilot',
        description: 'Компаньон для игры Cashflow',
        theme_color: '#0e1714',
        background_color: '#0e1714',
        display: 'standalone',
        lang: 'ru',
        id: './',
        start_url: './',
        scope: './',
        categories: ['games', 'finance'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      }
    })
  ]
});
