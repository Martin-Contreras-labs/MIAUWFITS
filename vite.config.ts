/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: {
    port: 1573,
  },
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.1.0'),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/favicon-48.png', 'icons/apple-touch-icon.png', 'icons/logo.svg'],
      manifest: {
        id: '/',
        name: 'MIAUWFITS',
        short_name: 'MIAUWFITS',
        description: 'Tu armario digital para crear outfits',
        lang: 'es-CL',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FFF5F7',
        theme_color: '#FFF5F7',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2,webp}'],
        // Avisa cuando se instala una versión nueva (ver public/sw-updates.js).
        importScripts: ['/sw-updates.js'],
        globIgnores: ['sw-updates.js'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // El recortador de fondo trae archivos grandes; se permiten hasta 6 MB en la caché offline.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  optimizeDeps: {
    // La librería de recorte carga WebAssembly por su cuenta; Vite no debe pre-empaquetarla.
    exclude: ['@imgly/background-removal'],
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
