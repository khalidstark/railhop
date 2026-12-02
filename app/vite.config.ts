import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/app/',
  server: { port: 5174, strictPort: true },
  preview: { port: 5175, strictPort: true },
  build: { chunkSizeWarningLimit: 1600 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'logo.svg', 'icons/apple-touch-icon.png', 'vendor/mapbox-gl-rtl-text.js'],
      manifest: {
        name: 'RAILHOP',
        short_name: 'RAILHOP',
        description: 'Close the gap. Complete the journey. Last-mile bikes from the East Nile monorail. DEMO MODE: not live.',
        id: '/app/',
        start_url: '/app/',
        scope: '/app/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#102A43',
        background_color: '#102A43',
        lang: 'en',
        dir: 'auto',
        categories: ['travel', 'navigation'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/app/index.html',
        navigateFallbackAllowlist: [/^\/app/],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,geojson}'],
        globIgnores: ['tiles/**', 'assets/models/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.hostname === 'tiles.openfreemap.org',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'basemap', expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/app/tiles/'),
            handler: 'CacheFirst',
            options: { cacheName: 'buildings', expiration: { maxEntries: 400 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/app/assets/'),
            handler: 'CacheFirst',
            options: { cacheName: 'assets', expiration: { maxEntries: 40 } },
          },
        ],
      },
    }),
  ],
});
