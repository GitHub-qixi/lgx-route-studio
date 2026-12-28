import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { readFileSync, mkdirSync } from "node:fs";
import { createApp } from "./app.ts";
import { Favorites } from "./store.ts";
import { pythonAgent } from "./agent.ts";

const binary = process.env.LGX_ROUTE_AGENT;
const mode = binary ? "agent" : "local";
const index = readFileSync("./dist/index.html", "utf8").replace(
  /name="route-mode" content="browser"/,
  `name="route-mode" content="${mode}"`,
);
const temporary = process.env.LGX_EPHEMERAL === "1";
if (!temporary) mkdirSync("data", { recursive: true });
const db = new Favorites(temporary ? ":memory:" : "./data/favorites.db");
const app = createApp(db, binary ? pythonAgent(binary) : undefined);
app.get("/", (c) => c.html(index));
app.get("/index.html", (c) => c.html(index));
app.use("/*", serveStatic({ root: "./dist" }));
const server = serve(
  {
    fetch: app.fetch,
    hostname: "127.0.0.1",
    port: Number(process.env.PORT ?? 4174),
  },
  (info) =>
    console.log(`栖川步行地图  http://127.0.0.1:${info.port}  (${mode})`),
);
const stop = () => server.close(() => db.close());
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
