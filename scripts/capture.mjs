// Capture what the app actually renders. Phones show the map and both
// choices. The wider preview also includes the forms and the walking steps.
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync } from "node:fs";

const layouts = [
  { width: 320, height: 780, suffix: "-phone" },
  { width: 480, height: 860, suffix: "-tablet" },
  { width: 1000, height: 748, suffix: "" },
];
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
    for (const { width, height, suffix } of layouts) {
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: suffix ? 2 : 1.5,
        locale: en ? "en-US" : "zh-CN",
        reducedMotion: "reduce",
      });
      await page.goto(url.href);
      await page
        .getByText(en ? "1,440 m · 0 steps" : "1,440 米 · 0 级台阶")
        .waitFor();
      await page.locator(".place.dest").waitFor();
      await page.evaluate(() => document.fonts.ready.then(() => {}));
      let clip;
      if (suffix) {
        const map = await page.locator(".map").boundingBox();
        const note = await page.locator(".note").boundingBox();
        if (!map || !note || note.y < map.y + map.height) {
          throw new Error("Expected route choices below the map.");
        }
        const y = Math.floor(map.y);
        const bottom = Math.ceil(note.y + note.height) + 12;
        if (bottom > height) throw new Error("Route note would be clipped.");
        clip = { x: 0, y, width, height: bottom - y };
      }
      await page.screenshot({
        path: `docs/qichuan${suffix}${en ? "-en" : ""}.png`,
        clip,
        animations: "disabled",
      });
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server?.close();
}
