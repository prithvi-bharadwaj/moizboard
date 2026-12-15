import { defineConfig } from '@playwright/test'
const url = 'http://127.0.0.1:5189'
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: '../../.context/tmp/moizboard-tests',
  webServer: { command: 'npm run commerce -- --port 5189 --strictPort', url, cwd: '../..' },
  use: { baseURL: url, channel: 'chrome' },
})
