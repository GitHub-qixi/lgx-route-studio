// Measure a specific interaction on a disposable loopback origin. Each response
// has independent pacing. This simulates a slow transfer, not a particular ISP.
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import { performance } from "node:perf_hooks";

const root = realpathSync(process.argv[2] ?? "dist");
if (!statSync(resolve(root, "index.html")).isFile())
  throw new Error("Build the site first.");
const types = {
  ".js": "application/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".gz": "application/gzip",
};
const server = createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, "http://localhost");
    const file = realpathSync(
      resolve(root, "." + (pathname === "/" ? "/index.html" : pathname)),
    );
    if (!file.startsWith(root + sep) || !types[extname(file)]) {
      res.writeHead(404).end();
      return;
    }
    const raw = readFileSync(file);
    const gzip = extname(file) !== ".gz";
    const body = gzip ? gzipSync(raw) : raw;
    await delay(100);
    if (res.destroyed) return;
    res.writeHead(200, {
      "Content-Type": types[extname(file)],
      "Cache-Control": "no-store",
      "Content-Length": body.length,
      ...(gzip ? { "Content-Encoding": "gzip" } : {}),
    });
    for (let i = 0; i < body.length && !res.destroyed; i += 3000) {
      await delay(20);
      res.write(body.subarray(i, i + 3000));
    }
    res.end();
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  }
});
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL,
  headless: true,
});
try {
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const runs = [];
  console.log(browser.version(), "375×812, DPR 2, 4× CPU slowdown, cold cache");
  for (let i = 0; i < 3; i++) {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
      locale: "zh-CN",
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await page.addInitScript(() => {
      window.metrics = { lcp: 0, initialShift: 0 };
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          window.metrics.lcp = Math.round(entry.startTime);
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) window.metrics.initialShift += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    let downloads = 0;
    context.on("request", (request) => {
      if (request.url().includes("router.wasm")) downloads++;
    });
    await page.goto(url);
    await page.getByText("1,440 米 · 0 级台阶").waitFor();
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    );
    const start = performance.now();
    await page
      .getByRole("button", { name: "模拟封闭 晴川桥", exact: true })
      .click();
    await page.getByText("1,465 米 · 0 级台阶").waitFor({ timeout: 35000 });
    const elapsed = Math.round(performance.now() - start);
    runs.push({
      firstClosureMs: elapsed,
      wasmDownloads: downloads,
      ...(await page.evaluate(() => window.metrics)),
    });
    await context.close();
  }
  console.table(runs);
  const median = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[1];
  console.log("Median (ms)", {
    firstClosure: median("firstClosureMs"),
    LCP: median("lcp"),
  });
} finally {
  await browser.close();
  server.close();
}
