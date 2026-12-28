import { test, expect, type Page } from "@playwright/test";

async function auditMap(page: Page) {
  const map = page.locator(".map");
  await expect(page.locator(".output")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator(".map .place")).toHaveCount(16);
  await map.scrollIntoViewIfNeeded();
  return map.evaluate((root) => {
    const failures: string[] = [];
    const area = root.getBoundingClientRect();
    const boxes = Array.from(
      root.querySelectorAll<HTMLElement>(
        ".dot, .label, .bridge, .map-credit, .map-tools, .compare-toggle, .legend",
      ),
      (el) => ({
        el,
        id: el.closest("button")?.title || el.className,
        rect: el.getBoundingClientRect(),
      }),
    );
    for (const [i, { el, id, rect }] of boxes.entries()) {
      const { left, right, top, bottom } = rect;
      if (
        left < area.left - 1 ||
        right > area.right + 1 ||
        top < area.top - 1 ||
        bottom > area.bottom + 1
      )
        failures.push(id + " outside map");
      // Check what actually receives a tap. A visible marker can still sit
      // behind an invisible part of a different map button.
      if (el.matches(".dot, .label, .bridge")) {
        const hit = document.elementFromPoint(
          (left + right) / 2,
          (top + bottom) / 2,
        );
        if (hit?.closest("button") !== el.closest("button"))
          failures.push(
            id +
              " blocked by " +
              (hit?.closest("button")?.title || hit?.className),
          );
      }
      for (const other of boxes.slice(i + 1)) {
        if (id === other.id) continue;
        const b = other.rect;
        const x = Math.min(right, b.right) - Math.max(left, b.left);
        const y = Math.min(bottom, b.bottom) - Math.max(top, b.top);
        if (x > 2 && y > 2) failures.push(id + " overlaps " + other.id);
      }
    }
    return failures;
  });
}

test("bridge controls and park markers remain separately selectable on narrow maps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 620 });
  await page.goto("./?lang=en#from=willow&to=museum&mode=free");
  await expect(page.getByText("755 m · 0 steps").first()).toBeVisible();
  expect(await auditMap(page)).toEqual([]);
  const park = page.locator('.place[title="Willow Park"]');
  const origin = park.locator(".dot");
  if (await page.evaluate(() => navigator.maxTouchPoints > 0))
    await origin.tap();
  else await origin.click();
  await expect(page.locator(".map-popup strong")).toHaveText("Willow Park");
  await expect(page).not.toHaveURL(/closed=/);
  await page.keyboard.press("Escape");
  await page.locator('[data-bridge="willow-bridge"]').click();
  await expect(page).toHaveURL(/closed=willow-bridge/);
  expect(await auditMap(page)).toEqual([]);
  await page.locator('[data-bridge="willow-bridge"]').click();
  await expect(page).not.toHaveURL(/closed=/);
  expect(await auditMap(page)).toEqual([]);
});

test("portrait, landscape and language changes keep the labels clear", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto("./?lang=en#from=tea&to=market&mode=free&via=square");
  await expect(page.locator('.place.pin[title="East Square"]')).toBeVisible();
  expect(await auditMap(page)).toEqual([]);
  await page.locator('.place[title="Library"] .dot').click();
  await expect(page.locator(".map-popup strong")).toHaveText("Library");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 852, height: 393 });
  await expect.poll(() => auditMap(page)).toEqual([]);
  await page.getByRole("button", { name: /切换到中文/ }).click();
  await expect(page.locator('.place.pin[title="茶馆"]')).toBeVisible();
  expect(await auditMap(page)).toEqual([]);
  await page.locator('.place[title="小剧场"] .dot').click();
  await expect(page.locator(".map-popup strong")).toHaveText("小剧场");
});

test("a closed crossing cannot cover East Square", async ({ page }) => {
  await page.setViewportSize({ width: 950, height: 720 });
  await page.goto(
    "./?lang=en#from=station&to=museum&mode=free&closed=stone-bridge&closed=sun-bridge&closed=willow-bridge",
  );
  await expect(page.locator(".bridge.closed")).toHaveCount(3);
  expect(await auditMap(page)).toEqual([]);
  await page.locator('.place[title="East Square"] .dot').click();
  await expect(page.locator(".map-popup strong")).toHaveText("East Square");
  await page.keyboard.press("Escape");
  await page.locator('[data-bridge="stone-bridge"]').click();
  await expect(page.locator(".bridge.closed")).toHaveCount(2);
  expect(await auditMap(page)).toEqual([]);
});

test("a neighbouring button's invisible padding cannot steal a label tap", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 668 });
  await page.goto(
    "./?lang=en#from=theatre&to=garden&mode=free&via=park&closed=sun-bridge",
  );
  await expect(page.locator(".bridge.closed")).toHaveCount(1);
  expect(await auditMap(page)).toEqual([]);
  const square = page.locator('.place[title="East Square"] .label');
  await square.click();
  await expect(page.locator(".map-popup strong")).toHaveText("East Square");
  await page.keyboard.press("Escape");
  await page.locator('.place[title="Bookshop"] .dot').click();
  await expect(page.locator(".map-popup strong")).toHaveText("Bookshop");
});
