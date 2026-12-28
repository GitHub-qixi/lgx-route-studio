# Qichuan walking map

How far would you walk to avoid 36 steps? In this fictional city, the detour from South Station to the art museum costs 300 extra meters.

**[Open the map](https://github-qixi.github.io/lgx-route-studio/)** · [Close the southern bridge](https://github-qixi.github.io/lgx-route-studio/#from=station&to=museum&mode=free&closed=sun-bridge) · [中文](README.md)

[![Two routes across the river in Qichuan](docs/qichuan.png)](https://github-qixi.github.io/lgx-route-studio/)

Click a landmark to change the endpoints, or a bridge to close it. Switch between **最短路线** (shortest) and **避开台阶** (no stairs). The solid blue line is the selected itinerary. The dashed line shows the alternative. Use **调用记录** to inspect, export or import a trace.

The opening example comes from a real [Python MCP session](src/data/example.json). The [Go planner](https://github.com/GitHub-qixi/lgx-route-mcp) generates a small lookup table for all 4,096 combinations of endpoints, bridge closures and step policies at build time. Common queries work offline after the page loads. Click **复算** under **调用记录** to verify the result with WebAssembly in a worker. Street closures outside the table also use that worker. The UI is in Chinese. All map data is fictional.

## Ask for directions

Open **问路** and enter `From south station to art museum, step-free`. The [park example](https://github-qixi.github.io/lgx-route-studio/#ask) asks which park you mean. Pick 柳堤公园 (Willow Park, 755 m) or 滨江公园 (River Park, 680 m). The [offline grammar](src/question.ts) accepts a start, a destination, one optional waypoint and a step policy. It keeps current closures. The search index resolves names locally. If the local Python agent is configured, it checks the choices again over MCP.

## Development

Use Node.js 24.14+ and Go 1.26+. The build script fetches the tagged Go source, validates the bundled network and compiles the browser engine. Set `LGX_MCP_DIR` to use a local checkout instead.

```sh
npm ci
npm run dev
```

For the local Hono server and SQLite favorites, run `npm run build` followed by `npm start`. Open [localhost](http://127.0.0.1:4174/). Set `LGX_ROUTE_AGENT` to the [Python agent](https://github.com/GitHub-qixi/lgx-route-agent) executable and `LGX_ROUTE_MCP` to the Go executable to run an actual stdio MCP session for each query. The server binds to loopback.

## Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run measure
```

The Node-to-MCP integration test runs when `LGX_ROUTE_AGENT` is set. Browser tests cover desktop and mobile layouts, closures, playback, favorites, trace validation and accessibility. Set `STUDIO_TEST_MODE` to `local` for Hono or `agent` for the Python/MCP stack with `LGX_ROUTE_AGENT` configured. Playwright starts and stops the server with a disposable in-memory SQLite database. To test a separate deployment, set only `STUDIO_TEST_URL`. These tests add and remove a sample favorite.

Original code and map illustrations use [Apache-2.0](LICENSE). See [NOTICE](NOTICE) for upstream credits.
