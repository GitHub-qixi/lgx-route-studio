import { defineConfig } from "@playwright/test";

const baseURL = process.env.STUDIO_TEST_URL ?? "http://127.0.0.1:4376";
const mode = process.env.STUDIO_TEST_MODE ?? "browser";
if (!["browser", "local", "agent"].includes(mode))
  throw new Error("STUDIO_TEST_MODE must be browser, local or agent");
const service = mode !== "browser";
if (service && process.env.STUDIO_TEST_URL)
  throw new Error("Choose a local test mode or an external STUDIO_TEST_URL.");
const executable = process.env.LGX_ROUTE_AGENT;
if (mode === "agent" && !executable)
  throw new Error(
    "Point LGX_ROUTE_AGENT at an installed Python CLI for Agent tests.",
  );

export const desktop = { viewport: { width: 1370, height: 800 } };
export const phone = {
  viewport: { width: 375, height: 812 },
  hasTouch: true,
  isMobile: true,
};
const channel = process.env.PLAYWRIGHT_CHANNEL;

export default defineConfig({
  testDir: "./e2e",
  retries: 0,
  timeout: 32000,
  expect: { timeout: 8500 },
  // Node exposes one shared test database to all device profiles.
  workers: service || process.env.STUDIO_TEST_URL ? 1 : 2,
  use: {
    baseURL,
    locale: "zh-CN",
    screenshot: "only-on-failure",
  },
  webServer: process.env.STUDIO_TEST_URL
    ? undefined
    : {
        command: service
          ? "npm start"
          : "npm run preview -- --host 127.0.0.1 --port 4376 --strictPort",
        env: service
          ? {
              PORT: "4376",
              LGX_EPHEMERAL: "1",
              LGX_ROUTE_AGENT: mode === "agent" ? executable! : "",
            }
          : undefined,
        url: baseURL,
        reuseExistingServer: false,
      },
  projects: [
    { name: "desktop", use: { ...desktop, channel } },
    { name: "phone", use: { ...phone, channel } },
  ],
});
