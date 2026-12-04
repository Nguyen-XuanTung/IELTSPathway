import fs from "node:fs";
import path from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { openAppDatabase } from "./db/sqlite.js";
import { ContentRepository } from "./db/contentRepository.js";
import { createApiApp } from "./app.js";

const db = openAppDatabase();
const contentRepo = new ContentRepository();
contentRepo.rebuildFtsIndex(db);

const app = createApiApp({ db, contentRepo });

const clientDist = path.resolve("dist/client");
if (fs.existsSync(clientDist)) {
  app.use("/*", serveStatic({ root: "./dist/client" }));
  app.get("*", (c) => {
    const indexPath = path.join(clientDist, "index.html");
    if (fs.existsSync(indexPath)) {
      return c.html(fs.readFileSync(indexPath, "utf-8"));
    }
    return c.text("Not Found", 404);
  });
}

const isProd = fs.existsSync(clientDist) && process.env.NODE_ENV !== "development";
const port = Number(process.env.PORT ?? (isProd ? 3000 : 3001));

console.log(`IELTS Pathway 7.5 API listening on http://127.0.0.1:${port}`);
serve({
  fetch: app.fetch,
  port,
  hostname: "127.0.0.1",
});
