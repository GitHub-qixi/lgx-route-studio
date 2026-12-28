import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CornerDownLeft,
  LoaderCircle,
  MapPin,
  Search,
} from "lucide-react";
import { city, edges, placeName } from "./domain";
import { lookup } from "./client";
import { ask, type Dialogue, type Prompt, type Resolved } from "./question";
import "./ask.css";

const examples = [
  "从公园到美术馆，避开台阶",
  "南站到书店，途经图书馆",
  "从花园到观景台，避开台阶",
];

function hint(id: string) {
  const p = city.places.find((place) => place.id === id)!;
  const nearest = city.edges
    .filter((e) => e.from === id || e.to === id)
    .sort((a, b) => a.meters - b.meters)[0];
  const other = nearest.from === id ? nearest.to : nearest.from;
  return (p.x < 490 ? "西岸" : "东岸") + " · 靠近" + placeName(other);
}

type Props = {
  closed: string[];
  example: boolean;
  open: (answer: Resolved) => void;
};

export function Ask({ closed, example, open }: Props) {
  const [text, edit] = useState(example ? examples[0] : "");
  const [prompt, setPrompt] = useState<Prompt>();
  const [busy, setBusy] = useState(false);
  const [message, error] = useState("");
  const active = useRef<Dialogue | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  async function advance(trip: Dialogue, id?: string) {
    active.current = trip;
    setBusy(true);
    error("");
    setPrompt(undefined);
    try {
      const step = await (id ? trip.next(id) : trip.next());
      if (active.current !== trip) return;
      if (step.done) {
        active.current = null;
        open(step.value);
      } else {
        setPrompt(step.value);
        setBusy(false);
      }
    } catch (e) {
      if (active.current !== trip) return;
      active.current = null;
      setBusy(false);
      error(e instanceof Error ? e.message : "查找失败，请重试。");
    }
  }

  function submit(value: string) {
    edit(value);
    input.current?.blur();
    void advance(ask(value, closed, lookup));
  }

  useEffect(() => {
    if (prompt) heading.current?.focus();
  }, [prompt]);

  useEffect(() => {
    if (example) submit(examples[0]);
    else input.current?.focus();
    return () => {
      active.current = null;
    };
  }, []);

  return (
    <div className="ask">
      <p className="ask-help" id="ask-help">
        可加一个途经点，或注明「避开台阶」。
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && text.trim()) submit(text);
        }}
      >
        <input
          ref={input}
          maxLength={256}
          name="trip"
          autoComplete="off"
          enterKeyHint="search"
          aria-label="问路内容"
          aria-describedby="ask-help"
          placeholder="从南站到美术馆"
          value={text}
          onChange={(e) => {
            active.current = null;
            edit(e.target.value);
            setBusy(false);
            error("");
            setPrompt(undefined);
          }}
        />
        <button
          type="submit"
          aria-label="查找路线"
          disabled={busy || !text.trim()}
        >
          <ArrowRight size={20} />
        </button>
      </form>
      {closed.length > 0 && (
        <p className="ask-closed">
          沿用封路设置 · {closed.map((id) => edges.get(id)?.name).join("、")}
        </p>
      )}
      {message && (
        <p role="alert" className="ask-alert">
          {message}
        </p>
      )}
      {busy ? (
        <p role="status" className="ask-loading">
          <LoaderCircle size={17} /> 正在查找地点…
        </p>
      ) : prompt ? (
        <div className="ask-list">
          <h3 ref={heading} tabIndex={-1}>
            {prompt.role}「{prompt.query}」指的是哪一处？
          </h3>
          {prompt.candidates.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                if (active.current && !busy) void advance(active.current, p.id);
              }}
            >
              <MapPin size={18} />
              <span>
                <strong>{p.name}</strong>
                <small>{hint(p.id)}</small>
              </span>
              <ArrowRight size={17} />
            </button>
          ))}
        </div>
      ) : (
        <div className="ask-list examples">
          <h3>试试这些路线</h3>
          {examples.map((value) => (
            <button key={value} onClick={() => submit(value)}>
              <Search size={16} />
              <span>{value}</span>
              <CornerDownLeft size={16} />
            </button>
          ))}
        </div>
      )}
      <p className="ask-footer">只查栖川地名，在本机按固定句式识别。</p>
    </div>
  );
}
