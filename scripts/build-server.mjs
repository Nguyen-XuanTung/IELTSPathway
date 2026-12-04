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
  external: ["node:sqlite", "node:*", "@playwright/test", "playwright", "playwright-core"],
  banner: {
    js: 'import { createRequire as __esbuildCreateRequire } from "node:module"; const require = __esbuildCreateRequire(import.meta.url);',
  },
});

const translationsSrc = path.resolve("content/translations");
const translationsDest = path.resolve("dist/client/_translations");
if (fs.existsSync(translationsSrc)) {
  fs.rmSync(translationsDest, { recursive: true, force: true });
  fs.cpSync(translationsSrc, translationsDest, { recursive: true });
}

console.log("Server bundle built to dist/server/index.js");
