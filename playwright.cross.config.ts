import { defineConfig } from "@playwright/test";
import config, { desktop, phone } from "./playwright.config";

// Keep the standard suite usable with just Chromium or a local Chrome.
// Firefox runs the desktop profile. Mobile emulation is available in WebKit.
export default defineConfig({
  ...config,
  projects: [
    ...(config.projects ?? []),
    { name: "firefox", use: { ...desktop, browserName: "firefox" } },
    { name: "webkit", use: { ...desktop, browserName: "webkit" } },
    { name: "webkit-phone", use: { ...phone, browserName: "webkit" } },
  ],
});
