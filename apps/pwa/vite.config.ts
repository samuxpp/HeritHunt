import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Fuori da Docker sostituisce Caddy: un solo indirizzo per PWA, API, contenuti e back-office.
const proxy = {
  '/api': 'http://localhost:3000',
  '/contenuti': 'http://localhost:3000',
  '/backoffice': `http://localhost:${process.env.PORTA_BACKOFFICE ?? 5174}`,
};

export default defineConfig({
  server: { proxy },
  preview: { proxy },
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      // Le tile non fanno parte del codice: si scaricano insieme all'itinerario.
      injectManifest: { globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,webmanifest,json}'], globIgnores: ['tile/**'], maximumFileSizeToCacheInBytes: 4_000_000 },
      manifest: {
        name: 'HeritHunt: caccia al patrimonio',
        short_name: 'HeritHunt',
        description: 'Caccia al tesoro a squadre tra i monumenti di Bari',
        lang: 'it',
        start_url: '/',
        display: 'standalone',
        theme_color: '#0c252e',
        background_color: '#0c252e',
        icons: [
          { src: '/icona-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icona-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icona-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
