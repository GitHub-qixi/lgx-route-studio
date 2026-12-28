# 点的是公园，为什么关了桥？

[打开这条路线](https://github-qixi.github.io/lgx-route-studio/?lang=en#from=willow&to=museum&mode=free) · [English](#why-did-tapping-a-park-close-a-bridge) · [回到地图项目](../README.md)

在宽 320 像素的英文地图上，从柳堤公园到美术馆，要走 755 米。点绿色的 A，本来应该弹出地点菜单，旧版却封闭了柳堤桥。

| v0.4.0 · 按钮挡住起点 | v0.4.1 · 两处可以分别点选 |
| --- | --- |
| ![柳堤桥的白色按钮压住绿色起点的中心。](willow-before.png) | ![起点 A 完整可见，柳堤桥按钮上移，细线指向桥面。](willow-after.png) |

两张截图都来自 Chrome，视口为 320 × 620 CSS 像素，设备像素比为 2。

## 点击落到了哪儿

地标和桥都是 HTML 按钮，底图则是 SVG。缩放后两者的中心距离会变，按钮文字仍然需要足够的字号。旧版把桥名放在预先选好的坐标上。换成较长的英文名，按钮边缘就会盖到旁边的地标。

在起点的圆点上读取 `getBoundingClientRect()`，再用 `document.elementFromPoint(x, y)` 查询中心像素上的元素。沿着它向上找最近的按钮，旧版得到 `Close Willow Bridge`，新版得到 `Willow Park`。最后用触控模拟再点一次，确认打开了地点菜单，地址里没有新增封桥条件。

## 给桥名留出空间

1. [地图组件](../src/map/WalkingMap.tsx)用桥两岸的坐标求出中点。地标、桥面和路线都留在原处。
2. [标注布局](../src/map/labels.ts)先读取当前字体下的实际尺寸，把圆点、图例和工具栏占用的区域留空。先放桥名，再放起终点和途经点、沿途站点及其他地名。
3. 从离原位置最近的候选位置开始试。桥名抬高时加一根指向桥面的细线。切换语言或调整窗口时扣除上一次偏移量，再重新排版。

窗口很窄时，所有文字未必都能留出理想的间距。算法会在有限范围内选遮挡最少的位置。地名框相交和按钮被挡是两个不同的检查项。

## 看得清，为什么还是点不中？

在[另一个例子](https://github-qixi.github.io/lgx-route-studio/?lang=en#from=theatre&to=garden&mode=free&via=park&closed=sun-bridge)里，东岸广场和书店的字没有碰到一起。但在 375 像素宽的视口里，书店按钮的透明边缘曾经盖在 `East Square` 上面。按钮用 `transform` 居中时会各自创建层叠上下文，子元素的 `z-index` 只能在本按钮内部比较。[现在的样式](../src/style.css)用负外边距居中，让各个按钮的地名和圆点一起排在透明点击区域上方。

## Why did tapping a park close a bridge?

[Open the trip](https://github-qixi.github.io/lgx-route-studio/?lang=en#from=willow&to=museum&mode=free) at 320 × 620 CSS pixels. Tap the green A. On v0.4.0 the button at the center of the marker was **Close Willow Bridge**. On v0.4.1 the same test opens **Willow Park**. The screenshots above use the same viewport and a device pixel ratio of 2.

The map scales with the viewport. The HTML buttons need to stay legible, so their widths depend on the language and font. [WalkingMap](../src/map/WalkingMap.tsx) anchors each crossing to its riverbank coordinates. The [layout function](../src/map/labels.ts) measures the actual boxes, reserves room for dots and controls, then places bridge buttons and landmark labels near their anchors. It subtracts earlier offsets before measuring again. In a crowded view it chooses the smallest remaining overlap among nearby candidates.

The [browser test](../e2e/map-labels.spec.ts) checks both rectangle overlap and the button returned by `document.elementFromPoint`. It opens the park menu and toggles the bridge separately. It also covers a [second trip](https://github-qixi.github.io/lgx-route-studio/?lang=en#from=theatre&to=garden&mode=free&via=park&closed=sun-bridge) where the Bookshop button's transparent padding used to intercept taps on `East Square`. The [CSS](../src/style.css) now centers buttons with negative margins, so the labels can share a stacking context above all the buttons' transparent hit areas.

## 复现检查 · Run the checks

```sh
npm ci
npm run build
npx playwright install chromium
npm run e2e -- e2e/map-labels.spec.ts
```

跨浏览器检查会运行 Chromium 桌面与触屏、Firefox 桌面、WebKit 桌面与触屏五种配置。触屏配置使用浏览器模拟。

For the same checks on five profiles across Chromium, Firefox and WebKit, run the following commands. The phone profiles use emulation.

```sh
npx playwright install firefox webkit
npm run e2e:cross -- e2e/map-labels.spec.ts
```

[环境要求](../README.md#本地运行) · [Prerequisites](../README.en.md#development) · [布局单元测试 / Unit tests](../tests/map-labels.test.ts)
