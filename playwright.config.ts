import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run the real app in Chromium against a local dev server.
 * Firebase App Check, reCAPTCHA and Gemini calls are intercepted in each test
 * (see e2e/fixtures.ts), so runs are deterministic, spend no quota and never
 * send document text to Google.
 */
const PORT = Number(process.env["E2E_PORT"] ?? 4317);
const BASE_URL = process.env["E2E_BASE_URL"] ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  ...(process.env["E2E_BASE_URL"]
    ? {}
    : {
        webServer: {
          command: `bun run dev -- --port ${PORT} --strictPort`,
          url: BASE_URL,
          reuseExistingServer: !process.env["CI"],
          // Match CI and real visitors: never use a local App Check debug
          // token, so App Check goes through the (stubbed) reCAPTCHA provider.
          env: { FIREBASE_APPCHECK_DEBUG_TOKEN: "", VITE_FIREBASE_APPCHECK_DEBUG_TOKEN: "" },
          timeout: 120_000,
        },
      }),
});
