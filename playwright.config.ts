import { defineConfig, devices } from '@playwright/test'

const remote = process.env.PW_BASE

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'reports/playwright', open: 'never' }]],
  use: {
    baseURL: remote ?? 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: remote
    ? undefined
    : {
        command: 'npx vite --host 127.0.0.1 --port 5173',
        port: 5173,
        reuseExistingServer: true,
        timeout: 120_000,
      },
  snapshotPathTemplate: '{testDir}/snapshots/{projectName}/{arg}{ext}',
  projects: [
    {
      name: 'desktop',
      grepInvert: /@visual|@tablet/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      grepInvert: /@visual|@tablet/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true },
    },
    {
      name: 'tablet',
      grep: /@tablet/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'visual',
      grep: /@visual/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
})
