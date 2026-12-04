import fs from "node:fs";
import path from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createEphemeralContentFtsDb } from "./db/adapter.js";
import { openAppDatabase } from "./db/sqlite.js";
import { ContentRepository } from "./db/contentRepository.js";
import { createApiApp } from "./app.js";

async function main() {
  const migrateOnly = process.argv.includes("--migrate-only");
  const db = await openAppDatabase();

  if (migrateOnly) {
    const rows = await db.queryAll<{ version: number; name: string }>(
      "SELECT version, name FROM schema_migrations ORDER BY version ASC",
    );
    console.log(
      `Migrations verified on ${db.mode}: ${rows.map((r) => `${r.version}:${r.name}`).join(", ")}`,
    );
    await db.close();
    return;
  }

  const contentRepo = new ContentRepository();
  const ftsDb = createEphemeralContentFtsDb();
  contentRepo.rebuildFtsIndex(ftsDb);

  const app = createApiApp({ db, contentRepo, ftsDb });

  const clientDist = path.resolve("dist/client");
  if (fs.existsSync(clientDist)) {
    app.use("/*", serveStatic({ root: "./dist/client" }));
    app.get("*", (c) => {
      if (c.req.path.startsWith("/api/")) {
        return c.json({ error: "Không tìm thấy endpoint." }, 404);
      }
      const indexPath = path.join(clientDist, "index.html");
      if (fs.existsSync(indexPath)) {
        return c.html(fs.readFileSync(indexPath, "utf-8"));
      }
      return c.text("Not Found", 404);
    });
  }

  const isProdOrCloud =
    process.env.NODE_ENV === "production" || process.env.RENDER === "true";
  const host = process.env.HOST ?? (isProdOrCloud ? "0.0.0.0" : "127.0.0.1");
  const port = Number(process.env.PORT ?? (isProdOrCloud ? 3000 : 3001));

  console.log(`IELTS Pathway 7.5 listening on http://${host}:${port} (db: ${db.mode})`);
  serve({
    fetch: app.fetch,
    port,
    hostname: host,
  });
}

main().catch((err) => {
  console.error("Failed to start IELTS Pathway 7.5 server:", err);
  process.exit(1);
});
