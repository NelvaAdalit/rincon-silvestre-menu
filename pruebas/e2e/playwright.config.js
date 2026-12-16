import { defineConfig, devices } from '@playwright/test';

// Usa el modo demo: nunca toca la base de datos real.
export default defineConfig({
  testDir: '.',
  outputDir: './resultados',
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: 'http://localhost:3000', channel: 'chrome', timezoneId: 'America/La_Paz', locale: 'es-BO' },
  projects: [
    { name: 'computadora', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'celular', use: { ...devices['Pixel 7'], channel: 'chrome' } }
  ],
  webServer: { command: 'npm run demo', cwd: '../..', url: 'http://localhost:3000', reuseExistingServer: !process.env.CI }
});
