import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests', timeout: 60000, expect: { timeout: 15000 }, workers: 1,
  use: { baseURL: process.env.BASE || 'http://127.0.0.1:3100', ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}), screenshot: 'off' }
})
