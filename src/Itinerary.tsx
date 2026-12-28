import { useState } from "react";
import { useLocale } from "./locale";
import {
  ArrowUpDown,
  Bookmark,
  Check,
  ChevronDown,
  Plus,
  X,
  RotateCcw,
  SlidersHorizontal,
  Share2,
  Play,
  Pause,
  Footprints,
  TriangleAlert,
  MapPin,
  MessageCircle,
} from "lucide-react";
import {
  city,
  bridges,
  edges,
  selected,
  walkMinutes,
  type Request,
  type Trace,
} from "./domain";

type FormProps = {
  query: Request;
  change: (q: Request) => void;
  reset: () => void;
  ask: () => void;
};

export function RouteForm({ query: q, change, reset, ask }: FormProps) {
  const { t, placeName, roadName } = useLocale();
  const [settings, open] = useState(false);
  function select(key: "from" | "to" | "via", text: string) {
    return (
      <label className={"field " + key}>
        <span className="field-dot" />
        <span>{text}</span>
        <select
          aria-label={text}
          value={q[key] ?? ""}
          onChange={(e) => change({ ...q, [key]: e.target.value })}
        >
          {city.places.map((p) => (
            <option key={p.id} value={p.id}>
              {placeName(p.id)}
            </option>
          ))}
        </select>
        <ChevronDown size={16} />
      </label>
    );
  }
  return (
    <section className="trip">
      <div className="section-title">
        <h1>
          <Footprints size={22} />
          {t("步行路线")}
        </h1>
        <button
          className="text-button reset"
          onClick={() => {
            open(false);
            reset();
          }}
        >
          <RotateCcw size={14} />
          {t("重置")}
        </button>
      </div>
      <div className="fields">
        <div>
          {select("from", t("起点"))}
          {q.via && (
            <div className="via-field" data-label={t("途经")}>
              {select("via", t("途经"))}
              <button
                aria-label={t("移除途经点")}
                onClick={() => change({ ...q, via: undefined })}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {select("to", t("终点"))}
        </div>
        <button
          title={t("交换起点与终点")}
          className="swap"
          aria-label={t("交换起点与终点")}
          onClick={() => change({ ...q, from: q.to, to: q.from })}
        >
          <ArrowUpDown size={19} />
        </button>
      </div>
      <div className="options">
        <button className="ask-start" onClick={ask}>
          <MessageCircle />
          {t("问路")}
        </button>
        {q.via ? (
          <button onClick={() => change({ ...q, via: undefined })}>
            <X />
            {t("移除途经点")}
          </button>
        ) : (
          <label className="via-select">
            <Plus />
            {t("添加途经点")}
            <select
              aria-label={t("添加途经点")}
              value=""
              onChange={(e) => change({ ...q, via: e.target.value })}
            >
              <option disabled value="">
                {t("选择地点")}
              </option>
              {city.places
                .filter((p) => p.id !== q.to && p.id !== q.from)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {placeName(p.id)}
                  </option>
                ))}
            </select>
          </label>
        )}
        <button
          onClick={() => open(!settings)}
          aria-expanded={settings}
          className={q.closed.length ? "has-closed" : ""}
        >
          <SlidersHorizontal />
          {t("模拟封路")}
          {q.closed.length ? " (" + q.closed.length + ")" : ""}
        </button>
      </div>
      {settings && (
        <div className="closures">
          <span>{t("选择暂时封闭的桥")}</span>
          <div>
            {bridges.map((e) => (
              <button
                key={e.id}
                aria-pressed={q.closed.includes(e.id)}
                onClick={() =>
                  change({
                    ...q,
                    closed: q.closed.includes(e.id)
                      ? q.closed.filter((id) => id !== e.id)
                      : [...q.closed, e.id].sort(),
                  })
                }
              >
                {q.closed.includes(e.id) && <Check size={13} />}
                {roadName(e.id)}
              </button>
            ))}
          </div>
          {q.closed.length > 0 && (
            <button
              className="text-button"
              onClick={() => change({ ...q, closed: [] })}
            >
              {t("恢复全部通行")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

type ResultsProps = {
  trace: Trace;
  free: boolean;
  choose: (free: boolean) => void;
  saved: boolean;
  save: () => void;
  share: () => void;
  focus: number | null;
  highlight: (i: number | null) => void;
  playing: boolean;
  play: () => void;
};
export function Itinerary({
  trace,
  free,
  choose,
  saved,
  save,
  share,
  focus,
  highlight,
  playing,
  play,
}: ResultsProps) {
  const { t, en, placeName, roadName, steps, distance } = useLocale();
  const { shortest, stepFree } = trace.routes;
  const r = selected(trace, free);
  const delta = stepFree.meters - shortest.meters;
  const note = !shortest.found ? (
    t("起终点之间没有通路，请检查封路和途经设置。")
  ) : !stepFree.found ? (
    t("到达目的地必须经过台阶，没有无台阶路线。")
  ) : delta > 0 ? (
    en ? (
      <>
        Avoiding <b>{steps(shortest.stairs)}</b> adds <b>{distance(delta)}</b>.
      </>
    ) : (
      <>
        避开 <b>{shortest.stairs}</b> 级台阶，需多走 <b>{distance(delta)}</b>。
      </>
    )
  ) : shortest.meters === 0 ? (
    t("起点与终点相同，无需步行。")
  ) : (
    t("最短路线已经避开所有台阶。")
  );
  return (
    <section className="results">
      <div className="choices" role="group" aria-label={t("路线偏好")}>
        {[false, true].map((option) => {
          const route = selected(trace, option);
          const checked = option === free;
          return (
            <button
              className="choice"
              key={String(option)}
              aria-pressed={checked}
              onClick={() => choose(option)}
            >
              <span className="choice-label">
                <span className="radio">
                  {checked && <Check size={12} strokeWidth={3} />}
                </span>
                {option ? t("避开台阶") : t("最短路线")}
              </span>
              {route.found ? (
                <>
                  <span className="value">
                    {walkMinutes(route.meters)} <span>{t("分钟")}</span>
                  </span>
                  <span className="metrics">
                    {distance(route.meters)} · {steps(route.stairs)}
                  </span>
                </>
              ) : (
                <span className="blocked">{t("无可用路线")}</span>
              )}
            </button>
          );
        })}
      </div>
      <p className={"note" + (!r.found ? " warning" : "")} role="status">
        {!r.found && <TriangleAlert size={17} />}
        <span>{note}</span>
      </p>
      <div className="summary-head">
        <h2>{t("路线详情")}</h2>
        <div className="actions">
          {r.found && r.segments.length > 0 && (
            <button onClick={play} className="play">
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? t("暂停") : t("回放")}
            </button>
          )}
          <button
            onClick={save}
            aria-label={saved ? t("取消收藏") : t("收藏当前路线")}
            aria-pressed={saved}
            title={saved ? t("取消收藏") : t("收藏当前路线")}
          >
            <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
          </button>
          <button
            onClick={share}
            aria-label={t("复制路线链接")}
            title={t("复制路线链接")}
          >
            <Share2 size={17} />
          </button>
        </div>
      </div>
      {r.found ? (
        <ol className="steps">
          <li className="first-stop">
            <span className="step-dot" />
            {placeName(r.stops[0])}
          </li>
          {r.segments.map((id, i) => {
            const e = edges.get(id)!;
            return (
              <li
                key={i}
                className={i === r.segments.length - 1 ? "final" : ""}
              >
                <button
                  aria-pressed={focus === i}
                  onClick={() => highlight(focus === i ? null : i)}
                >
                  <span className="road-name">
                    {roadName(e.id)}
                    {e.stairs > 0 && <small>{steps(e.stairs)}</small>}
                  </span>
                  <span className="road-distance">{distance(e.meters)}</span>
                  <span className="stop-name">
                    <span className="step-dot" />
                    {placeName(r.stops[i + 1])}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="no-route">
          <MapPin />{" "}
          {shortest.found
            ? t("可选择「最短路线」查看含台阶的走法。")
            : t("换个地点或恢复通行后再试。")}
        </p>
      )}
      <p className="footnote">{t("按每分钟 80 米估算，仅用于演示。")}</p>
    </section>
  );
}
