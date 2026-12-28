// Build the exact Go engine used by the MCP server. Generate, don't commit, the
// binary and Go's matching runtime glue. Set LGX_MCP_DIR for local development.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";

const source = "github.com/GitHub-qixi/lgx-route-mcp@v0.1.0";
const go = (...args) => execFileSync("go", args, { encoding: "utf8" }).trim();
const root = process.env.LGX_MCP_DIR
  ? resolve(process.env.LGX_MCP_DIR)
  : JSON.parse(go("mod", "download", "-json", source)).Dir;
const read = (name) => JSON.parse(readFileSync(name, "utf8"));
if (
  !isDeepStrictEqual(
    read(join(root, "routing/qichuan.json")),
    read("src/data/network.json"),
  )
) {
  throw new Error(
    "The engine and the city diagram describe different networks.",
  );
}
mkdirSync("public/engine", { recursive: true });
mkdirSync("src/generated", { recursive: true });
const env = {
  ...process.env,
  GOOS: "js",
  GOARCH: "wasm",
  CGO_ENABLED: "0",
  GOWORK: "off",
};
execFileSync(
  "go",
  [
    "build",
    "-mod=readonly",
    "-trimpath",
    "-ldflags=-s -w",
    "-o",
    resolve("public/engine/router.wasm"),
    "./cmd/wasm",
  ],
  { cwd: root, env, stdio: "inherit" },
);
writeFileSync(
  "public/engine/router.wasm.gz",
  gzipSync(readFileSync("public/engine/router.wasm"), { level: 9 }),
);
const goRoot = execFileSync("go", ["env", "GOROOT"], {
  cwd: root,
  env,
  encoding: "utf8",
}).trim();
copyFileSync(
  join(goRoot, "lib/wasm/wasm_exec.js"),
  "src/generated/wasm_exec.js",
);
copyFileSync(join(goRoot, "LICENSE"), "public/engine/GO-LICENSE.txt");
copyFileSync(join(root, "LICENSE"), "public/engine/LICENSE.txt");
copyFileSync(join(root, "NOTICE"), "public/engine/MCP-NOTICE.txt");
copyFileSync(
  join(root, "third_party/go-sdk.LICENSE"),
  "public/engine/MCP-SDK-LICENSE.txt",
);
copyFileSync("NOTICE", "public/engine/STUDIO-NOTICE.txt");
copyFileSync(
  "node_modules/lucide-react/LICENSE",
  "public/engine/LUCIDE-LICENSE.txt",
);
