import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/backoffice/',
  server: { proxy: { '/api': 'http://localhost:3000', '/contenuti': 'http://localhost:3000' } },
  plugins: [react()],
});
