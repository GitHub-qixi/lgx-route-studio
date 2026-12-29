# Running Qichuan

[Back to the map](../README.en.md) · [中文](guide.md)

## Follow the five calls

[Replay a saved session](https://github-qixi.github.io/lgx-route-studio/?lang=en#trace) with the [original JSON](../src/data/parks.json). The first search returns two parks. The user chooses Willow Park. A second lookup checks its ID before the agent resolves the destination and compares two routes. Expand a row to see the exact tool arguments and result.

<a href="https://github-qixi.github.io/lgx-route-studio/?lang=en#trace"><img src="./replay-en.png" width="440" alt="Five calls from the recorded session. A search for a park returns two places. The next query checks willow."></a>

## Read the map

Click a landmark to change the endpoints, or a bridge to close it. Compare **Shortest** and **Step-free**. The solid blue line is the selected itinerary. The dashed line shows the alternative. Use **Trace** to inspect, export or import a trace.

The opening example comes from a real [Python MCP session](../src/data/example.json). The [Go planner](https://github.com/GitHub-qixi/lgx-route-mcp) generates a small lookup table for all 4,096 combinations of endpoints, bridge closures and step policies at build time. Common queries work offline after the page loads. Click **Verify** under **Trace** to verify the result with WebAssembly in a worker. Street closures outside the table also use that worker. Switch languages in the header without changing the trip or reloading the page. The English share link includes `?lang=en`. All map data is fictional.

Use the map’s own keyboard controls to zoom with `+` or `-` and pan with the arrow keys. [Why did tapping a park close a bridge?](map-labels.md#why-did-tapping-a-park-close-a-bridge) compares two phone screenshots and shows how to test the actual tap target.

## Ask for directions

Open **Ask** and enter `From south station to art museum, step-free`. The [park example](https://github-qixi.github.io/lgx-route-studio/?lang=en#ask) asks which park you mean. Pick Willow Park (755 m) or River Park (680 m). The [offline grammar](../src/question.ts) accepts a start, a destination, one optional waypoint and a step policy. It keeps current closures. The search index resolves names locally. If the local Python agent is configured, it checks the choices again over MCP.

A visitor typing `park` could mean either park. The question parser searches for the shared name `公园`, then checks the selected ID. In saved routes and raw MCP records `park` still identifies River Park. [Tests](../tests/locale.test.ts) verify that every English label maps back to the right place in Go.

## Development

Use Node.js 24.14+ and Go 1.26+. The build script fetches the tagged Go source, validates the bundled network and compiles the browser engine. Set `LGX_MCP_DIR` to a [v0.3.0 checkout](https://github.com/GitHub-qixi/lgx-route-mcp/tree/v0.3.0) to use the same source locally. The [build](../scripts/engine.mjs) excludes Git metadata so a local checkout and the Go module cache produce the same browser engine with the same toolchain. A [test](../tests/index.test.ts) compares the decompressed and raw WebAssembly bytes.

```sh
npm ci
npm run dev
```

For the local Hono server and SQLite favorites, run `npm run build` followed by `npm start`. Open [localhost](http://127.0.0.1:4174/?lang=en). Set `LGX_ROUTE_AGENT` to the [Python agent](https://github.com/GitHub-qixi/lgx-route-agent) executable and `LGX_ROUTE_MCP` to the Go executable to run an actual stdio MCP session for each query. The server binds to loopback.

To try the full stack with Python 3.11+ and [uv](https://docs.astral.sh/uv/), stop any existing local server and run the following after building. Ensure the Go and uv binary directories are on PATH.

```sh
go install github.com/GitHub-qixi/lgx-route-mcp@v0.3.0
uv tool install git+https://github.com/GitHub-qixi/lgx-route-agent@v0.4.0
LGX_ROUTE_AGENT=lgx-route-agent npm start
```

On Windows, set `$env:LGX_ROUTE_AGENT = "lgx-route-agent"` in PowerShell, then run `npm start`. You can point `LGX_ROUTE_MCP` at the extracted [Windows x64 server](https://github.com/GitHub-qixi/lgx-route-mcp/releases/tag/v0.3.0). The [agent’s quick start](https://github.com/GitHub-qixi/lgx-route-agent/blob/main/README.en.md) explains how to open a resolved trip with `--map-link` or inspect the original trace with `--output walk.json`.

## Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run measure
npm run capture
```

For Firefox and WebKit coverage alongside Chromium, run `npx playwright install firefox webkit` and then `npm run e2e:cross`. See the [phone example](map-labels.md#why-did-tapping-a-park-close-a-bridge).

The Node-to-MCP integration test runs when `LGX_ROUTE_AGENT` is set. After a build, `npm run capture` starts a temporary preview and refreshes the desktop, tablet and phone screenshots in both languages. Browser tests cover both languages, desktop and mobile layouts, closures, playback, favorites, trace validation and accessibility. Set `STUDIO_TEST_MODE` to `local` for Hono or `agent` for the Python/MCP stack with `LGX_ROUTE_AGENT` configured. Playwright starts and stops the server with a disposable in-memory SQLite database. To test a separate deployment, set only `STUDIO_TEST_URL`. These tests add and remove a sample favorite.

Original code and map illustrations use [Apache-2.0](../LICENSE). See [NOTICE](../NOTICE) for upstream credits.
