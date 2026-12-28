import { execFile } from "node:child_process";
import { parseTrace, same, type Request, type Trace } from "../src/domain.ts";

import type { Question } from "../src/question.ts";

export type Planner = (q: Request, ask?: Question) => Promise<Trace>;

export function pythonAgent(executable: string): Planner {
  return (q, ask) =>
    new Promise((resolve, reject) => {
      const input = ask ?? q;
      const args = ["--json", "--from=" + input.from, "--to=" + input.to];
      if (q.stepFree) args.push("--step-free");
      if (input.via) args.push("--via=" + input.via);
      for (const id of ask?.choices ?? []) args.push("--choose=" + id);
      for (const id of q.closed) args.push("--closed", id);
      execFile(
        executable,
        args,
        {
          encoding: "utf8",
          maxBuffer: 128 * 1024,
          timeout: 18000,
          windowsHide: true,
          shell: false,
        },
        (err, stdout) => {
          // The CLI exits 2 for a well-formed but unreachable trip.
          if (err && err.code !== 2)
            return reject(new Error("Agent process failed"));
          try {
            const t = parseTrace(JSON.parse(stdout));
            if (t.source !== "mcp" || !same(t.request, q))
              throw new Error("Unexpected result");
            resolve(t);
          } catch (e) {
            reject(e);
          }
        },
      );
    });
}
