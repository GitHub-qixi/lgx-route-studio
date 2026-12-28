// Generate a compact table from the very WebAssembly build we ship. All scores,
// tie-breakers and canonical names still come from the Go routing package.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

export async function precompute(city) {
  await import("../src/generated/wasm_exec.js");
  const go = new globalThis.Go();
  const binary = readFileSync("public/engine/router.wasm");
  const { instance } = await WebAssembly.instantiate(binary, go.importObject);
  void go.run(instance);
  const bridges = city.edges.filter((e) => e.id.endsWith("-bridge"));
  const places = city.places.map((p) => p.id);
  const edges = city.edges.map((e) => e.id);
  // This is a fast path for the small bundled city, without claiming a table
  // would scale to arbitrary networks or arbitrary sets of closed roads.
  if (bridges.length > 4 || places.length > 32)
    throw new Error("Network exceeds table budget");
  const paths = [];
  for (let mask = 0; mask < 2 ** bridges.length; mask++) {
    const closed = bridges.filter((_, i) => mask & (1 << i)).map((b) => b.id);
    for (const stepFree of [false, true]) {
      for (const from of places) {
        for (const to of places) {
          const route = JSON.parse(
            globalThis.lgxPlan(JSON.stringify({ from, to, stepFree, closed })),
          );
          if (route.network !== city.id || typeof route.found !== "boolean")
            throw new Error("Invalid route output");
          const indices = route.segments.map((id) => edges.indexOf(id));
          if (indices.includes(-1)) throw new Error("Unknown edge");
          // [] means zero distance. null represents an unreachable destination.
          paths.push(route.found ? indices : null);
        }
      }
    }
  }
  // Every possible nonempty substring of a place name, alias or ID. Store
  // the actual Go search result so "park" keeps its exact ID priority.
  const terms = new Set();
  for (const p of city.places) {
    for (const name of [p.id, p.name, ...(p.aliases ?? [])]) {
      const chars = Array.from(name.toLowerCase());
      for (let i = 0; i < chars.length; i++)
        for (let j = i + 1; j <= chars.length; j++)
          terms.add(chars.slice(i, j).join("").trim());
    }
  }
  terms.delete("");
  const names = [...terms].sort().map((term) => {
    const match = JSON.parse(globalThis.lgxSearch(term));
    const ids = match.places.map((p) => places.indexOf(p.id));
    if (match.network !== city.id || !ids.length || ids.includes(-1))
      throw new Error("Invalid search output");
    return [term, ids];
  });
  const data = JSON.stringify({ id: city.id, places, edges, paths, names });
  const bytes = gzipSync(data).length;
  if (bytes > 16384)
    throw new Error("Review the map index before increasing the 16 KiB budget");
  writeFileSync("src/generated/qichuan.json", data + "\n");
  console.log(
    "Go index:",
    paths.length,
    "routes,",
    names.length,
    "search terms,",
    bytes,
    "bytes gzipped",
  );
}
