import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base muss zum Repo-Namen passen: https://<nutzer>.github.io/haushaltsplaner/
export default defineConfig({
  base: '/haushaltsplaner/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Haushaltsplaner',
        short_name: 'Haushalt',
        description: 'Einnahmen, Ausgaben und Sparen pro Monat – lokal auf dem Gerät.',
        lang: 'de',
        start_url: '/haushaltsplaner/',
        scope: '/haushaltsplaner/',
        display: 'standalone',
        background_color: '#F2F5F8',
        theme_color: '#2455C7',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024
      }
    })
  ],
  test: { environment: 'node' }
} as any);
