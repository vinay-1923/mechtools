import { defineConfig, devices } from '@playwright/test';

// Pre-installed Chromium in this environment lives outside the default
// Playwright cache — point at it directly rather than downloading a browser.
const CHROMIUM_EXECUTABLE = process.env.PLAYWRIGHT_CHROMIUM_PATH || '/opt/pw-browsers/chromium';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list']],
  timeout: 30_000,
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { executablePath: CHROMIUM_EXECUTABLE },
      },
    },
  ],
  // The web app and the backend API it talks to must already be running —
  // see apps/web/e2e/README.md for how to start both before `npm run test:e2e`.
});
