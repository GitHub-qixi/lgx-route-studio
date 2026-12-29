import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { parkSample } from "../src/domain";

test("replay presents all five real calls, supports verification and returns to the same walk", async ({
  page,
}) => {
  const modules: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("router.wasm")) modules.push(request.url());
  });
  await page.goto("./#trace");
  const dialog = page.getByRole("dialog", { name: "调用记录" });
  await expect(dialog).toContainText("示例回放 · Python / MCP · 5 次调用");
  await expect(dialog).toContainText("柳堤公园 → 美术馆");
  const calls = dialog.getByRole("listitem");
  await expect(calls).toHaveCount(5);
  await expect(calls.nth(0)).toContainText("柳堤公园、滨江公园");
  await expect(calls.nth(1)).toContainText("核对 ID · willow");
  const row = calls.nth(1).getByRole("button");
  await row.press("Enter");
  await expect(row).toHaveAttribute("aria-expanded", "true");
  await expect(calls.nth(1).locator("pre")).toContainText('"query": "willow"');
  expect(
    await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  const report = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  await row.click();
  expect(modules).toHaveLength(0);
  await dialog.getByRole("button", { name: "复算", exact: true }).click();
  await expect(dialog).toContainText("Go 复算一致", { timeout: 16000 });
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "导出 JSON" }).click(),
  ]);
  expect(JSON.parse(await readFile(await file.path(), "utf8"))).toEqual(
    parkSample,
  );
  await dialog.getByRole("button", { name: "在地图上看" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page).toHaveURL(/#from=willow&to=museum&mode=free$/);
  await expect(page.getByText("755 米 · 0 级台阶")).toHaveCount(2);
});

test("English replay can be replaced by the other park without keeping the sample result", async ({
  page,
}) => {
  await page.goto("./?lang=en#trace");
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Verify ID · willow");
  await modal.getByRole("button", { name: "Pick a park" }).click();
  await expect(page).toHaveURL(/\?lang=en#ask$/);
  await modal.getByRole("button", { name: /River Park.*East bank/ }).click();
  await expect(page).toHaveURL(/#from=park&to=museum&mode=free$/);
  await expect(page.getByText("680 m · 0 steps")).toHaveCount(2);
  await page.getByRole("button", { name: "Trace", exact: true }).click();
  await expect(modal).not.toContainText("Recorded example");
  await modal
    .getByRole("button", { name: "Replay the two parks example" })
    .click();
  await expect(page).toHaveURL(/\?lang=en#trace$/);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\?lang=en#from=willow&to=museum&mode=free$/);
});
