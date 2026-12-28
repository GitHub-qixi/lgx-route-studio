import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { sample } from "../src/domain";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const ready = async (page: Page) => {
  await expect(page.locator(".output")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("alert")).toHaveCount(0);
};
test("direct question prompts before planning, preserves a trace, and exports a clean link", async ({
  page,
}) => {
  await page.goto("./#ask");
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("起点「公园」指的是哪一处");
  await expect(page).toHaveURL(/#ask$/);
  await expect(modal.getByRole("heading", { level: 3 })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    modal.getByRole("button", { name: /柳堤公园.*西岸/ }),
  ).toBeFocused();
  await expect(
    modal.getByRole("button", { name: /柳堤公园.*西岸/ }),
  ).toBeVisible();
  await expect(
    modal.getByRole("button", { name: /滨江公园.*东岸/ }),
  ).toBeVisible();
  await expect(page.locator("select[aria-label='起点']")).toHaveValue(
    "station",
  );
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    result.violations.map((v) => [
      v.id,
      v.nodes.map((n) => [n.target, n.failureSummary]),
    ]),
  ).toEqual([]);
  await modal.getByRole("button", { name: /柳堤公园/ }).click();
  await ready(page);
  await expect(page.getByText("755 米 · 0 级台阶")).toHaveCount(2);
  await expect(page).toHaveURL(/#from=willow&to=museum&mode=free$/);
  await button(page, "调用记录").click();
  const agent =
    (await page.locator('meta[name="route-mode"]').getAttribute("content")) ===
    "agent";
  await expect(modal).toContainText(
    agent ? "Python / MCP · 5 次调用" : "Go / WebAssembly · 5 次调用",
  );
  await expect(modal.locator("li").first()).toContainText("柳堤公园、滨江公园");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button(page, "导出 JSON").click(),
  ]);
  const path = await download.path();
  await page.locator('input[type="file"]').setInputFiles(path);
  await expect(page.getByText("已核对并导入路线")).toBeVisible();
});

test("edited queries, repeated clarification, closure inheritance, and cancellation", async ({
  page,
}) => {
  await page.goto("./");
  await button(page, "模拟封闭 晴川桥").click();
  await ready(page);
  await button(page, "问路").click();
  const input = page.getByRole("textbox", { name: "问路内容" });
  await expect(page.getByRole("dialog")).toContainText("沿用封路设置 · 晴川桥");
  await input.fill("南站到书店，封路");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toContainText("请用逗号分隔");
  await input.fill("荒岛到书店");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toContainText("找不到起点");
  await input.fill("公园到公园，避开台阶");
  await button(page, "查找路线").click();
  await page.getByRole("button", { name: /柳堤公园.*西岸/ }).click();
  await expect(page.getByRole("dialog")).toContainText("终点「公园」");
  await page.getByRole("button", { name: /滨江公园.*东岸/ }).click();
  await ready(page);
  await expect(page).toHaveURL(
    /from=willow&to=park&mode=free&closed=sun-bridge/,
  );
  await button(page, "问路").click();
  await button(page, "从公园到美术馆，避开台阶").click();
  await expect(page.getByRole("dialog")).toContainText("起点「公园」");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(
    /from=willow&to=park&mode=free&closed=sun-bridge/,
  );
});

test("lookups are replayed when importing an otherwise valid route", async ({
  page,
}) => {
  await page.goto("./");
  await button(page, "调用记录").click();
  const t = structuredClone(sample);
  const event = t.events[0];
  if (event.name !== "search_places") throw new Error("fixture changed");
  event.arguments.query = "钟楼";
  await page.locator('input[type="file"]').setInputFiles({
    name: "edited.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(t)),
  });
  await expect(page.getByText(/地名查找结果与记录不符/)).toBeVisible();
  await expect(page.getByText("1,440 米 · 0 级台阶")).toBeVisible();
});
