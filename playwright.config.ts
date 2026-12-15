import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

export const executablePath =
  process.env.CHROMIUM_PATH ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
export default defineConfig({
  testDir: 'e2e',
  timeout: 90000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.WEB_URL ?? 'http://127.0.0.1:5173',
    launchOptions: { executablePath },
    viewport: { width: 1280, height: 720 },
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
})
