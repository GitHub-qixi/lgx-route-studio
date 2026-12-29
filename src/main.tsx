import { createRoot } from "react-dom/client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  ListTree,
  LoaderCircle,
  X,
} from "lucide-react";
import {
  fromHash,
  toHash,
  selected,
  sample,
  parkSample,
  requestSchema,
  type Trace,
  type Request,
} from "./domain";
import { favorites, importTrace, plan, mode } from "./client";
import { WalkingMap } from "./map/WalkingMap";
import { RouteForm, Itinerary } from "./Itinerary";
import { Calls, Dialog, Saved } from "./Panels";
import { Ask } from "./Ask";
import type { Resolved } from "./question";
import { Chinese, English, Locale, importError, type Phrase } from "./locale";
import "./style.css";

function App() {
  const [en, setEnglish] = useState(
    () => new URLSearchParams(location.search).get("lang") === "en",
  );
  const locale = en ? English : Chinese;
  const { t } = locale;
  function switchLanguage() {
    const url = new URL(location.href);
    if (en) url.searchParams.delete("lang");
    else url.searchParams.set("lang", "en");
    history.replaceState(null, "", url);
    setEnglish(!en);
    say("");
  }
  useLayoutEffect(() => {
    document.documentElement.lang = en ? "en" : "zh-CN";
    document.title = t("栖川步行地图") + " · qixi";
  }, [en, t]);
  const [trace, setTrace] = useState(sample);
  const [draft, setDraft] = useState(sample.request);
  const [free, setFree] = useState(sample.request.stepFree);
  const [imported, setImported] = useState(false);
  const [panel, setPanel] = useState<
    "saved" | "calls" | "replay" | "link" | "ask" | "parks"
  >();
  const retry = useRef<Resolved | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [message, say] = useState<Phrase | "">("");
  const [problem, fail] = useState<"" | "agent" | "map">("");
  const [items, setItems] = useState<Request[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const generation = useRef(0);
  const file = useRef<HTMLInputElement>(null);
  const sidebar = useRef<HTMLDivElement>(null);
  const choice = { ...trace.request, stepFree: free };
  const saved = items.some((q) => toHash(q) === toHash(choice));
  const count = selected(trace, free).segments.length;

  function highlight(i: number | null) {
    setPlaying(false);
    setFocus(i);
  }
  function finish(result: Trace, origin: "example" | "imported" | "computed") {
    retry.current = undefined;
    setTrace(result);
    setDraft(result.request);
    setFree(result.request.stepFree);
    setImported(origin === "imported");
    highlight(null);
    fail("");
    setBusy(false);
    if (origin === "imported") say("已核对并导入路线");
  }
  function address(q?: Request) {
    const dest = q ? toHash(q) : location.pathname + location.search;
    history.replaceState(null, "", dest);
  }
  function reset(keepAddress = false) {
    generation.current++;
    finish(sample, "example");
    if (!keepAddress) address();
    setPanel(undefined);
    sidebar.current?.scrollTo({ top: 0 });
  }
  function openReplay() {
    generation.current++;
    finish(parkSample, "example");
    history.replaceState(null, "", "#trace");
    say("");
    setPanel("replay");
    sidebar.current?.scrollTo({ top: 0 });
  }
  function closePanel() {
    if (panel === "parks") address();
    if (panel === "replay") address(parkSample.request);
    setPanel(undefined);
  }
  async function calculate(
    raw: Request,
    useBrowser = false,
    resolved?: Resolved,
  ) {
    const token = ++generation.current;
    const q = requestSchema.parse({ ...raw, closed: [...raw.closed].sort() });
    setPanel(undefined);
    setDraft(q);
    retry.current = resolved;
    setBusy(true);
    fail("");
    highlight(null);
    try {
      const result = await plan(q, useBrowser, resolved);
      if (token !== generation.current) return;
      finish(result, "computed");
      address(q);
    } catch {
      if (token !== generation.current) return;
      setBusy(false);
      fail(mode === "agent" && !useBrowser ? "agent" : "map");
    }
  }
  function choose(pref: boolean) {
    if (busy) return;
    setFree(pref);
    highlight(null);
    fail("");
    const changed = { ...trace.request, stepFree: pref };
    setDraft(changed);
    address(changed);
  }
  async function save(q: Request, value: boolean) {
    try {
      setItems(await favorites({ query: q, saved: value }));
      say(value ? "已收藏路线" : "已取消收藏");
    } catch {
      say("无法保存，请检查本机存储权限。");
    }
  }
  const link =
    location.origin +
    location.pathname +
    (en ? "?lang=en" : "") +
    toHash(choice);
  async function share() {
    try {
      await navigator.clipboard.writeText(link);
      say("已复制路线链接");
    } catch {
      setPanel("link");
    }
  }
  async function readFile(f: File) {
    closePanel();
    const token = ++generation.current;
    setBusy(true);
    try {
      const checked = await importTrace(f);
      if (token === generation.current) {
        finish(checked, "imported");
        address(checked.request);
      }
    } catch (e) {
      if (token === generation.current) {
        setBusy(false);
        say(importError(e));
      }
    }
  }

  useEffect(() => {
    void favorites()
      .then(setItems)
      .catch(() => say("收藏暂时不可用。"));
    function readURL() {
      if (location.hash === "#trace") {
        openReplay();
        return;
      }
      if (location.hash === "#ask") {
        reset(true);
        setPanel("parks");
        return;
      }
      const requested = fromHash(location.hash);
      if (requested) void calculate(requested);
      else if (location.hash) {
        reset();
        say("链接里的地点或路段无效，已打开示例。");
      } else reset();
    }
    readURL();
    window.addEventListener("hashchange", readURL);
    return () => window.removeEventListener("hashchange", readURL);
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => say(""), 3800);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      const next = (focus ?? -1) + 1;
      if (next >= count) highlight(null);
      else setFocus(next);
    }, 1500);
    return () => clearTimeout(timer);
  }, [playing, focus, count]);

  return (
    <Locale.Provider value={locale}>
      <header className="bar">
        <div className="wordmark">
          <img src="./icon.svg" width="36" height="36" alt="" />
          <span>{t("栖川步行地图")}</span>
          <span>{en ? "Qichuan" : "栖川地图"}</span>
        </div>
        <nav aria-label={t("路线工具")}>
          <button onClick={() => setPanel("saved")}>
            <Bookmark />
            {t("收藏")}
            {items.length > 0 ? " (" + items.length + ")" : ""}
          </button>
          <button onClick={() => setPanel("calls")}>
            <ListTree />
            {t("调用记录")}
          </button>
          <button
            className="language"
            lang={en ? "zh-CN" : "en"}
            aria-label={en ? "中文 · 切换到中文" : "EN · Switch to English"}
            title={en ? "切换到中文" : "Switch to English"}
            onClick={switchLanguage}
          >
            {en ? "中文" : "EN"}
          </button>
          <a
            href="https://github.com/GitHub-qixi/lgx-route-studio"
            rel="noopener noreferrer"
            target="_blank"
            aria-label={t("查看 GitHub 源码")}
          >
            <span>GitHub</span>
            <span>{t("源码")}</span>
            <ArrowUpRight />
          </a>
        </nav>
      </header>
      <main>
        <div className="sidebar" ref={sidebar}>
          <RouteForm
            query={draft}
            change={(q) => void calculate(q)}
            reset={reset}
            ask={() => setPanel("ask")}
          />
          <div className="output" aria-busy={busy}>
            {problem ? (
              <div className="error" role="alert">
                <p>
                  {problem === "agent"
                    ? t("本机 Agent 未响应，可用浏览器计算。")
                    : t("地图引擎暂时不可用，请检查网络后重试。")}
                </p>
                <button
                  onClick={() => void calculate(draft, false, retry.current)}
                >
                  {t("重试")}
                </button>
                {mode === "agent" && (
                  <button
                    onClick={() => void calculate(draft, true, retry.current)}
                  >
                    {t("浏览器计算")}
                  </button>
                )}
                <button
                  onClick={() => {
                    fail("");
                    setDraft(choice);
                  }}
                >
                  {t("还原设置")}
                </button>
              </div>
            ) : (
              <Itinerary
                trace={trace}
                free={free}
                choose={choose}
                saved={saved}
                save={() => void save(choice, !saved)}
                share={share}
                focus={focus}
                highlight={highlight}
                playing={playing}
                play={() => {
                  if (playing) {
                    setPlaying(false);
                    return;
                  }
                  setFocus(focus === null || focus >= count - 1 ? 0 : focus);
                  setPlaying(true);
                }}
              />
            )}
          </div>
        </div>
        <section className="canvas" aria-label={t("路线图")}>
          <WalkingMap
            trace={trace}
            free={free}
            focus={focus}
            change={(q) => void calculate(q)}
          />
          {busy && (
            <div role="status" className="loading">
              <LoaderCircle size={18} />
              {t("正在计算路线…")}
            </div>
          )}
        </section>
      </main>
      <input
        type="file"
        ref={file}
        accept=".json,application/json"
        hidden
        aria-label={t("导入栖川记录")}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void readFile(f);
          e.target.value = "";
        }}
      />
      {panel && (
        <Dialog
          key={panel}
          title={
            panel === "ask" || panel === "parks"
              ? t("问路")
              : panel === "saved"
                ? t("收藏的路线")
                : panel === "calls" || panel === "replay"
                  ? t("调用记录")
                  : t("分享路线")
          }
          close={closePanel}
        >
          {panel === "ask" || panel === "parks" ? (
            <Ask
              closed={draft.closed}
              example={panel === "parks"}
              open={(answer) => void calculate(answer.request, false, answer)}
            />
          ) : panel === "calls" || panel === "replay" ? (
            <Calls
              trace={{ ...trace, request: choice }}
              imported={imported}
              recorded={trace === sample || trace === parkSample}
              replay={panel === "replay"}
              openReplay={openReplay}
              viewMap={closePanel}
              tryAgain={() => {
                reset(true);
                history.replaceState(null, "", "#ask");
                setPanel("parks");
              }}
              pickFile={() => file.current?.click()}
              example={() => {
                reset();
                say("已打开 MCP 示例路线");
              }}
            />
          ) : panel === "saved" ? (
            <Saved
              items={items}
              open={(q) => void calculate(q)}
              remove={(q) => void save(q, false)}
            />
          ) : (
            <label className="share-link">
              {t("复制下方链接")}
              <input readOnly onFocus={(e) => e.target.select()} value={link} />
            </label>
          )}
        </Dialog>
      )}
      {message && (
        <div className="toast" role="status">
          {t(message)}
          <button aria-label={t("关闭提示")} onClick={() => say("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </Locale.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
