import { defineConfig } from '@playwright/test';

const chrome = process.env.PW_CHROME_PATH;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 600_000,
  expect: { timeout: 30_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/factory-tycoon-p2p/',
    viewport: { width: 1600, height: 900 },
    launchOptions: {
      executablePath: chrome || undefined,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/factory-tycoon-p2p/',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
