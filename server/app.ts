import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { requestSchema } from "../src/domain.ts";
import { questionSchema } from "../src/question.ts";
import type { Favorites } from "./store.ts";
import type { Planner } from "./agent.ts";

const editSchema = z.strictObject({ query: requestSchema, saved: z.boolean() });
const planSchema = requestSchema
  .extend({ ask: questionSchema.optional() })
  .refine((q) => !q.ask || Boolean(q.ask.via) === Boolean(q.via));

export function createApp(db: Favorites, plan?: Planner) {
  const app = new Hono();
  let running = 0;
  app.use("*", async (c, next) => {
    const url = new URL(c.req.url);
    const origin = c.req.header("origin");
    if (
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      (origin && origin !== url.origin)
    )
      return c.json({ error: "仅允许本机同源请求" }, 403);
    if (
      c.req.method === "POST" &&
      c.req.header("content-type")?.split(";")[0] !== "application/json"
    )
      return c.json({ error: "请使用 JSON" }, 415);
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    if (c.req.path.startsWith("/api/")) c.header("Cache-Control", "no-store");
  });
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: 8192,
      onError: (c) => c.json({ error: "请求太大" }, 413),
    }),
  );
  app.get("/api/favorites", (c) => c.json(db.list()));
  app.post("/api/favorites", async (c) => {
    const result = editSchema.safeParse(await c.req.json().catch(() => null));
    if (!result.success) return c.json({ error: "无效的收藏参数" }, 400);
    db.set(result.data.query, result.data.saved);
    return c.json(db.list());
  });
  app.post("/api/plan", async (c) => {
    if (!plan) return c.json({ error: "本机未配置 Python Agent" }, 503);
    const query = planSchema.safeParse(await c.req.json().catch(() => null));
    if (!query.success) return c.json({ error: "请检查路段和地点" }, 400);
    if (running >= 3) return c.json({ error: "规划中，请稍后重试" }, 429);
    running++;
    try {
      const { ask, ...q } = query.data;
      q.closed.sort();
      return c.json(await plan(q, ask));
    } catch {
      return c.json(
        { error: "无法从本机 Agent 取得路线，请检查程序路径和版本。" },
        502,
      );
    } finally {
      running--;
    }
  });
  return app;
}
