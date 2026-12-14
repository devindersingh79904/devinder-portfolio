import { defineConfig } from '@playwright/test'

/**
 * DP-5 E2E smoke suite. Target a running stack:
 *   docker compose up -d postgres backend      (+ seeded admin & portfolio content)
 *   npm run dev                                  (local Vite on :5173 -> same-origin-ish API at :8000)
 * The committed .env.production points the DOCKERIZED frontend at the LIVE remote backend;
 * this suite therefore drives the local dev server, never the production deployment.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 1,
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
})