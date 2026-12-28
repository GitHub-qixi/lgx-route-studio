import { z } from "zod";
import network from "./data/network.json" with { type: "json" };
import example from "./data/example.json" with { type: "json" };

export const city = network;
export type Place = (typeof city.places)[number];
export type Edge = (typeof city.edges)[number];
export const bridges = city.edges.filter((e) => e.id.endsWith("-bridge"));
export const places = new Map(city.places.map((p) => [p.id, p]));
export const edges = new Map(city.edges.map((e) => [e.id, e]));
export const placeName = (id: string) => places.get(id)?.name ?? id;
export const distance = (meters: number) =>
  meters.toLocaleString("zh-CN") + " 米";
export const walkMinutes = (meters: number) => Math.ceil(meters / 80);

const placeId = z.string().refine((id) => places.has(id));
const edgeId = z.string().refine((id) => edges.has(id));
const networkId = z.literal(city.id);
const unique = (a: string[]) => new Set(a).size === a.length;
export const requestSchema = z.strictObject({
  from: placeId,
  to: placeId,
  via: placeId.optional(),
  stepFree: z.boolean(),
  closed: z.array(edgeId).max(city.edges.length).refine(unique),
});
export type Request = z.infer<typeof requestSchema>;
const metric = z.number().int().nonnegative();
const routeSchema = z.strictObject({
  network: networkId,
  found: z.boolean(),
  meters: metric,
  stairs: metric,
  stops: z.array(placeId).max(32),
  segments: z.array(edgeId).max(31),
});
export type Route = z.infer<typeof routeSchema>;
const placeSchema = z
  .strictObject({
    id: placeId,
    name: z.string(),
    x: z.number(),
    y: z.number(),
    aliases: z.array(z.string()).optional(),
  })
  .refine((p) => {
    const canonical = places.get(p.id);
    return (
      canonical &&
      p.name === canonical.name &&
      p.x === canonical.x &&
      p.y === canonical.y &&
      (!p.aliases || same(p.aliases, canonical.aliases))
    );
  });
export const searchSchema = z.strictObject({
  name: z.literal("search_places"),
  arguments: z.strictObject({ query: z.string().trim().min(1).max(96) }),
  result: z.strictObject({
    network: networkId,
    places: z
      .array(placeSchema)
      .max(city.places.length)
      .refine((ps) => unique(ps.map((p) => p.id))),
  }),
});
export type SearchEvent = z.infer<typeof searchSchema>;
const eventSchema = z.discriminatedUnion("name", [
  searchSchema,
  z.strictObject({
    name: z.literal("plan_route"),
    arguments: requestSchema,
    result: routeSchema,
  }),
]);
const traceSchema = z.strictObject({
  schemaVersion: z.literal(1),
  source: z.enum(["wasm", "mcp", "index"]),
  network: networkId,
  request: requestSchema,
  routes: z.strictObject({ shortest: routeSchema, stepFree: routeSchema }),
  events: z.array(eventSchema).min(2).max(14),
});
export type Trace = z.infer<typeof traceSchema>;
export const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export const selected = (t: Trace, free = t.request.stepFree) =>
  free ? t.routes.stepFree : t.routes.shortest;
export const routeTitle = (q: Request) =>
  [q.from, ...(q.via ? [q.via] : []), q.to].map(placeName).join(" → ");

function checkRoute(r: Route, q: Request) {
  if (!r.found)
    return !r.stops.length && !r.segments.length && !r.meters && !r.stairs;
  if (
    r.stops.length !== r.segments.length + 1 ||
    r.stops[0] !== q.from ||
    r.stops.at(-1) !== q.to ||
    (q.via && !r.stops.includes(q.via)) ||
    (q.stepFree && r.stairs)
  )
    return false;
  let meters = 0,
    stairs = 0;
  for (const [i, id] of r.segments.entries()) {
    const e = edges.get(id)!;
    const a = r.stops[i],
      b = r.stops[i + 1];
    if (
      q.closed.includes(id) ||
      !((e.from === a && e.to === b) || (e.from === b && e.to === a))
    )
      return false;
    meters += e.meters;
    stairs += e.stairs;
  }
  return meters === r.meters && stairs === r.stairs;
}

// Never turn arbitrary imported IDs, tool results or geometries into map elements.
export function parseTrace(input: unknown): Trace {
  const trace = traceSchema.parse(input);
  const { request: q, routes, events } = trace;
  const plans = events.filter((e) => e.name === "plan_route");
  const searches = events.filter((e) => e.name === "search_places");
  const resolved = new Set(
    searches.flatMap((e) =>
      e.result.places.length === 1 ? [e.result.places[0].id] : [],
    ),
  );
  if (
    plans.length !== 2 ||
    events.slice(-2).some((e) => e.name !== "plan_route") ||
    ((trace.source === "mcp" || searches.length > 0) &&
      [q.from, q.to, q.via].some((id) => id && !resolved.has(id)))
  ) {
    throw new Error("调用顺序或地点不匹配");
  }
  for (const free of [false, true]) {
    const req = { ...q, stepFree: free };
    const r = selected(trace, free);
    const plan = plans[Number(free)];
    if (
      !same(plan.arguments, req) ||
      !same(plan.result, r) ||
      !checkRoute(r, req)
    ) {
      throw new Error("路段和调用记录不一致");
    }
  }
  if (
    (routes.stepFree.found &&
      (!routes.shortest.found ||
        routes.stepFree.meters < routes.shortest.meters)) ||
    (routes.shortest.found &&
      !routes.shortest.stairs &&
      (!routes.stepFree.found ||
        routes.stepFree.meters !== routes.shortest.meters))
  ) {
    throw new Error("两条路线的距离不一致");
  }
  return trace;
}

export function computeTrace(
  q: Request,
  plan: (args: Request) => Route,
  source: "wasm" | "index" = "wasm",
): Trace {
  const events = [false, true].map((stepFree) => {
    const args = { ...q, stepFree };
    return { name: "plan_route", arguments: args, result: plan(args) };
  });
  return parseTrace({
    schemaVersion: 1,
    source,
    network: city.id,
    request: q,
    routes: { shortest: events[0].result, stepFree: events[1].result },
    events,
  });
}
export const sample = parseTrace(example);

export function fromHash(hash: string): Request | undefined {
  if (!hash || hash === "#") return;
  const params = new URLSearchParams(hash.slice(1));
  const pref = params.get("mode");
  if (pref !== "free" && pref !== "short") return;
  const parsed = requestSchema.safeParse({
    from: params.get("from"),
    to: params.get("to"),
    via: params.get("via") ?? undefined,
    stepFree: pref === "free",
    closed: params.getAll("closed").sort(),
  });
  return parsed.success ? parsed.data : undefined;
}
export function toHash(q: Request) {
  const params = new URLSearchParams({
    from: q.from,
    to: q.to,
    mode: q.stepFree ? "free" : "short",
  });
  if (q.via) params.set("via", q.via);
  q.closed.forEach((id) => params.append("closed", id));
  return "#" + params;
}
