import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { sample } from "../src/domain";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const ready = async (page: Page) => {
  await expect(page.locator(".output")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("alert")).toHaveCount(0);
};
test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.getByText("1,440 米 · 0 级台阶")).toBeVisible();
});
test("loads the reference MCP trace, swaps modes, replays a step", async ({
  page,
}) => {
  await button(page, "调用记录").click();
  const dialogue = page.getByRole("dialog");
  await expect(dialogue).toContainText("Python / MCP");
  await expect(dialogue.locator("li")).toHaveCount(4);
  await dialogue.getByRole("button", { name: /查找「南站」/ }).click();
  await expect(dialogue.locator("pre")).toContainText("station");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /最短路线 15/ }).click();
  await expect(page.locator(".steps")).toContainText("石阶桥");
  await button(page, "回放").click();
  await expect(page.locator(".steps button").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button(page, "暂停").click();
  await button(page, "隐藏对照").click();
  await expect(button(page, "显示对照")).toBeVisible();
  await expect(page.locator(".legend .dashed")).toHaveCount(0);
  await button(page, "显示对照").click();
  await button(page, "放大").click();
  await expect(button(page, "缩小")).toBeEnabled();
  await button(page, "全图").click();
  await expect(button(page, "缩小")).toBeDisabled();
});
test("bridge closure, hash roundtrip, no path, recovery", async ({ page }) => {
  await button(page, "模拟封闭 晴川桥").click();
  await ready(page);
  await expect(page.getByText("1,465 米 · 0 级台阶")).toBeVisible();
  await expect(page).toHaveURL(/closed=sun-bridge/);
  await page.reload();
  await ready(page);
  await expect(page.locator(".steps")).toContainText("柳堤桥");
  await button(page, "模拟封闭 柳堤桥").click();
  await ready(page);
  await expect(page.locator(".note")).toContainText("必须经过台阶");
  await button(page, "模拟封闭 石阶桥").click();
  await ready(page);
  await expect(page.locator(".note")).toContainText("没有通路");
  await button(page, "重置").click();
  await expect(page.locator(".note")).toContainText("300 米");
});
test("selects a waypoint, swaps endpoints, chooses a location on the drawing", async ({
  page,
}) => {
  await page.getByLabel("添加途经点", { exact: true }).selectOption("library");
  await ready(page);
  await expect(page.locator(".steps")).toContainText("图书馆");
  await button(page, "交换起点与终点").click();
  await ready(page);
  await expect(page.getByLabel("起点", { exact: true })).toHaveValue("museum");
  await page.locator(".options").getByText("移除途经点").click();
  await ready(page);
  await button(page, "地点 观景台").click();
  await button(page, "设为终点").click();
  await ready(page);
  await expect(page.locator(".note")).toContainText("没有无台阶路线");
  await page.getByLabel("终点", { exact: true }).selectOption("museum");
  await ready(page);
  await expect(page.locator(".note")).toContainText("无需步行");
});
test("saves only on request, reopens, deletes and rejects invalid traces", async ({
  page,
}) => {
  await button(page, "收藏当前路线").click();
  await expect(button(page, "取消收藏")).toBeVisible();
  await page.reload();
  await expect(button(page, "取消收藏")).toBeVisible();
  await button(page, "收藏 (1)").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /南站 → 美术馆 避开/ })
    .click();
  await ready(page);
  await button(page, "取消收藏").click();
  await button(page, "收藏").click();
  await expect(page.getByText("还没有收藏的路线")).toBeVisible();
  await button(page, "关闭").click();
  await button(page, "调用记录").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button(page, "导出 JSON").click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/station-museum.json$/);
  const file = page.locator('input[type="file"]');
  await file.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByText(/记录格式或路线有误/)).toBeVisible();
  await file.setInputFiles({
    name: "valid.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(sample)),
  });
  await expect(page.getByText("已核对并导入路线")).toBeVisible();
});
test("initial view is accessible and fits narrow layouts", async ({ page }) => {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    result.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 4).map((n) => [n.target, n.failureSummary]),
    ]),
  ).toEqual([]);
  for (const width of [320, 360, 390, 768, 820, 1024, 1280, 1660]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(page.locator(".bar")).toHaveCSS(
      "height",
      width <= 800 ? "58px" : "68px",
    );
  }
});
