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
};

export function Calls({ trace, pickFile, example, imported }: TraceProps) {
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
      <p className="subtle">
        {routeTitle(trace.request)}
        <br />
        {imported ? t("已导入 · ") : ""}
        {source} · {trace.events.length}{" "}
        {trace.source === "index" ? t("步查询") : t("次调用")}
      </p>
      <ol className="trace">
        {trace.events.map((event, i) => {
          const search = event.name === "search_places";
          const label = search
            ? en
              ? "Find “" +
                (event.arguments.query === "公园"
                  ? "park"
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
                <CircleCheck size={19} />
                <span>
                  <strong>{label}</strong>
                  <span>{outcome}</span>
                  <code>{event.name}</code>
                </span>
                <ChevronDown size={17} />
              </button>
              {shown === i && <pre>{JSON.stringify(event, null, 2)}</pre>}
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
      <button className="text-button" onClick={example}>
        {t("查看南站到美术馆的 MCP 示例")}
      </button>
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
