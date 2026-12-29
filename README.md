# 栖川步行地图

**[回放 5 次 MCP 调用](https://github-qixi.github.io/lgx-route-studio/#trace)** · [自己选公园](https://github-qixi.github.io/lgx-route-studio/#ask) · [打开地图](https://github-qixi.github.io/lgx-route-studio/) · [English](README.en.md)

“从公园到美术馆，避开台阶。” 是哪座公园？从[柳堤公园](https://github-qixi.github.io/lgx-route-studio/#from=willow&to=museum&mode=free)出发要走 755 米，从[滨江公园](https://github-qixi.github.io/lgx-route-studio/#from=park&to=museum&mode=free)出发只要 680 米。展开每一步能看到工具参数，点「复算」可用 Go 在浏览器里核对路线。

<p><a href="https://github-qixi.github.io/lgx-route-studio/">
  <picture>
    <source media="(max-width: 479px)" srcset="./docs/qichuan-phone.png">
    <source media="(max-width: 1119px)" srcset="./docs/qichuan-tablet.png">
    <img src="./docs/qichuan.png" width="100%" alt="栖川步行地图。南站到美术馆，虚线经过 36 级台阶，全程 1,140 米。蓝色实线避开台阶，全程 1,440 米。">
  </picture>
</a></p>

从**南站**出发，避开 36 级台阶要多走 300 米。[封闭晴川桥](https://github-qixi.github.io/lgx-route-studio/#from=station&to=museum&mode=free&closed=sun-bridge)，看看路线如何变化。

在线版使用虚构路网、[Python 调用实录](src/data/parks.json)和[本地问路规则](src/question.ts)，无需模型或密钥。

## 本地运行

需要 Node.js 24.14+ 和 Go 1.26+。

```sh
npm ci
npm run dev
```

[React 地图](src/map/WalkingMap.tsx) · [调用校验](src/domain.ts) · [Hono 接口](server/app.ts) · [SQLite 收藏](server/store.ts)

接入 Python 和 Go、保存本地收藏或跑浏览器测试，见[开发指南](docs/guide.md)。另有[手机点选修复](docs/map-labels.md)和[首个查询的性能对照](docs/first-query.md)。

[Apache-2.0](LICENSE) · [来源与署名](NOTICE)
