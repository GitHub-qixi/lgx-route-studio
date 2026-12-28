import { test } from "node:test";
import assert from "node:assert/strict";
import { ask, parseTrip, questionSchema } from "../src/question.ts";
import { searchSchema, places, city } from "../src/domain.ts";

function fixture() {
  const calls: string[] = [];
  const lookup = async (query: string) => {
    const result =
      query === "公园" ? ["willow", "park"] : places.has(query) ? [query] : [];
    calls.push(query);
    return searchSchema.parse({
      name: "search_places",
      arguments: { query },
      result: { network: city.id, places: result.map((id) => places.get(id)) },
    });
  };
  return { calls, lookup };
}

test("offline grammar keeps one waypoint and the step policy", () => {
  for (const text of [
    "从南站到美术馆，途经图书馆，避开台阶",
    "南站 → 美术馆，避开楼梯，经过图书馆",
    "南站去美术馆，轮椅，经由图书馆",
  ]) {
    const { question, stepFree } = parseTrip(text);
    assert.deepEqual(question, {
      from: "南站",
      to: "美术馆",
      via: "图书馆",
      choices: [],
    });
    assert.equal(stepFree, true);
  }
  const en = parseTrip(
    "From south station to art museum, step-free, via library",
  );
  assert.deepEqual(en.question, {
    from: "south station",
    to: "art museum",
    via: "library",
    choices: [],
  });
  assert.ok(en.stepFree);
  assert.equal(parseTrip("南站到书店").stepFree, false);
});

test("unsupported constraints and extra waypoints are visible errors", () => {
  for (const text of [
    "",
    "南站",
    "南站到书店，封闭石阶桥",
    "南站到书店，途经花园，经过塔",
    "X".repeat(257),
    "A到B，快点",
  ])
    assert.throws(() => parseTrip(text));
  assert.equal(
    questionSchema.safeParse({
      from: "南站",
      to: "书店",
      choices: ["no-such-place"],
    }).success,
    false,
  );
});

test("ambiguity suspends before planning, then resumes with verified place IDs", async () => {
  const { lookup, calls } = fixture();
  const dialogue = ask(
    "公园到公园，途经garden，避开台阶",
    ["stone-bridge"],
    lookup,
  );
  const first = await dialogue.next();
  assert.ok(!first.done);
  assert.equal(first.value.role, "起点");
  assert.deepEqual(calls, ["公园"]);
  assert.deepEqual(
    first.value.candidates.map((p) => p.id),
    ["willow", "park"],
  );
  const second = await dialogue.next("willow");
  assert.ok(!second.done);
  assert.equal(second.value.role, "终点");
  const result = await dialogue.next("park");
  assert.ok(result.done);
  assert.deepEqual(calls, ["公园", "willow", "park", "garden"]);
  assert.deepEqual(result.value.question.choices, ["willow", "park"]);
  assert.deepEqual(result.value.request, {
    from: "willow",
    to: "park",
    via: "garden",
    closed: ["stone-bridge"],
    stepFree: true,
  });
  assert.equal(result.value.searches.length, 4);
});

test("rejects unknown places and choices outside the list", async () => {
  await assert.rejects(
    ask("unknown到park", [], fixture().lookup).next(),
    /找不到起点/,
  );
  const { lookup, calls } = fixture();
  const d = ask("公园到museum", [], lookup);
  await d.next();
  await assert.rejects(d.next("tower"), /列表/);
  assert.deepEqual(calls, ["公园"]);
});

test("only ambiguous fields need answers, including a waypoint", async () => {
  const { lookup, calls } = fixture();
  const d = ask("station到station，途经公园", [], lookup);
  const first = await d.next();
  assert.ok(!first.done);
  assert.equal(first.value.role, "途经点");
  const result = await d.next("park");
  assert.ok(result.done);
  assert.deepEqual(calls, ["station", "公园", "park"]);
  assert.equal(result.value.request.via, "park");
});
