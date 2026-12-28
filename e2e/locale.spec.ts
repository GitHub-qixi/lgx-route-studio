import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const idle = async (page: Page) => {
  await expect(page.locator(".output")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("alert")).toHaveCount(0);
};
const accessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations.map((v) => [
      v.id,
      v.nodes.map((n) => [n.target, n.failureSummary]),
    ]),
  ).toEqual([]);
};

test("English question, verified park choice and bilingual trace preserve raw arguments", async ({
  page,
}) => {
  await page.goto("./?lang=en#ask");
  const modal = page.getByRole("dialog");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(modal).toContainText("Which “park” is your start?");
  await accessible(page);
  await modal.getByRole("button", { name: /Willow Park.*West bank/ }).click();
  await idle(page);
  await expect(page.getByText("755 m · 0 steps")).toHaveCount(2);
  await expect(page).toHaveURL(/\?lang=en#from=willow&to=museum&mode=free$/);
  await button(page, "Trace").click();
  await expect(modal).toContainText("Willow Park, River Park");
  const first = modal.locator("li").first();
  await first.getByRole("button").click();
  await expect(first.locator("pre")).toContainText('"query": "公园"');
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /切换到中文/ }).click();
  await expect(page).toHaveURL(/\/#from=willow&to=museum&mode=free$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await button(page, "调用记录").click();
  await expect(modal).toContainText("柳堤公园、滨江公园");
  await expect(modal).toContainText("5 ");
});

test("switching language works offline, keeps closures and includes only route and language in shared links", async ({
  page,
  context,
}) => {
  await page.goto("./?ref=discard");
  await button(page, "模拟封闭 晴川桥").click();
  await idle(page);
  const browser =
    (await page.locator('meta[name="route-mode"]').getAttribute("content")) ===
    "browser";
  if (browser) await context.setOffline(true);
  await page.getByRole("button", { name: /Switch to English/ }).click();
  await expect(page.getByText("1,465 m · 0 steps")).toBeVisible();
  await expect(button(page, "Sun Bridge Closed. Reopen")).toBeVisible();
  await expect(page.locator(".steps")).toContainText("Willow Bridge");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await button(page, "Copy route link").click();
  const link = await page.getByRole("textbox").inputValue();
  const url = new URL(link);
  expect(url.search).toBe("?lang=en");
  expect(url.hash).toBe("#from=station&to=museum&mode=free&closed=sun-bridge");
  await page.keyboard.press("Escape");
  if (browser) await context.setOffline(false);
  await page.goto(link);
  await idle(page);
  await expect(page.getByText("1,465 m · 0 steps")).toBeVisible();
});

test("English controls and route cards stay readable at narrow widths", async ({
  page,
}) => {
  await page.goto("./?lang=en");
  await expect(page.getByText("1,440 m · 0 steps")).toBeVisible();
  await accessible(page);
  for (const width of [320, 360, 375, 390, 540, 768, 820, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const items = [
            ...document.querySelectorAll<HTMLElement>(
              ".bar,.wordmark,nav,.choice,.options,.metrics",
            ),
          ];
          return items
            .filter((e) => e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.className);
        }),
      )
      .toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await button(page, "Ask").click();
  const field = page.getByRole("textbox", { name: "Walking question" });
  await field.fill("Station to Museum, use a ferry");
  await field.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Use commas");
  await field.fill("River Park to Art Museum, step-free");
  await field.press("Enter");
  await idle(page);
  await expect(page.getByText("680 m · 0 steps")).toHaveCount(2);
});
