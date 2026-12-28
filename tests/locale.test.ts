import { test } from "node:test";
import assert from "node:assert/strict";
import { Chinese, English } from "../src/locale.ts";
import { city, sample, toHash } from "../src/domain.ts";
import { indexedLookup, indexedTrace } from "../src/route-index.ts";
import { ask, parseTrip } from "../src/question.ts";

test("every place label is searchable in both languages and every road has a name", () => {
  for (const locale of [Chinese, English]) {
    for (const place of city.places) {
      const alias = locale.placeName(place.id);
      const { result } = indexedLookup(alias);
      assert.deepEqual(
        result.places.map((p) => p.id),
        [place.id],
        alias,
      );
    }
    for (const edge of city.edges) {
      const street = locale.roadName(edge.id);
      assert.notEqual(street, edge.id);
      assert.equal(/[一-鿿]/.test(street), !locale.en);
    }
  }
  assert.equal(Chinese.routeTitle(sample.request), "南站 → 美术馆");
  assert.equal(
    English.routeTitle(sample.request),
    "South Station → Art Museum",
  );
  assert.equal(English.distance(1140), "1,140 m");
  assert.equal(English.steps(1), "1 step");
  assert.equal(English.steps(0), "0 steps");
});

test("park in a question is ambiguous but the route ID park is still exact", async () => {
  const lookup = async (query: string) => indexedLookup(query);
  const session = ask("From the Park to PARK, step-free", [], lookup, true);
  const first = await session.next();
  assert.ok(!first.done);
  assert.equal(first.value.role, "start");
  assert.equal(first.value.query, "park");
  assert.deepEqual(
    first.value.candidates.map((p) => p.id),
    ["willow", "park"],
  );
  const second = await session.next("willow");
  assert.ok(!second.done);
  assert.equal(second.value.role, "destination");
  const final = await session.next("park");
  assert.ok(final.done);
  assert.deepEqual(
    final.value.searches.map((e) => e.arguments.query),
    ["公园", "willow", "park"],
  );
  assert.deepEqual(final.value.question.choices, ["willow", "park"]);
  assert.equal(toHash(final.value.request), "#from=willow&to=park&mode=free");
  assert.equal(indexedLookup("park").result.places[0].id, "park");
  const specific = await ask(
    "River Park to the Art Museum, step-free",
    [],
    lookup,
    true,
  ).next();
  assert.ok(specific.done);
  assert.equal(
    indexedTrace(specific.value.request)?.routes.stepFree.meters,
    680,
  );
  assert.deepEqual(specific.value.question.choices, []);
});

test("unsupported questions remain errors in English and a park stop still needs a choice", async () => {
  assert.throws(
    () => parseTrip("Station to Museum, fastest", true),
    /Use commas/,
  );
  assert.throws(() => parseTrip("Station", true), /Enter a walk/);
  const lookup = async (query: string) => indexedLookup(query);
  await assert.rejects(
    ask("Atlantis to Art Museum", [], lookup, true).next(),
    /No start named/,
  );
  const trip = ask("Station to Museum, via the park", [], lookup, true);
  const first = await trip.next();
  assert.ok(!first.done);
  assert.equal(first.value.role, "stop");
  const result = await trip.next("park");
  assert.ok(result.done);
  assert.equal(result.value.request.via, "park");
});
