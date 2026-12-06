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

const playbookSrc = path.resolve("content/playbook");
const playbookDest = path.resolve("dist/client/_playbook");
if (fs.existsSync(playbookSrc)) {
  fs.rmSync(playbookDest, { recursive: true, force: true });
  fs.cpSync(playbookSrc, playbookDest, { recursive: true });
}

const discoverySrc = path.resolve("content/discovery");
const discoveryDest = path.resolve("dist/client/_discovery");
if (fs.existsSync(discoverySrc)) {
  fs.rmSync(discoveryDest, { recursive: true, force: true });
  fs.cpSync(discoverySrc, discoveryDest, { recursive: true });
}

console.log("Server bundle built to dist/server/index.js");
