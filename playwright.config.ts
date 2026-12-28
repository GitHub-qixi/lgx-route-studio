import { defineConfig } from "@playwright/test";

const baseURL = process.env.STUDIO_TEST_URL ?? "http://127.0.0.1:4376";

export default defineConfig({
  testDir: "./e2e",
  retries: 0,
  timeout: 32000,
  expect: { timeout: 8500 },
  // A supplied Node server has one SQLite store shared by both device profiles.
  workers: process.env.STUDIO_TEST_URL ? 1 : 2,
  use: {
    baseURL,
    locale: "zh-CN",
    channel: process.env.PLAYWRIGHT_CHANNEL,
    screenshot: "only-on-failure",
  },
  webServer: process.env.STUDIO_TEST_URL
    ? undefined
    : {
        command: "npm run preview -- --host 127.0.0.1 --port 4376 --strictPort",
        url: baseURL,
        reuseExistingServer: false,
      },
  projects: [
    { name: "desktop", use: { viewport: { width: 1370, height: 800 } } },
    {
      name: "phone",
      use: {
        viewport: { width: 375, height: 812 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
});
