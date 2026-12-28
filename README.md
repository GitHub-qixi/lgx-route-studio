# 栖川步行地图

从南站到美术馆，避开 36 级台阶要多走 300 米。试着封闭晴川桥，看看下一个可行的方案。

**[打开地图](https://github-qixi.github.io/lgx-route-studio/)** · [试试问路](https://github-qixi.github.io/lgx-route-studio/#ask) · [封桥绕行](https://github-qixi.github.io/lgx-route-studio/#from=station&to=museum&mode=free&closed=sun-bridge) · [English](README.en.md)

[![栖川步行地图。实线沿晴川桥避开台阶，虚线经石阶桥，左侧列出距离、时间和步行路段。](docs/qichuan.png)](https://github-qixi.github.io/lgx-route-studio/)

`lgx-route-studio` 是一套 TypeScript 全栈应用，前端用 React 和 SVG 绘图，本地服务用 Hono 和 SQLite 管理收藏。示例城市采用虚构数据，距离来自路段权重，时间按每分钟 80 米估算。地图只用于演示。

## 可以试什么

- 点击「问路」，输入“公园到美术馆，避开台阶”。两个公园分居河两岸，程序会先问你从哪一处出发。选柳堤公园是 755 米，选滨江公园是 680 米。
- 点地图上的地点设置起终点或途经点。点击桥名模拟封闭，再点一次恢复通行。
- 在「最短路线」与「避开台阶」之间切换。实线代表当前选择，虚线代表对照路线。点击路线详情里的路段，地图会高亮对应位置。
- 将终点换成观景台，观察无台阶路线不可达时的处理。可以[直接打开这个案例](https://github-qixi.github.io/lgx-route-studio/#from=station&to=deck&mode=free)。
- 在「调用记录」中检查输入与返回值，导出 JSON 或导入 [Python Agent 的实际记录](https://github.com/GitHub-qixi/lgx-route-agent/blob/main/examples/station.json)。应用会核对路段、距离、台阶、封路情况，再用 Go 引擎重算。
- 聚焦地图后用 `+`、`-` 和方向键缩放平移。地点和封路也能通过表单操作。分享链接只包含路线参数。

## 三种运行方式

| 环境 | 如何算路 | 收藏位置 |
| --- | --- | --- |
| GitHub Pages、开发服务器、静态预览 | Web Worker 中的 Go WebAssembly | 当前浏览器 |
| 本机 Node 服务 | 同一份 WebAssembly | 本地 SQLite |
| 本机 Node 服务配置 `LGX_ROUTE_AGENT` | Node 调用 Python，Python 通过 MCP 连接 Go | 本地 SQLite |

首屏展示[实测 MCP 示例](src/data/example.json)。修改路线后，调用记录会注明实际使用的引擎。在线版不连接模型，不需要密钥。

「问路」用[有限的中英文句式](src/question.ts)识别起终点、一个途经点和台阶偏好。已有封路条件会保留。浏览器先在本机查找地名，有多个候选时暂停，确认后再继续。在 Agent 模式中，Node 把地名与选择送给本机 Python 进程，通过 MCP 再次核对并规划。导出的记录中有查询用的地名，分享链接和收藏只保留路线参数。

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

如需接入真实 MCP，先将 Go 程序放入 PATH，再安装 Python Agent。在 Bash 中可以这样启动。

```sh
go install github.com/GitHub-qixi/lgx-route-mcp@v0.2.0
uv tool install git+https://github.com/GitHub-qixi/lgx-route-agent@v0.2.0
LGX_ROUTE_AGENT=lgx-route-agent npm start
```

在 PowerShell 中使用 `$env:LGX_ROUTE_AGENT = "lgx-route-agent"` 后运行 `npm start`。如果程序不在 PATH，用 `LGX_ROUTE_AGENT` 和 `LGX_ROUTE_MCP` 分别指定可执行文件的绝对路径。服务只监听回环地址。收藏只保存路线参数，最多保留 20 条。

## 代码入口

| 位置 | 内容 |
| --- | --- |
| [地图绘制](src/map/City.tsx) 和 [交互](src/map/WalkingMap.tsx) | 自绘街区、地标、桥梁与路段坐标，支持点选和触控缩放 |
| [数据校验](src/domain.ts) | 用 Zod 检查类型、路段连接关系与调用顺序 |
| [Web Worker](src/worker.ts) | 按需加载 Go 模块，优先使用压缩版本 |
| [Hono API](server/app.ts) 和 [SQLite 存储](server/store.ts) | 路线查询、请求大小限制、并发管理与本地收藏 |
| [浏览器测试](e2e/routes.spec.ts) | 桌面与手机交互、分享恢复、导入导出、无障碍检查 |

## 验证

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

本机已装 Chrome 时可将 `PLAYWRIGHT_CHANNEL` 设为 `chrome`。配置 `LGX_ROUTE_AGENT` 后，`npm test` 会额外运行从 Node 到 Go 的跨进程测试。默认浏览器测试启动独立的静态预览，可通过 `STUDIO_TEST_URL` 指定单独的测试服务。测试会在该服务中写入和移除示例收藏。

## 来源与许可

原创界面、地图插画与应用代码使用 [Apache-2.0](LICENSE)。路网和示例记录分别来自 [lgx-route-mcp](https://github.com/GitHub-qixi/lgx-route-mcp) 和 [lgx-route-agent](https://github.com/GitHub-qixi/lgx-route-agent)。第三方授权说明见 [NOTICE](NOTICE) 以及构建产物中的 `third-party.md` 和 `engine/`。
