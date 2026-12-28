import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseTrace,
  sample,
  toHash,
  fromHash,
  selected,
  computeTrace,
} from "../src/domain.ts";

test("round-trips the genuine Python agent fixture", () => {
  assert.deepEqual(parseTrace(sample), sample);
  assert.equal(selected(sample).meters - selected(sample, false).meters, 300);
  assert.equal(selected(sample).stairs, 0);
});

test("forged geometry and trace changes never reach the renderer", () => {
  for (const mutate of [
    (t: typeof sample) => t.routes.stepFree.stops.reverse(),
    (t: typeof sample) => (t.routes.shortest.stairs = 0),
    (t: typeof sample) => t.events.shift(),
    (t: typeof sample) => t.request.closed.push("stone-bridge"),
    (t: typeof sample) => (t.request.to = "missing"),
    (t: typeof sample) => t.events.reverse(),
    (t: typeof sample) => {
      const first = t.events[0];
      if (first.name === "search_places")
        first.result.places.push(first.result.places[0]);
    },
  ]) {
    const t = structuredClone(sample);
    mutate(t);
    assert.throws(() => parseTrace(t));
  }
});
test("query URLs preserve constraints and multiple closures", () => {
  const q = {
    ...sample.request,
    via: "library",
    closed: ["stone-bridge", "sun-bridge"],
  };
  assert.deepEqual(fromHash(toHash(q)), q);
  assert.equal(fromHash("#from=unknown&to=deck&mode=free"), undefined);
  assert.equal(fromHash("#from=tower&to=deck&mode=free&closed=foo"), undefined);
});
test("local plans have no simulated MCP lookup events", () => {
  const t = computeTrace(sample.request, (q) => selected(sample, q.stepFree));
  assert.equal(t.source, "wasm");
  assert.deepEqual(t.events, sample.events.slice(2));
});
