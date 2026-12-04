import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";

fs.mkdirSync(path.resolve("dist/server"), { recursive: true });

await build({
  entryPoints: ["server/index.ts"],
  outfile: "dist/server/index.js",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  sourcemap: false,
  external: ["node:sqlite", "node:*", "@libsql/client", "@playwright/test", "playwright", "playwright-core"],
  banner: {
    js: 'import { createRequire as __esbuildCreateRequire } from "node:module"; const require = __esbuildCreateRequire(import.meta.url);',
  },
});

console.log("Server bundle built to dist/server/index.js");
