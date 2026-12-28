import { z } from "zod";
import {
  places,
  requestSchema,
  type Request,
  type SearchEvent,
} from "./domain.ts";

// Keep raw names out of links and favorites. Only local Agent mode sends these
// to the loopback API, where the Python client repeats the searches over MCP.
const name = z
  .string()
  .trim()
  .min(1)
  .max(96)
  .regex(/^[\p{L}\p{N} _-]+$/u);
export const questionSchema = z.strictObject({
  from: name,
  to: name,
  via: name.optional(),
  choices: z.array(z.string().refine((id) => places.has(id))).max(3),
});
export type Question = z.infer<typeof questionSchema>;
export type Resolved = {
  request: Request;
  question: Question;
  searches: SearchEvent[];
};
export type Prompt = {
  role: string;
  query: string;
  candidates: SearchEvent["result"]["places"];
};
export type Dialogue = AsyncGenerator<Prompt, Resolved, string>;
type Lookup = (query: string) => Promise<SearchEvent>;

const free =
  /^(?:(?:避开|避让|不要走|不要|不走|不爬|不经|不经过|无|没有)(?:楼梯|台阶)|无障碍|轮椅|婴儿车|step[- ]free)$/i;
const trip = /^(?:从|from\s+)?\s*(.+?)\s*(?:到|去|→|->|\s+to\s+)\s*(.+)$/i;
const format = "请输入起点和终点，例如「南站到美术馆，途经图书馆，避开台阶」。";

// A bounded grammar, mirroring the Python offline path. Refuse unrecognised
// constraints rather than quietly dropping them to produce an easier trip.
export function parseTrip(text: string) {
  if (text.length > 256) throw new Error("请把路线请求缩短到 256 个字符以内。");
  const [first, ...rest] = text
    .trim()
    .split(/[,，。；;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const match = first?.match(trip);
  if (!match) throw new Error(format);
  let via: string | undefined;
  let stepFree = false;
  for (const part of rest) {
    if (free.test(part)) {
      stepFree = true;
      continue;
    }
    const stop = part.match(/^(?:途经|经过|经由|via\s+)\s*(.+)$/i);
    if (stop && !via) via = stop[1];
    else
      throw new Error("暂时只能指定一个途经点和「避开台阶」，请用逗号分隔。");
  }
  const parsed = questionSchema.safeParse({
    from: match[1],
    to: match[2],
    via,
    choices: [],
  });
  if (!parsed.success) throw new Error(format);
  return { question: parsed.data, stepFree };
}

// A suspended generator is one trip. Its private cache survives clarification,
// while identical ambiguous names in different roles may have different answers.
export async function* ask(
  text: string,
  closed: string[],
  lookup: Lookup,
): Dialogue {
  const { question, stepFree } = parseTrip(text);
  const searches: SearchEvent[] = [];
  const cache = new Map<string, SearchEvent>();
  const search = async (query: string) => {
    const previous = cache.get(query);
    if (previous) return previous.result.places;
    const event = await lookup(query);
    if (event.arguments.query !== query)
      throw new Error("查找结果与输入不符。");
    searches.push(event);
    cache.set(query, event);
    const matches = event.result.places;
    if (matches.length === 1) cache.set(matches[0].id, event);
    return matches;
  };
  const selected: Partial<Record<"from" | "to" | "via", string>> = {};
  for (const [key, role] of [
    ["from", "起点"],
    ["to", "终点"],
    ["via", "途经点"],
  ] as const) {
    const query = question[key];
    if (!query) continue;
    const candidates = await search(query);
    if (!candidates.length)
      throw new Error(
        "找不到" +
          role +
          "「" +
          query +
          "」。请使用图中地名，例如南站、书店或灯塔。",
      );
    if (candidates.length === 1) selected[key] = candidates[0].id;
    else {
      const id = yield { role, query, candidates };
      if (!candidates.some((p) => p.id === id))
        throw new Error("请选择列表中的地点。");
      const confirmed = await search(id);
      if (confirmed.length !== 1 || confirmed[0].id !== id)
        throw new Error("候选地点已变化，请重新选择。");
      question.choices.push(id);
      selected[key] = id;
    }
  }
  return {
    request: requestSchema.parse({
      ...selected,
      stepFree,
      closed: [...closed].sort(),
    }),
    question,
    searches,
  };
}
