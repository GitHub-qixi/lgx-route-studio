import { test } from "node:test";
import assert from "node:assert/strict";
import { bridges } from "../src/domain.ts";
import { layoutLabels, type Box, type Label } from "../src/map/labels.ts";

function intersects(a: Box, b: Box) {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  );
}

test("each built-in bridge is anchored to two riverbank vertices", () => {
  assert.equal(bridges.length, 3);
  for (const bridge of bridges) {
    assert.equal(bridge.shape.length, 2, bridge.id);
    const [west, east] = bridge.shape;
    assert.ok(west[0] < east[0], bridge.id);
  }
});

test("unobstructed labels stay anchored and repeated layouts are stable", () => {
  const fixed = [{ x: 11, y: 10, w: 130, h: 28 }];
  const a: Label = { kind: "pin", x: 19, y: 88, w: 76, h: 16 };
  const b: Label = { kind: "bridge", x: 121, y: 60, w: 86, h: 24 };
  const labels = [a, b];
  const before = structuredClone({ fixed, labels });
  const offsets = layoutLabels(320, 328, fixed, labels);
  assert.deepEqual(offsets, [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]);
  assert.deepEqual(layoutLabels(320, 328, fixed, labels), offsets);
  assert.deepEqual({ fixed, labels }, before);
});

test("a bridge avoids a pin and keeps its name when room is tight", () => {
  // A narrow phone with Willow Park selected and a label close to the edge.
  const fixed = [
    { x: 104, y: 70, w: 25, h: 25 },
    { x: 11, y: 10, w: 133, h: 28 },
  ];
  const labels: Label[] = [
    { kind: "pin", x: 82, y: 99, w: 69, h: 16 },
    { kind: "bridge", x: 116, y: 62, w: 79, h: 24 },
    { kind: "place", x: 277, y: 171, w: 48, h: 15 },
  ];
  const shifts = layoutLabels(320, 328, fixed, labels);
  assert.deepEqual(shifts[0], { x: 0, y: 0 });
  const placed = labels.map((b, i) => ({
    ...b,
    x: b.x + shifts[i].x,
    y: b.y + shifts[i].y,
  }));
  for (const [i, b] of placed.entries()) {
    assert.ok(b.x >= 0 && b.x + b.w <= 320 && b.y >= 0 && b.y + b.h <= 328);
    for (const obstacle of [...fixed, ...placed.slice(0, i)])
      assert.ok(!intersects(b, obstacle));
  }
});

test("place names yield to button targets regardless of DOM order", () => {
  const label: Label = { kind: "place", x: 148, y: 144, w: 44, h: 16 };
  const button: Label = { kind: "bridge", x: 144, y: 132, w: 65, h: 24 };
  const [name, bridge] = layoutLabels(320, 328, [], [label, button]);
  assert.deepEqual(bridge, { x: 0, y: 0 });
  assert.deepEqual(layoutLabels(320, 328, [], [button, label]), [bridge, name]);
  assert.equal(
    intersects(button, { ...label, x: label.x + name.x, y: label.y + name.y }),
    false,
  );
});
