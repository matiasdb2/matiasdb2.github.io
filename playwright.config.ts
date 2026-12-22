import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:4173';
/** The Studio tour opens on a first visit. Tests start with it marked as seen; e2e/tour.spec.ts clears this. */
const tourSeen = { cookies: [], origins: [{ origin: baseURL, localStorage: [{ name: 'as.studio.tourDone', value: '1' }] }] };

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL, trace: 'retain-on-failure', storageState: tourSeen },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, grepInvert: /@mobile/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
  webServer: { command: 'npm run build && npm run preview', url: baseURL, reuseExistingServer: !process.env.CI, timeout: 180_000 },
});
