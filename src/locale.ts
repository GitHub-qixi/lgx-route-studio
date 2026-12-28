import { createContext, useContext } from "react";
import { city, edges, places, type Request } from "./domain.ts";

// Chinese is the default. Only the view uses translations. MCP traces, saved
// routes and links always keep the original network names and IDs.
const english = {
  栖川步行地图: "Qichuan Walks",
  路线工具: "Route tools",
  收藏: "Saved",
  调用记录: "Trace",
  "查看 GitHub 源码": "GitHub source code",
  源码: "Code",
  已核对并导入路线: "Route verified and imported",
  "本机 Agent 未响应，可用浏览器计算。":
    "The local agent did not respond. Try the browser planner.",
  "地图引擎暂时不可用，请检查网络后重试。":
    "Planner unavailable. Check your connection and try again.",
  已收藏路线: "Route saved",
  已取消收藏: "Route removed",
  "无法保存，请检查本机存储权限。":
    "Unable to save. Check your storage permissions.",
  已复制路线链接: "Route link copied",
  "无法导入该记录。": "Unable to import this trace.",
  "收藏暂时不可用。": "Saved routes are unavailable.",
  "链接里的地点或路段无效，已打开示例。":
    "Invalid route link. Showing the example instead.",
  重试: "Retry",
  浏览器计算: "Plan in browser",
  还原设置: "Undo changes",
  路线图: "Route map",
  "正在计算路线…": "Planning…",
  导入栖川记录: "Import a Qichuan trace",
  问路: "Ask",
  收藏的路线: "Saved routes",
  分享路线: "Share route",
  "已打开 MCP 示例路线": "Showing the MCP example",
  复制下方链接: "Copy this link",
  关闭提示: "Dismiss",
  步行路线: "Walking route",
  重置: "Reset",
  起点: "From",
  途经: "Via",
  终点: "To",
  移除途经点: "Remove stop",
  交换起点与终点: "Swap start and end",
  添加途经点: "Add stop",
  选择地点: "Choose a stop",
  模拟封路: "Closures",
  选择暂时封闭的桥: "Select bridges to close",
  恢复全部通行: "Reopen all roads",
  "起终点之间没有通路，请检查封路和途经设置。":
    "No route. Check your stop and any road closures.",
  "到达目的地必须经过台阶，没有无台阶路线。":
    "Every route to this destination has stairs.",
  "起点与终点相同，无需步行。": "You’re already there. No walking needed.",
  "最短路线已经避开所有台阶。": "The shortest route is already step-free.",
  路线偏好: "Route preference",
  避开台阶: "Step-free",
  最短路线: "Shortest",
  分钟: "min",
  无可用路线: "No route",
  路线详情: "Directions",
  暂停: "Pause",
  回放: "Replay",
  取消收藏: "Unsave route",
  收藏当前路线: "Save route",
  复制路线链接: "Copy route link",
  "可选择「最短路线」查看含台阶的走法。":
    "Select Shortest to see the route with stairs.",
  "换个地点或恢复通行后再试。": "Change a stop or reopen a road and try again.",
  "按每分钟 80 米估算，仅用于演示。":
    "Times assume 80 meters per minute. Demo only.",
  "查找失败，请重试。": "Search failed. Please try again.",
  "可加一个途经点，或注明「避开台阶」。":
    "Try “Station to Museum”. Add a stop with “via Library” or choose “step-free”. Use commas between parts.",
  问路内容: "Walking question",
  从南站到美术馆: "South Station to Art Museum",
  查找路线: "Find a route",
  沿用封路设置: "Closures kept",
  "正在查找地点…": "Finding places…",
  试试这些路线: "Try a walk",
  "只查栖川地名，在本机按固定句式识别。":
    "Uses local rules and fictional Qichuan places only.",
  关闭: "Close",
  "Go / 本地索引": "Go / local index",
  "已导入 · ": "Imported · ",
  步查询: "queries",
  次调用: "calls",
  未匹配: "No match",
  "Go 复算一致": "Verified with Go",
  "正在用 Go 复算…": "Running Go…",
  "复算未完成，请检查网络或记录。":
    "Could not verify. Check your connection or trace.",
  "用 WebAssembly 核对地名和路线":
    "Check places and routes with Go WebAssembly",
  复算: "Verify",
  "导出 JSON": "Export JSON",
  导入记录: "Import trace",
  "已按本地路网复核地名和路线，来源由文件声明。":
    "Places and routes were verified locally. The file supplies its own source label.",
  "记录来自 Python Agent 对 Go 服务的实际调用。":
    "This trace records calls from the Python agent to the Go service.",
  "本次从 Go 预先计算的路网中查找，复算时才加载完整引擎。":
    "These results use a precomputed index. Choose Verify to run the Go engine.",
  "当前路线在浏览器本地计算。": "The browser planned this walk locally.",
  "导出的文件含查询地名，分享前请检查。":
    "Check exported place queries before sharing.",
  "查看南站到美术馆的 MCP 示例":
    "Open the South Station to Art Museum MCP example",
  还没有收藏的路线: "No saved routes",
  "点击「路线详情」旁的书签即可收藏。":
    "Use the bookmark next to Directions to save a route.",
  "栖川示意地图，按加减键缩放，方向键平移，选择地标可修改路线":
    "Qichuan map. Use plus and minus to zoom, arrow keys to pan, or select a landmark to edit the trip.",
  往返起点: "Round trip",
  途经点: "Stop",
  "地点 ": "Place ",
  已封闭: "Closed",
  设置地点: "Set place",
  关闭地点: "Close place",
  设为起点: "Start",
  途经这里: "Via",
  设为终点: "End",
  虚构路网: "Fictional map",
  "栖川 · 虚构路网": "Qichuan · Fictional map",
  隐藏对照: "Hide alternative",
  显示对照: "Compare",
  放大: "Zoom in",
  缩小: "Zoom out",
  全图: "Fit map",
  "请选择不超过 128 KB 的 JSON 记录。":
    "Choose a JSON file no larger than 128 KB.",
  "记录格式或路线有误，请选择栖川地图导出的 JSON。":
    "Invalid trace or route. Choose a JSON export from Qichuan.",
  "地名查找结果与记录不符，导入已取消。":
    "Import canceled. The place search does not match this trace.",
  "重新计算的路线与记录不符，导入已取消。":
    "Import canceled. The routes differ from this trace.",
  "地图引擎加载失败，请检查网络后重试。":
    "Unable to load the map engine. Check your connection and retry.",
  "无法启动浏览器算路引擎，请重新加载页面。":
    "Unable to start the planner. Reload this page.",
  "下载地图引擎超时，请检查网络后重试。":
    "Planner download timed out. Check your connection and retry.",
};
export type Phrase = keyof typeof english;

export function importError(e: unknown): Phrase {
  if (e instanceof Error && Object.hasOwn(english, e.message))
    return e.message as Phrase;
  return "无法导入该记录。";
}

const roads: Record<string, string> = {
  archive: "Academy Road",
  west: "West Market Road",
  college: "College Lane",
  grove: "Grove Road",
  bank: "West Bank Road",
  bazaar: "Market Street",
  alley: "South Street",
  clock: "Tower Road",
  pier: "Pier Street",
  orchard: "Blossom Lane",
  south: "Garden Road",
  stage: "Theater Street",
  play: "Osmanthus Lane",
  walk: "West Bank Walk",
  "willow-bridge": "Willow Bridge",
  "stone-bridge": "Stone Bridge",
  "sun-bridge": "Sun Bridge",
  school: "Campus Road",
  east: "East Bank Road",
  boulevard: "Ginkgo Avenue",
  pages: "Wenchang Street",
  embankment: "East Embankment",
  gallery: "Gallery Street",
  avenue: "Plane Tree Road",
  terrace: "Summit Lane",
  hills: "Hill Path",
  lane: "Tea Horse Lane",
  bay: "River Bend Road",
  beacon: "Lighthouse Road",
  bamboo: "Bamboo Road",
};

// Every English place label is itself a searchable alias in the Go network.
const names = new Map(
  city.places.map((p) => [
    p.id,
    p.aliases
      .find((a) => /^[a-z ]+$/i.test(a))
      ?.replace(/\b[a-z]/g, (c) => c.toUpperCase()),
  ]),
);

export function labels(en: boolean) {
  function t(zh: Phrase): string {
    return en ? english[zh] : zh;
  }
  function placeName(id: string) {
    return (en ? names.get(id) : places.get(id)?.name) ?? id;
  }
  function roadName(id: string) {
    return (en ? roads[id] : edges.get(id)?.name) ?? id;
  }
  function routeTitle(q: Request) {
    return [q.from, ...(q.via ? [q.via] : []), q.to].map(placeName).join(" → ");
  }
  function distance(meters: number) {
    return meters.toLocaleString(en ? "en-US" : "zh-CN") + (en ? " m" : " 米");
  }
  function steps(n: number) {
    return n + (en ? (n === 1 ? " step" : " steps") : " 级台阶");
  }
  const join = (names: string[]) => names.join(en ? ", " : "、");
  return {
    en,
    t,
    placeName,
    roadName,
    routeTitle,
    distance,
    steps,
    join,
  };
}

export const Chinese = labels(false);
export const English = labels(true);
export const Locale = createContext(Chinese);
export const useLocale = () => useContext(Locale);
