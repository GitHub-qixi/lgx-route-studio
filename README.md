# 栖川步行地图

从南站到美术馆，避开 36 级台阶要多走 300 米。试着封闭晴川桥，看看下一个可行的方案。

**[打开地图](https://github-qixi.github.io/lgx-route-studio/)** · [问路](https://github-qixi.github.io/lgx-route-studio/#ask) · [封桥绕行](https://github-qixi.github.io/lgx-route-studio/#from=station&to=museum&mode=free&closed=sun-bridge) · [English](README.en.md)

<p><a href="https://github-qixi.github.io/lgx-route-studio/">
  <picture>
    <source media="(max-width: 479px)" srcset="./docs/qichuan-phone.png">
    <source media="(max-width: 1119px)" srcset="./docs/qichuan-tablet.png">
    <img src="./docs/qichuan.png" width="100%" alt="栖川步行地图。南站到美术馆，虚线经过 36 级台阶，全程 1,140 米。蓝色实线避开台阶，全程 1,440 米。">
  </picture>
</a></p>

`lgx-route-studio` 是一套 TypeScript 全栈应用，前端用 React 和 SVG 绘图，本地服务用 Hono 和 SQLite 管理收藏。示例城市采用虚构数据，距离来自路段权重，时间按每分钟 80 米估算。地图只用于演示。

## 可以试什么

- 通过右上角「EN」切换到[英文地图](https://github-qixi.github.io/lgx-route-studio/?lang=en)。路线、调用记录和封路条件都保留，分享链接会带上语言。
- 点击「问路」，输入“公园到美术馆，避开台阶”。两个公园分居河两岸，程序会先问你从哪一处出发。选柳堤公园是 755 米，选滨江公园是 680 米。
- 点地图上的地点设置起终点或途经点。点击桥名模拟封闭，再点一次恢复通行。
- 在「最短路线」与「避开台阶」之间切换。实线代表当前选择，虚线代表对照路线。点击路线详情里的路段，地图会高亮对应位置。
- 将终点换成观景台，观察无台阶路线不可达时的处理。可以[直接打开这个案例](https://github-qixi.github.io/lgx-route-studio/#from=station&to=deck&mode=free)。
- 在「调用记录」中查看每一步，导出 JSON 或导入 [Python Agent 的实际记录](https://github.com/GitHub-qixi/lgx-route-agent/blob/v0.3.0/examples/station.json)。导入时自动校验地点、路径、距离和台阶。点击「复算」可再用 Go WebAssembly 实时核对。
- 聚焦地图后用 `+`、`-` 和方向键缩放平移。地点和封路也能通过表单操作。分享链接只含路线参数和可选的语言标记。

## 三种运行方式

| 环境 | 如何算路 | 收藏位置 |
| --- | --- | --- |
| GitHub Pages、开发服务器、静态预览 | 本地路线索引，复算时使用 Go WebAssembly | 当前浏览器 |
| 本机 Node 服务 | 同一份索引与 WebAssembly | 本地 SQLite |
| 本机 Node 服务配置 `LGX_ROUTE_AGENT` | Node 调用 Python，Python 通过 MCP 连接 Go | 本地 SQLite |

首屏展示[实测 MCP 示例](src/data/example.json)。修改路线后，调用记录会注明实际使用的引擎。在线版不连接模型，不需要密钥。

构建时用 Go 引擎生成 4,096 条路线和 617 个地名片段的查询结果。页面加载完毕后，普通问路和封桥可断网操作。点击「复算」，或导入封闭普通街道的路线时，浏览器才按需加载完整算路引擎。[首个查询的性能对照](docs/first-query.md)介绍了模拟慢网测试和结果校验。

「问路」用[有限的中英文句式](src/question.ts)识别起终点、一个途经点和台阶偏好。已有封路条件会保留。浏览器先在本机查找地名，有多个候选时暂停，确认后再继续。在 Agent 模式中，Node 把地名与选择送给本机 Python 进程，通过 MCP 再次核对并规划。导出的记录中有查询用的地名，分享链接和收藏均不包含问路原文。

问路框里的 `park` 会先查两座公园，确认后再查选中的 ID。路线参数里的 `park` 已经是滨江公园的编号，打开旧链接时无需追问。[双语测试](tests/locale.test.ts)核对所有地名都能找到对应地点。

## 本地运行

需要 Node.js 24.14+ 和 Go 1.26+。首次构建会下载固定版本的 [lgx-route-mcp](https://github.com/GitHub-qixi/lgx-route-mcp)，在本机编译 WebAssembly，并核对路网数据。已克隆配套仓库时可用 `LGX_MCP_DIR` 指向其根目录。

```sh
npm ci
npm run dev
```

运行本地 API 和 SQLite 收藏服务，打开 [127.0.0.1:4174](http://127.0.0.1:4174/)。

```sh
npm run build
npm start
```

如需接入真实 MCP，安装 Python 3.11+ 和 [uv](https://docs.astral.sh/uv/)，将 Go 和 uv 的可执行目录加入 PATH。构建完成后，停止上面的服务，再从 Bash 启动。

```sh
go install github.com/GitHub-qixi/lgx-route-mcp@v0.2.1
uv tool install git+https://github.com/GitHub-qixi/lgx-route-agent@v0.3.0
LGX_ROUTE_AGENT=lgx-route-agent npm start
```

[Windows x64 便携包](https://github.com/GitHub-qixi/lgx-route-mcp/releases/tag/v0.2.1)也可以作为本机 MCP 服务。设好程序路径后，运行 `lgx-route-agent "公园到美术馆，避开台阶" --choose willow --map-link` 可以直接生成[网页版路线](https://github-qixi.github.io/lgx-route-studio/#from=willow&to=museum&mode=free)。要看原始工具调用，用 `--output walk.json` 保存，在「调用记录」中导入。

在 PowerShell 中使用 `$env:LGX_ROUTE_AGENT = "lgx-route-agent"` 后运行 `npm start`。如果程序不在 PATH，用 `LGX_ROUTE_AGENT` 和 `LGX_ROUTE_MCP` 分别指定可执行文件的绝对路径。服务只监听回环地址。收藏只保存路线参数，最多保留 20 条。

## 代码入口

| 位置 | 内容 |
| --- | --- |
| [地图绘制](src/map/City.tsx) 和 [交互](src/map/WalkingMap.tsx) | 自绘街区、地标、桥梁与路段坐标，支持点选和触控缩放 |
| [标注布局](src/map/labels.ts) 和 [点选测试](e2e/map-labels.spec.ts) | [点的是公园，为什么关了桥？](docs/map-labels.md) 看同一条路线在手机上的修复前后对比 |
| [数据校验](src/domain.ts) | 用 Zod 检查类型、路段连接关系与调用顺序 |
| [生成索引](scripts/precompute.mjs) 和 [查询索引](src/route-index.ts) | 复用 Go 的实际路径，保留不可达、零距离和途经点的区别 |
| [Web Worker](src/worker.ts) | 按需加载 Go 模块，优先使用压缩版本 |
| [Hono API](server/app.ts) 和 [SQLite 存储](server/store.ts) | 路线查询、请求大小限制、并发管理与本地收藏 |
| [浏览器测试](e2e/routes.spec.ts) | 桌面与手机交互、分享恢复、导入导出、无障碍检查 |

## 验证

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run measure
npm run capture
```

可选的 `npm run e2e:cross` 会增测 Firefox 和 WebKit，先执行 `npx playwright install firefox webkit`。详见[小屏地图点选示例](docs/map-labels.md)。

构建后，`npm run capture` 会临时启动预览服务，更新桌面、平板和手机三种尺寸的中英文截图。本机已装 Chrome 时可将 `PLAYWRIGHT_CHANNEL` 设为 `chrome`。配置 `LGX_ROUTE_AGENT` 后，`npm test` 会额外运行从 Node 到 Go 的跨进程测试。

`npm run e2e` 默认启动独立的静态预览。将 `STUDIO_TEST_MODE` 设为 `local` 可测试 Hono 服务，设为 `agent` 可测试完整链路（需同时配置 `LGX_ROUTE_AGENT`）。这两种方式使用临时内存数据库，运行结束后自动关闭服务。也可只设置 `STUDIO_TEST_URL` 复核已部署的测试实例。测试会增删示例收藏，请勿指向存有个人收藏的服务。

## 来源与许可

原创界面、地图插画与应用代码使用 [Apache-2.0](LICENSE)。路网和示例记录分别来自 [lgx-route-mcp](https://github.com/GitHub-qixi/lgx-route-mcp) 和 [lgx-route-agent](https://github.com/GitHub-qixi/lgx-route-agent)。第三方授权说明见 [NOTICE](NOTICE) 以及构建产物中的 `third-party.md` 和 `engine/`。
