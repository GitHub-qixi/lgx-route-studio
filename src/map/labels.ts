// Keep the map's geographic coordinates fixed. Only the text and bridge
// buttons move. The DOM adapter below measures the user's actual typeface.
export type Box = { x: number; y: number; w: number; h: number };
type Offset = { x: number; y: number };
type Kind = "bridge" | "pin" | "stop" | "place";
export type Label = Box & { kind: Kind };

function offsets(bridge: boolean): Offset[] {
  const choices: Offset[] = [];
  for (let y = bridge ? -36 : 0; y <= (bridge ? 12 : 20); y += 2) {
    for (let x = -28; x <= 28; x += 2) choices.push({ x, y });
  }
  // Keep names close below a point. A bridge button can move farther
  // upstream than sideways so that it stays over the river.
  const cost = (p: Offset) =>
    Math.abs(p.x) * (bridge ? 2 : 1) + Math.abs(p.y) * (bridge ? 1 : 2);
  return choices.sort((a, b) => cost(a) - cost(b));
}
const names = offsets(false);
const crossings = offsets(true);
const priority = { bridge: 0, pin: 1, stop: 2, place: 3 };

function alternatives(item: Label) {
  // If the space below a landmark is full, try the opposite side. Pins
  // protrude further above their coordinates than ordinary dots.
  const above = -item.h - (item.kind === "pin" ? 40 : 18);
  const dx = item.w / 2 + (item.kind === "pin" ? 18 : 11);
  const end = Math.max(0, item.w / 2 - 3);
  const beside = -item.h / 2 - (item.kind === "pin" ? 16 : 8);
  const fallback: Offset[] = [];
  for (const y of [0, 4, 8, 12]) {
    fallback.push({ x: -end, y }, { x: end, y });
  }
  for (const x of [0, -8, 8, -16, 16, -24, 24]) {
    fallback.push({ x, y: above });
  }
  for (const y of [0, -4, 4, -8, 8, -12, 12, -16, 16, -20, 20]) {
    for (let gap = 0; gap <= 6; gap += 3) {
      fallback.push(
        { x: -dx - gap, y: beside + y },
        { x: dx + gap, y: beside + y },
      );
    }
  }
  return fallback;
}

function overlap(a: Box, b: Box) {
  const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + 2;
  if (dx <= 0) return 0;
  const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + 2;
  return dx * Math.max(0, dy);
}

// Offsets are returned in input order. On a packed view, use the smallest
// remaining overlap rather than sending a label far from its landmark.
export function layoutLabels(
  w: number,
  h: number,
  fixed: Box[],
  labels: Label[],
) {
  const taken = fixed.slice();
  const result: Offset[] = [];
  const order = labels
    .map((_, i) => i)
    .sort((a, b) => priority[labels[a].kind] - priority[labels[b].kind]);
  for (const i of order) {
    const item = labels[i];
    const candidates = item.kind === "bridge" ? crossings : names;
    let best = candidates[0],
      score = Infinity;
    function tryOffsets(choices: Offset[]) {
      for (const offset of choices) {
        const b = {
          x: item.x + offset.x,
          y: item.y + offset.y,
          w: item.w,
          h: item.h,
        };
        const outside = Math.max(
          0,
          2 - b.x,
          2 - b.y,
          b.x + b.w - w + 2,
          b.y + b.h - h + 2,
        );
        let conflict = 100 * outside;
        for (const obstacle of taken) {
          conflict += overlap(b, obstacle);
          if (conflict >= score) break;
        }
        if (conflict < score) {
          best = offset;
          score = conflict;
        }
        if (score === 0) break;
      }
    }
    tryOffsets(candidates);
    if (score > 0 && item.kind !== "bridge") tryOffsets(alternatives(item));
    result[i] = best;
    // Extra horizontal padding prevents two neighbouring place names from
    // reading like a single phrase when both sit on the same baseline.
    const pad = item.kind === "bridge" ? 0 : 2;
    taken.push({
      x: item.x + best.x - pad,
      y: item.y + best.y,
      w: item.w + 2 * pad,
      h: item.h,
    });
  }
  return result;
}

const previous = new WeakMap<HTMLElement, Offset>();

export function arrangeLabels(map: HTMLElement) {
  const frame = map.getBoundingClientRect();
  const measure = (el: HTMLElement): Box => {
    const r = el.getBoundingClientRect();
    const offset = previous.get(el);
    return {
      x: r.left - frame.left - (offset?.x ?? 0),
      y: r.top - frame.top - (offset?.y ?? 0),
      w: r.width,
      h: r.height,
    };
  };
  // Read all boxes first, then commit shifts together. Subtract the last
  // translation so rerenders and language switches cannot accumulate drift.
  const obstacles = Array.from(
    map.querySelectorAll<HTMLElement>(
      ".dot,.legend,.map-tools,.map-credit,.compare-toggle",
    ),
    measure,
  );
  const nodes = Array.from(map.querySelectorAll<HTMLElement>(".bridge,.label"));
  const labels = nodes.map((node): Label => ({
    ...measure(node),
    kind: node.classList.contains("bridge")
      ? "bridge"
      : node.closest(".pin")
        ? "pin"
        : node.closest(".on-route")
          ? "stop"
          : "place",
  }));
  const moved = layoutLabels(frame.width, frame.height, obstacles, labels);
  nodes.forEach((el, i) => {
    const delta = moved[i];
    const old = previous.get(el);
    const item = labels[i];
    if (item.kind === "bridge") {
      // A lifted bridge button gets a short leader back to its river crossing.
      const gap = parseFloat(el.style.top) - item.y - delta.y - item.h;
      const len = gap >= 12 ? Math.round(gap) - 3 : 0;
      const x = Math.min(item.w * 0.4, Math.max(-item.w * 0.4, -delta.x));
      el.style.setProperty("--stem", len + "px");
      el.style.setProperty("--anchor", x + "px");
    }
    if ((old?.x ?? 0) === delta.x && (old?.y ?? 0) === delta.y) return;
    el.style.translate = delta.x + "px " + delta.y + "px";
    previous.set(el, delta);
  });
}
