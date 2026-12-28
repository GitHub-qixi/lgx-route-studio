import { expect, test } from "@playwright/test";

test("map and questions work without a worker download after first paint", async ({
  page,
  context,
}) => {
  const wasm: string[] = [];
  context.on("request", (r) => {
    if (r.url().includes("router.wasm") || r.url().includes("assets/worker-"))
      wasm.push(r.url());
  });
  await page.goto("./");
  await expect(page.getByText("1,440 米 · 0 级台阶")).toBeVisible();
  const hosted =
    (await page.locator('meta[name="route-mode"]').getAttribute("content")) ===
    "browser";
  if (hosted) await context.setOffline(true);
  await page
    .getByRole("button", { name: "模拟封闭 晴川桥", exact: true })
    .click();
  await expect(page.getByText("1,465 米 · 0 级台阶")).toBeVisible();
  await page.getByRole("button", { name: "问路", exact: true }).click();
  await page.getByRole("button", { name: "从公园到美术馆，避开台阶" }).click();
  await page.getByRole("button", { name: /滨江公园.*东岸/ }).click();
  await expect(page.getByText("680 米 · 0 级台阶")).toHaveCount(2);
  expect(wasm).toEqual([]);
  if (hosted) await context.setOffline(false);
  await page.getByRole("button", { name: "调用记录", exact: true }).click();
  await page.getByRole("button", { name: "复算", exact: true }).click();
  await expect(page.getByText("Go 复算一致")).toBeVisible({ timeout: 30000 });
  expect(wasm.some((url) => url.includes("router.wasm"))).toBe(true);
});

test("closing a street outside the bridge table uses the general planner", async ({
  page,
}) => {
  await page.goto("./#from=station&to=museum&mode=free&closed=south");
  await expect(page.locator(".output")).toHaveAttribute("aria-busy", "false", {
    timeout: 30000,
  });
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator(".steps")).not.toContainText("花园路");
  await page.getByRole("button", { name: "调用记录", exact: true }).click();
  const source = await page
    .locator('meta[name="route-mode"]')
    .getAttribute("content");
  await expect(page.getByRole("dialog")).toContainText(
    source === "agent" ? "Python / MCP" : "Go / WebAssembly",
  );
});
