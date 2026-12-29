import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  Download,
  Upload,
  X,
  Trash2,
  Bookmark,
  CircleCheck,
} from "lucide-react";
import { toHash, type Trace, type Request } from "./domain";
import { useLocale } from "./locale";
import { mode, exportTrace, checkTrace } from "./client";

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const { t } = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dialog-content">
        <div className="panel-header">
          <h2>{title}</h2>
          <button aria-label={t("关闭")} onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

type TraceProps = {
  trace: Trace;
  pickFile: () => void;
  example: () => void;
  imported: boolean;
  recorded: boolean;
  replay: boolean;
  openReplay: () => void;
  viewMap: () => void;
  tryAgain: () => void;
};

export function Calls({
  trace,
  pickFile,
  example,
  imported,
  recorded,
  replay,
  openReplay,
  viewMap,
  tryAgain,
}: TraceProps) {
  const route = trace.request.stepFree
    ? trace.routes.stepFree
    : trace.routes.shortest;
  const { en, t, routeTitle, placeName, distance, steps, join } = useLocale();
  const [shown, setShown] = useState(-1);
  const [check, setCheck] = useState<"ready" | "busy" | "done" | "error">(
    "ready",
  );
  const source = {
    mcp: "Python / MCP",
    wasm: "Go / WebAssembly",
    index: t("Go / 本地索引"),
  }[trace.source];
  async function verify() {
    setCheck("busy");
    try {
      await checkTrace(trace, true);
      setCheck("done");
    } catch {
      setCheck("error");
    }
  }
  return (
    <>
      <div className="trace-overview">
        <div className="trace-origin">
          {recorded
            ? en
              ? "Recorded example · "
              : "示例回放 · "
            : imported
              ? t("已导入 · ")
              : ""}
          {source} · {trace.events.length}{" "}
          {trace.source === "index" ? t("步查询") : t("次调用")}
        </div>
        <h3>{routeTitle(trace.request)}</h3>
        <p>
          {route.found
            ? `${distance(route.meters)} · ${steps(route.stairs)}`
            : t("无可用路线")}
        </p>
        {replay && (
          <div className="trace-intro">
            <p>
              {en
                ? "Two parks matched. The agent checked the selected ID before routing."
                : "搜到两座公园。选定柳堤公园后，先核对 ID，再算路。"}
            </p>
            <div>
              <button onClick={viewMap}>
                {en ? "View walk" : "在地图上看"}
              </button>
              <button onClick={tryAgain}>
                {en ? "Pick a park" : "自己选公园"}
              </button>
            </div>
          </div>
        )}
      </div>
      <ol className="trace" aria-label={en ? "Steps in order" : "规划步骤"}>
        {trace.events.map((event, i) => {
          const search = event.name === "search_places";
          const prior = trace.events[i - 1];
          const confirmed =
            search &&
            prior?.name === "search_places" &&
            prior.result.places.length > 1 &&
            event.result.places.length === 1 &&
            prior.result.places.some(
              (p) =>
                p.id === event.arguments.query &&
                p.id === event.result.places[0].id,
            );
          const label = confirmed
            ? (en ? "Verify ID" : "核对 ID") + " · " + event.arguments.query
            : search
              ? en
                ? "Find “" +
                  (event.arguments.query === "公园"
                    ? "park"
                    : event.arguments.query === "美术馆"
                      ? "museum"
                      : event.arguments.query) +
                  "”"
                : "查找「" + event.arguments.query + "」"
              : event.arguments.stepFree
                ? t("避开台阶")
                : t("最短路线");
          const outcome = search
            ? join(event.result.places.map((p) => placeName(p.id))) ||
              t("未匹配")
            : event.result.found
              ? distance(event.result.meters) +
                (en ? ", " : "，") +
                steps(event.result.stairs)
              : t("无可用路线");
          return (
            <li key={i}>
              <button
                onClick={() => setShown(shown === i ? -1 : i)}
                aria-expanded={shown === i}
              >
                <span className="trace-count" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="trace-step">
                  <strong>{label}</strong>
                  <span className="trace-outcome">{outcome}</span>
                  <code>{event.name}</code>
                </span>
                <ChevronDown aria-hidden="true" size={17} />
              </button>
              {shown === i && (
                <pre
                  tabIndex={0}
                  aria-label={en ? "Tool input and result" : "工具输入与结果"}
                >
                  {JSON.stringify(event, null, 2)}
                </pre>
              )}
            </li>
          );
        })}
      </ol>
      <div className="recalculate">
        <span role="status">
          {check === "done"
            ? t("Go 复算一致")
            : check === "busy"
              ? t("正在用 Go 复算…")
              : check === "error"
                ? t("复算未完成，请检查网络或记录。")
                : t("用 WebAssembly 核对地名和路线")}
        </span>
        {(check === "ready" || check === "error") && (
          <button className="text-button" onClick={() => void verify()}>
            {check === "error" ? t("重试") : t("复算")}
          </button>
        )}
        {check === "done" && <CircleCheck size={17} />}
      </div>
      <div className="file-actions">
        <button onClick={() => exportTrace(trace)}>
          <Download size={16} />
          {t("导出 JSON")}
        </button>
        <button onClick={pickFile}>
          <Upload size={16} />
          {t("导入记录")}
        </button>
      </div>
      <p className="subtle">
        {imported
          ? t("已按本地路网复核地名和路线，来源由文件声明。")
          : trace.source === "mcp"
            ? t("记录来自 Python Agent 对 Go 服务的实际调用。")
            : trace.source === "index"
              ? t("本次从 Go 预先计算的路网中查找，复算时才加载完整引擎。")
              : t("当前路线在浏览器本地计算。")}
        {en && " "}
        {t("导出的文件含查询地名，分享前请检查。")}
      </p>
      {replay ? (
        <button className="text-button" onClick={example}>
          {t("查看南站到美术馆的 MCP 示例")}
        </button>
      ) : (
        <button className="text-button" onClick={openReplay}>
          {en ? "Replay the two parks example" : "回放「两座公园」的 MCP 记录"}
        </button>
      )}
    </>
  );
}

type FavoritesProps = {
  items: Request[];
  open: (q: Request) => void;
  remove: (q: Request) => void;
};
export function Saved({ items, open, remove }: FavoritesProps) {
  const { en, t, routeTitle, roadName, join } = useLocale();
  return (
    <>
      {items.length ? (
        <ul className="saved-list">
          {items.map((q) => (
            <li key={toHash(q)}>
              <button onClick={() => open(q)}>
                <strong>{routeTitle(q)}</strong>
                <span>
                  {q.stepFree ? t("避开台阶") : t("最短路线")}{" "}
                  {q.closed.length
                    ? (en ? " · Closed " : " · 封闭 ") +
                      join(q.closed.map(roadName))
                    : ""}
                </span>
              </button>
              <button
                aria-label={(en ? "Remove " : "移除 ") + routeTitle(q)}
                onClick={() => remove(q)}
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <Bookmark size={30} />
          <strong>{t("还没有收藏的路线")}</strong>
          <p>{t("点击「路线详情」旁的书签即可收藏。")}</p>
        </div>
      )}
      <p className="subtle">
        {en ? (
          <>
            Up to 20 routes are saved in{" "}
            {mode === "browser" ? "this browser" : "a local SQLite database"}{" "}
            and recalculated when opened.
          </>
        ) : (
          <>
            最多保留 20 条，存储在
            {mode === "browser" ? "此浏览器" : "本机 SQLite 数据库"}
            中，打开时重新规划。
          </>
        )}
      </p>
    </>
  );
}
