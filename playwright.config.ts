import { defineConfig, devices } from '@playwright/test';

// I test usano l'applicazione già avviata: con Docker Compose è http://localhost:8080.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices['Pixel 7'],
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    locale: 'it-IT',
    // PW_CHANNEL=chrome usa il Chrome già installato invece di quello di Playwright.
    channel: process.env.PW_CHANNEL,
    // Senza scheda grafica, come nella CI, la mappa 3D si disegna via software.
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
  },
});
