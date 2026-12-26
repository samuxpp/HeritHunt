import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // I test usano i sorgenti della libreria condivisa, senza doverla compilare prima.
    alias: { '@herithunt/regole': fileURLToPath(new URL('./packages/regole/src/index.ts', import.meta.url)) },
  },
  test: { include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'] },
});
