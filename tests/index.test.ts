import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { gunzipSync } from "node:zlib";
import { bridges, city, sample, type Request } from "../src/domain.ts";
import { indexedLookup, indexedTrace } from "../src/route-index.ts";

before(async () => {
  await import(new URL("../src/generated/wasm_exec.js", import.meta.url).href);
  const go = new globalThis.Go();
  const binary = readFileSync(
    new URL("../public/engine/router.wasm", import.meta.url),
  );
  const { instance } = await WebAssembly.instantiate(binary, go.importObject);
  void go.run(instance);
});

test("the compressed planner matches the raw module and carries no checkout state", () => {
  const base = new URL("../public/engine/", import.meta.url);
  const module = readFileSync(new URL("router.wasm", base));
  const packed = readFileSync(new URL("router.wasm.gz", base));
  assert.ok(gunzipSync(packed).equals(module));
  for (const key of ["vcs.revision=", "vcs.modified=", "vcs.time="]) {
    assert.equal(module.includes(key), false, key);
  }
});

test("every indexed name and substring agrees with live Go lookup", () => {
  const queries = new Set([
    "unknown",
    "constructor",
    "__proto__",
    " PARK ",
    "SOUTH STATION",
    "公园",
    "station",
  ]);
  for (const p of city.places) {
    for (const name of [p.id, p.name, ...p.aliases]) {
      for (let i = 0; i < name.length; i++)
        for (let j = i + 1; j <= name.length; j++) {
          const term = name.slice(i, j).trim();
          if (term) queries.add(term);
        }
    }
  }
  for (const query of queries) {
    const live = JSON.parse(globalThis.lgxSearch(query));
    assert.deepEqual(indexedLookup(query).result, live, query);
  }
});

test("all 4,096 direct routes and 65,536 waypoint routes agree with live Go", () => {
  const ids = city.places.map((p) => p.id);
  let checked = 0;
  for (let mask = 0; mask < 2 ** bridges.length; mask++) {
    const closed = bridges
      .filter((_, i) => mask & (1 << i))
      .map((e) => e.id)
      .sort();
    for (const from of ids)
      for (const to of ids)
        for (const via of [undefined, ...ids]) {
          const q: Request = { from, to, via, stepFree: false, closed };
          const cached = indexedTrace(q);
          assert.ok(cached && cached.source === "index");
          for (const stepFree of [false, true]) {
            const request = JSON.stringify({ ...q, stepFree });
            const live = JSON.parse(globalThis.lgxPlan(request));
            assert.deepEqual(
              stepFree ? cached.routes.stepFree : cached.routes.shortest,
              live,
              request,
            );
            checked++;
          }
        }
  }
  assert.equal(checked, 69632);
});

test("any street closure bypasses the bridge index", () => {
  assert.equal(
    indexedTrace({ ...sample.request, closed: ["sun-bridge", "south"] }),
    undefined,
  );
});
