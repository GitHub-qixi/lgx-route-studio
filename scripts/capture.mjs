// Capture the published UI, including the labels and map data from this build.
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync } from "node:fs";

const base = process.env.STUDIO_TEST_URL;
const server = base
  ? null
  : await preview({ preview: { host: "127.0.0.1", port: 4173 } });
let browser;
try {
  const url = new URL(base ?? server.resolvedUrls.local[0]);
  mkdirSync("docs", { recursive: true });
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  for (const en of [false, true]) {
    if (en) url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    const page = await browser.newPage({
      viewport: { width: 1336, height: 866 },
      deviceScaleFactor: 1.5,
      locale: en ? "en-US" : "zh-CN",
    });
    await page.goto(url.href);
    await page
      .getByText(en ? "1,440 m · 0 steps" : "1,440 米 · 0 级台阶")
      .waitFor();
    await page.locator(".place.dest").waitFor();
    await page.screenshot({
      path: en ? "docs/qichuan-en.png" : "docs/qichuan.png",
      animations: "disabled",
    });
    await page.close();
  }
} finally {
  await browser?.close();
  await server?.close();
}
