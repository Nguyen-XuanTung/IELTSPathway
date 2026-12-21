import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import fs from "node:fs";
import { createHash } from "node:crypto";

/** Mã phiên bản học liệu, đổi khi nội dung public/data đổi. */
const dataVersion = (): string => {
  try {
    return (JSON.parse(fs.readFileSync("public/data/version.json", "utf8")) as { hash?: string }).hash ?? "";
  } catch {
    return "";
  }
};

/** Điền danh sách file của bản build vào service worker. Bỏ bộ chữ Nga, Hy Lạp vì ứng dụng không dùng. */
const serviceWorker = (): Plugin => ({
  name: "dien-service-worker",
  apply: "build",
  writeBundle(options, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith("assets/") && !/cyrillic|greek|\.woff$/.test(f)).map((f) => `/${f}`).sort();
    const out = path.join(options.dir!, "sw.js");
    const html = fs.readFileSync(path.join(options.dir!, "index.html"), "utf8");
    const build = createHash("sha1").update(files.join() + html).digest("hex").slice(0, 10);
    fs.writeFileSync(out, fs.readFileSync("public/sw.js", "utf8").replace("__BUILD__", build).replace("__DATA__", dataVersion()).replace('["__ASSETS__"]', JSON.stringify(files)));
  },
});

/** Tải sẵn mấy bộ chữ dùng ở mọi trang. Không có dòng này thì chữ hiện bằng phông máy rồi đổi phông, cả trang bị xô lệch. */
const preloadFonts = (): Plugin => ({
  name: "tai-san-phong-chu",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (_html, { bundle }) =>
      Object.keys(bundle ?? {})
        .filter((f) => /(source-sans-3-(latin|vietnamese)-wght|alegreya-sans-(latin|vietnamese)-800|literata-latin-wght)-normal-[\w-]+\.woff2$/.test(f))
        .map((f) => ({ tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", crossorigin: true, href: `/${f}` }, injectTo: "head" as const })),
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadFonts(), serviceWorker()],
  define: { __DATA_VERSION__: JSON.stringify(dataVersion()) },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@shared": path.resolve(__dirname, "shared"),
    },
  },
  build: {
    outDir: "dist/client",
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          icons: ["lucide-react"],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
      },
    },
  },
});
