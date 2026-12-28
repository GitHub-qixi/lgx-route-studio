import table from "./generated/qichuan.json" with { type: "json" };
import {
  bridges,
  city,
  computeTrace,
  searchSchema,
  same,
  type Request,
  type Route,
  type Trace,
} from "./domain.ts";

const count = city.places.length;
const ids = new Map(city.places.map((p, i) => [p.id, i]));
const names = new Map(table.names as [string, number[]][]);
const maskById = new Map(bridges.map((e, i) => [e.id, 1 << i]));

if (
  table.id !== city.id ||
  !same(
    table.places,
    city.places.map((p) => p.id),
  ) ||
  !same(
    table.edges,
    city.edges.map((e) => e.id),
  ) ||
  table.paths.length !== 2 ** bridges.length * 2 * count * count
) {
  throw new Error("Route index does not match the bundled map");
}

export function indexedLookup(query: string) {
  const term = query.trim().toLowerCase();
  return searchSchema.parse({
    name: "search_places",
    arguments: { query },
    result: {
      network: city.id,
      places: (names.get(term) ?? []).map((i) => city.places[i]),
    },
  });
}

// One table row per closure set, policy, origin and destination. Each cell is
// a list of edges in the exact order selected by Go, or null for no route.
function decode(q: Request, mask: number): Route {
  const start = (mask * 2 + Number(q.stepFree)) * count * count;
  const leg = (from: string, to: string) =>
    table.paths[start + ids.get(from)! * count + ids.get(to)!];
  const first = leg(q.from, q.via ?? q.to);
  const last = q.via ? leg(q.via, q.to) : [];
  const route: Route = {
    network: city.id,
    found: false,
    meters: 0,
    stairs: 0,
    stops: [],
    segments: [],
  };
  if (first === null || last === null) return route;
  route.found = true;
  route.stops.push(q.from);
  let current = q.from;
  for (const i of [...first, ...last]) {
    const edge = city.edges[i];
    if (!edge || (edge.from !== current && edge.to !== current))
      throw new Error("Disconnected index entry");
    current = edge.from === current ? edge.to : edge.from;
    route.stops.push(current);
    route.segments.push(edge.id);
    route.meters += edge.meters;
    route.stairs += edge.stairs;
  }
  return route;
}

export function indexedTrace(q: Request): Trace | undefined {
  let mask = 0;
  for (const id of q.closed) {
    const bit = maskById.get(id);
    // A share link or imported route can close a street, not just a bridge.
    // The general Wasm planner handles every case outside the small table.
    if (bit === undefined) return undefined;
    mask |= bit;
  }
  return computeTrace(q, (args) => decode(args, mask), "index");
}
