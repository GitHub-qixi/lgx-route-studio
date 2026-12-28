import { test } from "node:test";
import assert from "node:assert/strict";
import { Favorites } from "../server/store.ts";
import { createApp } from "../server/app.ts";
import { sample, city } from "../src/domain.ts";
import { pythonAgent } from "../server/agent.ts";

const setup = () => {
  const db = new Favorites(":memory:");
  const app = createApp(db, async () => sample);
  const post = (key: string, payload: unknown, origin = "http://localhost") =>
    app.request("/api/" + key, {
      method: "POST",
      headers: { "Content-Type": "application/json", origin },
      body: JSON.stringify(payload),
    });
  return { app, db, post };
};
test("favorite add, deduplication, retention and removal", async () => {
  const { db, post, app } = setup();
  const input = { query: sample.request, saved: true };
  for (let i = 0; i < 2; i++)
    assert.deepEqual(await (await post("favorites", input)).json(), [
      sample.request,
    ]);
  assert.deepEqual(await (await app.request("/api/favorites")).json(), [
    sample.request,
  ]);
  assert.deepEqual(
    await (await post("favorites", { ...input, saved: false })).json(),
    [],
  );
  for (const p of city.places)
    for (const stepFree of [false, true])
      db.set({ ...sample.request, to: p.id, stepFree }, true);
  assert.equal(db.list().length, 20);
  db.close();
});
test("accepts valid same-origin planning requests only", async () => {
  const { db, post } = setup();
  assert.equal((await post("plan", sample.request)).status, 200);
  const ask = { from: "公园", to: "美术馆", choices: ["willow"] };
  for (const invalid of [
    { ...ask, via: "garden" },
    { ...ask, choices: ["xxx"] },
    { ...ask, model: "model" },
    { ...ask, from: "--help\nexit" },
  ]) {
    assert.equal(
      (await post("plan", { ...sample.request, ask: invalid })).status,
      400,
    );
  }
  assert.equal(
    (await post("plan", { ...sample.request, to: "bad" })).status,
    400,
  );
  assert.equal(
    (await post("plan", sample.request, "https://example.org")).status,
    403,
  );
  assert.equal((await post("plan", { data: "a".repeat(9000) })).status, 413);
  assert.equal((await post("favorites", {})).status, 400);
  db.close();
});
test("disabled planner reports a configuration error", async () => {
  const db = new Favorites(":memory:");
  const res = await createApp(db).request("/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(res.status, 503);
  db.close();
});
test(
  "Node → Python → MCP → Go round trip",
  { skip: !process.env.LGX_ROUTE_AGENT },
  async () => {
    const plan = pythonAgent(process.env.LGX_ROUTE_AGENT!);
    const result = await plan(sample.request);
    assert.deepEqual(result.routes, sample.routes);
    const unreachable = await plan({ ...sample.request, to: "deck" });
    assert.equal(unreachable.routes.stepFree.found, false);
    const req = { ...sample.request, from: "willow" };
    const ask = { from: "公园", to: "美术馆", choices: ["willow"] };
    const clarified = await plan(req, ask);
    assert.equal(clarified.events.length, 5);
    assert.equal(clarified.routes.stepFree.meters, 755);
    await assert.rejects(
      plan({ ...req, from: "park" }, ask),
      /Unexpected result/,
    );
    await assert.rejects(
      plan(req, { ...ask, choices: ["museum"] }),
      /Agent process failed/,
    );
  },
);
