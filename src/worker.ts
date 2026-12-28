import "./generated/wasm_exec.js";
import { computeTrace, type Request } from "./domain";

declare global {
  var lgxPlan: (json: string) => string;
  var lgxSearch: (query: string) => string;
  var Go: new () => {
    importObject: WebAssembly.Imports;
    run: (instance: WebAssembly.Instance) => Promise<void>;
  };
}

async function binary(url: string) {
  if (typeof DecompressionStream !== "undefined") {
    try {
      const archive = new URL(url);
      archive.pathname += ".gz";
      const compressed = await fetch(archive);
      if (compressed.ok) {
        const blob = await compressed.blob();
        const header = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
        // A static host may already have decompressed the response.
        if (header[0] === 0 && header[1] === 97) return blob.arrayBuffer();
        if (header[0] === 31 && header[1] === 139) {
          return await new Response(
            blob.stream().pipeThrough(new DecompressionStream("gzip")),
          ).arrayBuffer();
        }
      }
    } catch {
      // Fall through to the uncompressed build on older browsers or proxies.
    }
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error("Wasm fetch failed");
  return response.arrayBuffer();
}

async function load(url: string) {
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(
    await binary(url),
    go.importObject,
  );
  // The Go runtime stays alive while this worker handles multiple queries.
  void go.run(instance);
  if (!globalThis.lgxPlan || !globalThis.lgxSearch)
    throw new Error("Wasm not ready");
}

let boot: Promise<void> | undefined;
self.onmessage = async ({
  data,
}: {
  data: { id: number; query: Request | string; url: string };
}) => {
  try {
    await (boot ??= load(data.url));
    const result =
      typeof data.query === "string"
        ? JSON.parse(globalThis.lgxSearch(data.query))
        : computeTrace(data.query, (req) =>
            JSON.parse(globalThis.lgxPlan(JSON.stringify(req))),
          );
    self.postMessage({ id: data.id, result });
  } catch {
    boot = undefined;
    self.postMessage({
      id: data.id,
      error: "地图引擎加载失败，请检查网络后重试。",
    });
  }
};
