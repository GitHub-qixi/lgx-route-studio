import {
  parseTrace,
  requestSchema,
  searchSchema,
  same,
  toHash,
  type Request,
  type Trace,
} from "./domain";
import type { Resolved } from "./question";
import { indexedLookup, indexedTrace } from "./route-index";

export const mode =
  document.querySelector<HTMLMetaElement>('meta[name="route-mode"]')?.content ??
  "browser";
const storageKey = "qichuan.favorites.v1";

async function api(path: string, payload?: unknown): Promise<unknown> {
  const res = await fetch(
    "/api/" + path,
    payload === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(22000),
        },
  );
  if (!res.ok) throw new Error("本机服务连接失败，请检查服务并重试。");
  return res.json();
}

export async function favorites(change?: { query: Request; saved: boolean }) {
  const list = requestSchema.array().max(20);
  if (mode !== "browser") return list.parse(await api("favorites", change));
  const stored = localStorage.getItem(storageKey);
  const rows = stored ? list.parse(JSON.parse(stored)) : [];
  if (!change) return rows;
  const result = rows.filter((q) => toHash(q) !== toHash(change.query));
  if (change.saved) result.unshift(change.query);
  localStorage.setItem(storageKey, JSON.stringify(result.slice(0, 20)));
  return result.slice(0, 20);
}

let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<
  number,
  { resolve: (v: unknown) => void; reject: (err: Error) => void }
>();
function initWorker() {
  const w = new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
  });
  w.onmessage = ({ data }) => {
    const task = pending.get(data.id);
    if (!task) return;
    pending.delete(data.id);
    if (data.error) task.reject(new Error(data.error));
    else task.resolve(data.result);
  };
  w.onerror = () => {
    w.terminate();
    worker = undefined;
    for (const job of pending.values())
      job.reject(new Error("无法启动浏览器算路引擎，请重新加载页面。"));
    pending.clear();
  };
  return w;
}

async function runWorker(query: Request | string) {
  worker ??= initWorker();
  // Older builds exported planning only. Keep their cached binaries separate.
  const url = new URL("./engine/router.wasm?api=2", document.baseURI).href;
  const id = nextId++;
  return new Promise<unknown>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      if (!pending.size) {
        worker?.terminate();
        worker = undefined;
      }
      reject(new Error("下载地图引擎超时，请检查网络后重试。"));
    }, 30000);
    pending.set(id, {
      resolve(value) {
        clearTimeout(timer);
        resolve(value);
      },
      reject(e) {
        clearTimeout(timer);
        reject(e);
      },
    });
    worker!.postMessage({ id, query, url });
  });
}

export async function lookup(query: string, useWasm = false) {
  if (!useWasm) return indexedLookup(query);
  const result = await runWorker(query);
  return searchSchema.parse({
    name: "search_places",
    arguments: { query },
    result,
  });
}

export async function plan(
  query: Request,
  local = false,
  resolved?: Resolved,
): Promise<Trace> {
  const q = requestSchema.parse(query);
  if (resolved && !same(resolved.request, q))
    throw new Error("请重新确认路线。");
  if (!local && mode === "agent") {
    const output = parseTrace(
      await api("plan", { ...q, ask: resolved?.question }),
    );
    if (output.source !== "mcp" || !same(output.request, q))
      throw new Error("收到的行程与请求不符。");
    return output;
  }
  const output = indexedTrace(q) ?? parseTrace(await runWorker(q));
  if (!resolved) return output;
  return parseTrace({
    ...output,
    events: [...resolved.searches, ...output.events],
  });
}

export async function importTrace(file: File) {
  if (file.size > 128 * 1024)
    throw new Error("请选择不超过 128 KB 的 JSON 记录。");
  let trace: Trace;
  try {
    trace = parseTrace(JSON.parse(await file.text()));
  } catch {
    throw new Error("记录格式或路线有误，请选择栖川地图导出的 JSON。");
  }
  await checkTrace(trace);
  return trace;
}

export async function checkTrace(trace: Trace, useWasm = false) {
  const live = useWasm
    ? parseTrace(await runWorker(trace.request))
    : await plan(trace.request, true);
  for (const event of trace.events) {
    if (
      event.name === "search_places" &&
      !same(event.result, (await lookup(event.arguments.query, useWasm)).result)
    )
      throw new Error("地名查找结果与记录不符，导入已取消。");
  }
  if (!same(trace.routes, live.routes))
    throw new Error("重新计算的路线与记录不符，导入已取消。");
}

export function exportTrace(t: Trace) {
  const blob = new Blob([JSON.stringify(t, null, 2) + "\n"], {
    type: "application/json",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "qichuan-" + t.request.from + "-" + t.request.to + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
