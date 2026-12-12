import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  workers: 3,
  timeout: 20000,
  expect: { timeout: 4000 },
  outputDir: '.local/e2e',
  reporter: 'list',
  use: {
    viewport: { width: 1366, height: 860 },
    locale: 'es-AR',
    trace: 'retain-on-failure',
    actionTimeout: 5500,
  },
});
