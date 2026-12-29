// Build the exact Go engine used by the MCP server. Generate, don't commit, the
// binary and Go's matching runtime glue. Set LGX_MCP_DIR for local development.
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { precompute } from "./precompute.mjs";

// The Go module cache is read-only. Copy bytes instead of propagating that
// attribute to generated files, and repair files produced by older builds.
function copyAsset(input, output) {
  const previous = lstatSync(output, { throwIfNoEntry: false });
  if (previous) {
    if (!previous.isFile() || previous.nlink !== 1)
      throw new Error("Unexpected build output: " + output);
    if (!(previous.mode & 0o200)) chmodSync(output, 0o644);
  }
  writeFileSync(output, readFileSync(input));
}

const source = "github.com/GitHub-qixi/lgx-route-mcp@v0.3.0";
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
    // The same engine may come from a checkout or the read-only Go cache.
    // Keep the developer's local commit and dirty state out of the binary.
    "-buildvcs=false",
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
copyAsset(join(goRoot, "lib/wasm/wasm_exec.js"), "src/generated/wasm_exec.js");
copyAsset(join(goRoot, "LICENSE"), "public/engine/GO-LICENSE.txt");
copyAsset(join(root, "LICENSE"), "public/engine/LICENSE.txt");
copyAsset(join(root, "NOTICE"), "public/engine/MCP-NOTICE.txt");
copyAsset(
  join(root, "third_party/go-sdk.LICENSE"),
  "public/engine/MCP-SDK-LICENSE.txt",
);
copyAsset("NOTICE", "public/engine/STUDIO-NOTICE.txt");
copyAsset(
  "node_modules/lucide-react/LICENSE",
  "public/engine/LUCIDE-LICENSE.txt",
);
await precompute(read("src/data/network.json"));
