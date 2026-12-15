import {
  defineConfig,
  devices,
} from '@playwright/test';

import { config } from 'dotenv';
import { resolve } from 'node:path';

config({
  path: resolve(__dirname, '../.env'),
  override: false,
});

export default defineConfig({
  testDir: './e2e',

  fullyParallel: false,

  forbidOnly: !!process.env.CI,

  retries: process.env.CI ? 2 : 0,

  workers: 1,

  timeout: 30_000,

  expect: {
    timeout: 5_000,
  },

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],

  use: {
    baseURL: 'http://127.0.0.1:3000',

    actionTimeout: 5_000,
    navigationTimeout: 12_000,

    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'setup',

      testMatch: '**/auth.setup.ts',

      fullyParallel: false,

      retries: 0,

      use: {
        ...devices['Desktop Chrome'],
        trace: 'off',
        screenshot: 'off',
      },
    },

    {
      name: 'chromium',

      testIgnore: '**/auth.setup.ts',

      use: {
        ...devices['Desktop Chrome'],
      },

      dependencies: ['setup'],
    },
  ],

  webServer: {
    command:
      'docker compose -f ../docker-compose.yml up --build',

    url: 'http://127.0.0.1:3000',

    reuseExistingServer: !process.env.CI,

    timeout: 120_000,
  },
});