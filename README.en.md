# Qichuan walking map

**[Replay five MCP calls](https://github-qixi.github.io/lgx-route-studio/?lang=en#trace)** · [Pick a park](https://github-qixi.github.io/lgx-route-studio/?lang=en#ask) · [Open the map](https://github-qixi.github.io/lgx-route-studio/?lang=en) · [中文](README.md)

“From the park to the museum, step-free.” Which park? [Willow Park](https://github-qixi.github.io/lgx-route-studio/?lang=en#from=willow&to=museum&mode=free) is 755 m away. [River Park](https://github-qixi.github.io/lgx-route-studio/?lang=en#from=park&to=museum&mode=free) is 680 m away. Follow the agent’s choice, expand a tool call or verify the walk with Go in the browser.

<p><a href="https://github-qixi.github.io/lgx-route-studio/?lang=en">
  <picture>
    <source media="(max-width: 479px)" srcset="./docs/qichuan-phone-en.png">
    <source media="(max-width: 1119px)" srcset="./docs/qichuan-tablet-en.png">
    <img src="./docs/qichuan-en.png" width="100%" alt="Qichuan walking map. From South Station to Art Museum, the dashed route has 36 steps in 1,140 m. The solid route avoids them in 1,440 m.">
  </picture>
</a></p>

From **South Station**, avoiding 36 steps adds 300 m. [Close Sun Bridge](https://github-qixi.github.io/lgx-route-studio/?lang=en#from=station&to=museum&mode=free&closed=sun-bridge) to see where the detour goes.

The public demo uses fictional data, [a recorded Python session](src/data/parks.json) and [local rules](src/question.ts). No model or API key is required.

## Run locally

With Node.js 24.14+ and Go 1.26+ installed, run

```sh
npm ci
npm run dev
```

[React map](src/map/WalkingMap.tsx) · [Trace validation](src/domain.ts) · [Hono API](server/app.ts) · [SQLite favorites](server/store.ts)

See the [developer guide](docs/guide.en.md) for live Python/MCP queries, local storage and browser tests.

[Apache-2.0](LICENSE) · [Credits](NOTICE)
