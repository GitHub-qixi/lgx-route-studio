// Refresh the README preview from a running production build.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL,
});
try {
  mkdirSync("docs", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1336, height: 866 },
    deviceScaleFactor: 1.5,
    locale: "zh-CN",
  });
  await page.goto(process.env.STUDIO_TEST_URL ?? "http://127.0.0.1:4173/", {
    waitUntil: "networkidle",
  });
  await page.getByText("1,440 米 · 0 级台阶").waitFor();
  await page.screenshot({ path: "docs/qichuan.png" });
} finally {
  await browser.close();
}
