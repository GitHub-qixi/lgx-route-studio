import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointer,
} from "react";
import { Focus, Minus, Plus, X, Eye, EyeOff, Lock, Check } from "lucide-react";
import {
  bridges,
  city,
  edges,
  selected,
  type Trace,
  type Request,
  type Route,
} from "../domain";
import { useLocale } from "../locale";
import { City, line, geometry } from "./City";
import { arrangeLabels } from "./labels";

type Props = {
  trace: Trace;
  free: boolean;
  focus: number | null;
  change: (q: Request) => void;
};
type View = { zoom: number; x: number; y: number };
const home = { zoom: 1, x: 0, y: 0 };
const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

function Path({
  route,
  active,
  highlight,
  scale,
}: {
  route: Route;
  active: boolean;
  highlight: number | null;
  scale: number;
}) {
  if (!route.found || !route.segments.length) return null;
  const points = route.segments.flatMap((id, i) =>
    geometry(edges.get(id)!, route.stops[i]).slice(i ? 1 : 0),
  );
  const d = "M" + points.map((p) => p.join(",")).join("L");
  const width = clamp(7.6 * scale, 4.6, 11) / scale;
  const selectedId = highlight !== null ? route.segments[highlight] : undefined;
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path
        d={d}
        stroke="#ffffff"
        strokeWidth={width * (active ? 1.73 : 1.36)}
      />
      {active ? (
        <>
          <path
            d={d}
            stroke="#1556b9"
            strokeWidth={width * 1.1}
            opacity={selectedId ? 0.48 : 1}
          />
          <path
            d={d}
            stroke="#2672ec"
            strokeWidth={width * 0.74}
            opacity={selectedId ? 0.4 : 1}
          />
          {selectedId && (
            <path
              d={line(edges.get(selectedId)!)}
              stroke="#0052cc"
              strokeWidth={width * 1.25}
            />
          )}
        </>
      ) : (
        <path
          d={d}
          stroke="#756393"
          strokeWidth={width * 0.76}
          strokeDasharray={`${width * 1.1} ${width * 1.25}`}
        />
      )}
    </g>
  );
}

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, set] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const node = ref.current!;
    const measure = ({ width: w, height: h }: DOMRectReadOnly) =>
      set((previous) =>
        previous.w === w && previous.h === h ? previous : { w, h },
      );
    // Draw markers once at the real size, before the first paint on phones.
    measure(node.getBoundingClientRect());
    const observer = new ResizeObserver(([entry]) =>
      measure(entry.contentRect),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}

export function WalkingMap({ trace, free, focus, change }: Props) {
  const { t, en, placeName, roadName } = useLocale();
  const { ref, w, h } = useSize();
  const [view, setView] = useState<View>(home);
  const [showAlt, toggleAlt] = useState(true);
  const [pick, setPick] = useState<string>();
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const q = trace.request,
    current = selected(trace, free),
    alternative = selected(trace, !free);
  const canCompare =
    current.found && alternative.found && current.meters !== alternative.meters;
  // Leave space above and below the city for the controls and the pins.
  const base = Math.max(0.12, Math.min(w / 975, h / 726, (h - 135) / 516));
  const s = base * view.zoom;
  const dx = w / 2 - view.x * s - 500 * s,
    dy = h / 2 - view.y * s - 355 * s;
  const compact = s < 0.52;
  const point = city.places.find((p) => p.id === pick);
  const highlighted =
    focus === null ? [] : current.stops.slice(focus, focus + 2);
  useLayoutEffect(() => {
    if (w && h && ref.current) arrangeLabels(ref.current);
  }, [w, h, view, trace, free, en, showAlt, ref]);
  useEffect(() => {
    setPick(undefined);
    setView(home);
  }, [q]);
  function move(v: View): View {
    const zoom = clamp(v.zoom, 1, 3.4);
    const rx = 500 * (1 - 1 / zoom),
      ry = 350 * (1 - 1 / zoom);
    return { zoom, x: clamp(v.x, -rx, rx), y: clamp(v.y, -ry, ry) };
  }
  function zoomBy(amount: number) {
    setView((v) => move({ ...v, zoom: v.zoom + amount }));
    setPick(undefined);
  }
  function start(e: ReactPointer<HTMLDivElement>) {
    if (
      (e.target as HTMLElement).closest("button,.map-popup") ||
      e.button !== 0
    )
      return;
    setPick(undefined);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function drag(e: ReactPointer<HTMLDivElement>) {
    const old = pointers.current.get(e.pointerId);
    if (!old) return;
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);
    const other = [...pointers.current.entries()].find(
      ([id]) => id !== e.pointerId,
    )?.[1];
    if (other) {
      const ratio =
        Math.hypot(other.x - next.x, other.y - next.y) /
        Math.max(1, Math.hypot(other.x - old.x, other.y - old.y));
      setView((v) => move({ ...v, zoom: v.zoom * ratio }));
    } else if (view.zoom > 1) {
      setView((v) =>
        move({
          ...v,
          x: v.x - (next.x - old.x) / s,
          y: v.y - (next.y - old.y) / s,
        }),
      );
    }
  }
  const stop = (e: ReactPointer<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
  };
  const closeBridge = (id: string) => {
    const closed = q.closed.includes(id)
      ? q.closed.filter((c) => c !== id)
      : [...q.closed, id];
    change({ ...q, stepFree: free, closed: closed.sort() });
  };
  if (!w || !h) return <div ref={ref} className="map" />;
  return (
    <div
      ref={ref}
      className={"map" + (view.zoom > 1 ? " zoomed" : "")}
      data-compact={compact}
      role="region"
      tabIndex={0}
      aria-label={t(
        "栖川示意地图，按加减键缩放，方向键平移，选择地标可修改路线",
      )}
      onPointerDown={start}
      onPointerMove={drag}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={(e) => {
        if (e.key === "Escape") setPick(undefined);
        if (e.target !== e.currentTarget) return;
        if (e.key === "+" || e.key === "=") zoomBy(0.5);
        if (e.key === "-") zoomBy(-0.5);
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          setView((v) =>
            move({
              ...v,
              x:
                v.x +
                (e.key === "ArrowRight" ? 50 : e.key === "ArrowLeft" ? -50 : 0),
              y:
                v.y +
                (e.key === "ArrowDown" ? 50 : e.key === "ArrowUp" ? -50 : 0),
            }),
          );
        }
      }}
    >
      <svg aria-hidden="true" className="city" width="100%" height="100%">
        <g transform={`translate(${dx} ${dy}) scale(${s})`}>
          <City />
          {q.closed.map((id) => (
            <path
              key={id}
              d={line(edges.get(id)!)}
              fill="none"
              stroke="#bd4933"
              strokeLinecap="round"
              strokeWidth={4 / s}
              strokeDasharray={`${4 / s} ${6 / s}`}
            />
          ))}
          {canCompare && showAlt && (
            <Path
              route={alternative}
              active={false}
              highlight={null}
              scale={s}
            />
          )}
          <Path route={current} active={true} highlight={focus} scale={s} />
        </g>
      </svg>
      {city.places.map((p) => {
        const pin =
          p.id === q.from
            ? p.id === q.to
              ? "返"
              : "起"
            : p.id === q.to
              ? "终"
              : p.id === q.via
                ? "经"
                : null;
        const marker =
          en && pin ? { 起: "A", 终: "B", 经: "V", 返: "↻" }[pin] : pin;
        const active = current.stops.includes(p.id);
        const hidden =
          compact &&
          !active &&
          !pin &&
          !["library", "deck", "tower", "light", "museum", "station"].includes(
            p.id,
          );
        const x = dx + p.x * s,
          y = dy + p.y * s;
        if (x < 0 || x > w || y < 0 || y > h) return null;
        return (
          <button
            key={p.id}
            className={`place ${active ? "on-route" : ""} ${pin ? "pin" : ""} ${highlighted.includes(p.id) ? "lit" : ""} ${p.id === q.to ? "dest" : ""}`}
            onClick={() =>
              setPick((value) => (value === p.id ? undefined : p.id))
            }
            aria-label={
              t("地点 ") + (marker ? marker + " " : "") + placeName(p.id)
            }
            aria-expanded={pick === p.id}
            aria-description={
              pin === "返"
                ? t("往返起点")
                : pin === "起"
                  ? t("起点")
                  : pin === "终"
                    ? t("终点")
                    : pin === "经"
                      ? t("途经点")
                      : undefined
            }
            style={{ left: x, top: y }}
            title={placeName(p.id)}
          >
            <span className="dot">{marker}</span>{" "}
            {!hidden && <span className="label">{placeName(p.id)}</span>}
          </button>
        );
      })}
      {bridges.map((e) => {
        const closed = q.closed.includes(e.id);
        const action = en
          ? closed
            ? "Reopen"
            : "Close"
          : closed
            ? "恢复通行"
            : "模拟封闭";
        // The middle of each crossing is defined by the two riverbank vertices.
        const [west, east] = e.shape;
        const x = dx + ((west[0] + east[0]) / 2) * s;
        const y = dy + ((west[1] + east[1]) / 2) * s;
        if (x < 0 || x > w || y < 0 || y > h) return null;
        return (
          <button
            key={e.id}
            style={{ left: x, top: y }}
            data-bridge={e.id}
            className={"bridge" + (closed ? " closed" : "")}
            title={action + (en ? " " : "") + roadName(e.id)}
            aria-label={
              closed
                ? roadName(e.id) +
                  " " +
                  t("已封闭") +
                  (en ? ". " : "，") +
                  action
                : action + " " + roadName(e.id)
            }
            onClick={() => closeBridge(e.id)}
          >
            {closed && <Lock size={12} />} {roadName(e.id)}
            {closed && <span> {t("已封闭")}</span>}
          </button>
        );
      })}
      {point && (
        <div
          role="group"
          aria-label={t("设置地点")}
          className="map-popup"
          style={{
            left: clamp(dx + point.x * s, 121, w - 121),
            top: clamp(dy + point.y * s - 130, 8, h - 112),
          }}
        >
          <div>
            <strong>{placeName(point.id)}</strong>
            <button
              aria-label={t("关闭地点")}
              onClick={() => setPick(undefined)}
            >
              <X size={17} />
            </button>
          </div>
          <div>
            {(
              [
                ["from", t("设为起点")],
                ["via", t("途经这里")],
                ["to", t("设为终点")],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setPick(undefined);
                  change({ ...q, stepFree: free, [key]: point.id });
                }}
              >
                {q[key] === point.id && <Check size={14} />}
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <span className="map-credit">
        {t(w < 440 ? "虚构路网" : "栖川 · 虚构路网")}
      </span>
      {canCompare && (
        <button
          className="compare-toggle"
          aria-pressed={showAlt}
          onClick={() => toggleAlt(!showAlt)}
        >
          {showAlt ? <Eye size={16} /> : <EyeOff size={16} />}{" "}
          {showAlt ? t("隐藏对照") : t("显示对照")}
        </button>
      )}
      <div className="map-tools">
        <button
          aria-label={t("放大")}
          title={t("放大")}
          disabled={view.zoom >= 3.4}
          onClick={() => zoomBy(0.5)}
        >
          <Plus />
        </button>
        <button
          aria-label={t("缩小")}
          title={t("缩小")}
          disabled={view.zoom <= 1}
          onClick={() => zoomBy(-0.5)}
        >
          <Minus />
        </button>
        <button
          aria-label={t("全图")}
          title={t("全图")}
          onClick={() => {
            setView(home);
            setPick(undefined);
          }}
        >
          <Focus />
        </button>
      </div>
      {current.found && (
        <div className="legend" aria-hidden="true">
          <span className="solid" />
          {free ? t("避开台阶") : t("最短路线")}
          {canCompare && showAlt && (
            <>
              <span className="dashed" />
              {free ? t("最短路线") : t("避开台阶")}
            </>
          )}
        </div>
      )}
    </div>
  );
}
