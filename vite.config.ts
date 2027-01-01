import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/simulador_examen/',
  plugins: [
    react(),
    VitePWA({
      // Decisión cerrada: no actualizar a mitad de examen (prompt controlado fuera del examen)
      registerType: 'prompt',
      // globPatterns ya precachea una sola vez todo dist/ (shell + banco JSON + 111 SVGs + íconos)
      includeAssets: [],
      includeManifestIcons: false,
      manifest: {
        // MARCADOR: actualizar nombre definitivo y colores de marca en src/config/brand.ts y aquí
        name: 'Simulador de Práctica — Admisión Superior (No Oficial)',
        short_name: 'Simulador',
        description:
          'Simulador interactivo de práctica tipo examen en línea con modos progresivos, diagnóstico por tema, visuales SVG y revancha espaciada. Funciona sin internet.',
        lang: 'es-MX',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#EEF3F8',
        theme_color: '#14509E',
        categories: ['education', 'productivity'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
        globIgnores: ['**/banco-global.csv'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/simulador_examen/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/data\/banco-global\.json$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'exam-bank-data-v1',
              expiration: {
                maxEntries: 4,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
          {
            urlPattern: /\/visuals\/.*\.svg$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'exam-visuals-svg-v1',
              expiration: {
                maxEntries: 250,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});
