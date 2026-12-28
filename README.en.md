# Qichuan walking map

How far would you walk to avoid 36 steps? In this fictional city, the detour from South Station to the art museum costs 300 extra meters.

**[Open the map](https://github-qixi.github.io/lgx-route-studio/?lang=en)** · [Ask about a park](https://github-qixi.github.io/lgx-route-studio/?lang=en#ask) · [Close Sun Bridge](https://github-qixi.github.io/lgx-route-studio/?lang=en#from=station&to=museum&mode=free&closed=sun-bridge) · [中文](README.md)

<p><a href="https://github-qixi.github.io/lgx-route-studio/?lang=en">
  <picture>
    <source media="(max-width: 479px)" srcset="./docs/qichuan-phone-en.png">
    <source media="(max-width: 1119px)" srcset="./docs/qichuan-tablet-en.png">
    <img src="./docs/qichuan-en.png" width="100%" alt="Qichuan walking map. From South Station to Art Museum, the dashed route has 36 steps in 1,140 m. The solid route avoids them in 1,440 m.">
  </picture>
</a></p>

Click a landmark to change the endpoints, or a bridge to close it. Compare **Shortest** and **Step-free**. The solid blue line is the selected itinerary. The dashed line shows the alternative. Use **Trace** to inspect, export or import a trace.

The opening example comes from a real [Python MCP session](src/data/example.json). The [Go planner](https://github.com/GitHub-qixi/lgx-route-mcp) generates a small lookup table for all 4,096 combinations of endpoints, bridge closures and step policies at build time. Common queries work offline after the page loads. Click **Verify** under **Trace** to verify the result with WebAssembly in a worker. Street closures outside the table also use that worker. Switch languages in the header without changing the trip or reloading the page. The English share link includes `?lang=en`. All map data is fictional.

Use the map’s own keyboard controls to zoom with `+` or `-` and pan with the arrow keys. [Why did tapping a park close a bridge?](docs/map-labels.md#why-did-tapping-a-park-close-a-bridge) compares two phone screenshots and shows how to test the actual tap target.

## Ask for directions

Open **Ask** and enter `From south station to art museum, step-free`. The [park example](https://github-qixi.github.io/lgx-route-studio/?lang=en#ask) asks which park you mean. Pick Willow Park (755 m) or River Park (680 m). The [offline grammar](src/question.ts) accepts a start, a destination, one optional waypoint and a step policy. It keeps current closures. The search index resolves names locally. If the local Python agent is configured, it checks the choices again over MCP.

A visitor typing `park` could mean either park. The question parser searches for the shared name `公园`, then checks the selected ID. In saved routes and raw MCP records `park` still identifies River Park. [Tests](tests/locale.test.ts) verify that every English label maps back to the right place in Go.

## Development

Use Node.js 24.14+ and Go 1.26+. The build script fetches the tagged Go source, validates the bundled network and compiles the browser engine. Set `LGX_MCP_DIR` to use a local checkout instead.

```sh
npm ci
npm run dev
```

For the local Hono server and SQLite favorites, run `npm run build` followed by `npm start`. Open [localhost](http://127.0.0.1:4174/?lang=en). Set `LGX_ROUTE_AGENT` to the [Python agent](https://github.com/GitHub-qixi/lgx-route-agent) executable and `LGX_ROUTE_MCP` to the Go executable to run an actual stdio MCP session for each query. The server binds to loopback.

To try the full stack with Python 3.11+ and [uv](https://docs.astral.sh/uv/), stop any existing local server and run the following after building. Ensure the Go and uv binary directories are on PATH.

```sh
go install github.com/GitHub-qixi/lgx-route-mcp@v0.2.1
uv tool install git+https://github.com/GitHub-qixi/lgx-route-agent@v0.3.0
LGX_ROUTE_AGENT=lgx-route-agent npm start
```

On Windows, set `$env:LGX_ROUTE_AGENT = "lgx-route-agent"` in PowerShell, then run `npm start`. You can point `LGX_ROUTE_MCP` at the extracted [Windows x64 server](https://github.com/GitHub-qixi/lgx-route-mcp/releases/tag/v0.2.1). The [agent’s quick start](https://github.com/GitHub-qixi/lgx-route-agent/blob/main/README.en.md) explains how to open a resolved trip with `--map-link` or inspect the original trace with `--output walk.json`.

## Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run measure
npm run capture
```

For Firefox and WebKit coverage alongside Chromium, run `npx playwright install firefox webkit` and then `npm run e2e:cross`. See the [phone example](docs/map-labels.md#why-did-tapping-a-park-close-a-bridge).

The Node-to-MCP integration test runs when `LGX_ROUTE_AGENT` is set. After a build, `npm run capture` starts a temporary preview and refreshes the desktop, tablet and phone screenshots in both languages. Browser tests cover both languages, desktop and mobile layouts, closures, playback, favorites, trace validation and accessibility. Set `STUDIO_TEST_MODE` to `local` for Hono or `agent` for the Python/MCP stack with `LGX_ROUTE_AGENT` configured. Playwright starts and stops the server with a disposable in-memory SQLite database. To test a separate deployment, set only `STUDIO_TEST_URL`. These tests add and remove a sample favorite.

Original code and map illustrations use [Apache-2.0](LICENSE). See [NOTICE](NOTICE) for upstream credits.
