import { Hono } from "hono";

export type TranslationAssetLoader = (relPath: string) => Promise<unknown | null>;

const ALLOWED_CATEGORIES = new Set([
  "reading",
  "writing-task1",
  "writing-task2",
  "speaking",
  "grammar",
  "drills",
  "pronunciation",
  "diagnostic",
  "assessment",
]);

const SAFE_FILENAME = /^[a-z0-9][a-z0-9_-]*\.json$/i;

export function createTranslationRoutes(loader: TranslationAssetLoader): Hono {
  const app = new Hono();

  app.get("/index", async (c) => {
    const data = await loader("index.json");
    if (!data) {
      return c.json({ error: "Translation index not found" }, 404);
    }
    c.header("Cache-Control", "private, max-age=300");
    return c.json(data);
  });

  app.get("/glossary", async (c) => {
    const data = await loader("glossary.json");
    if (!data) {
      return c.json({ error: "Glossary not found" }, 404);
    }
    c.header("Cache-Control", "private, max-age=600");
    return c.json(data);
  });

  app.get("/pack/:category/:file", async (c) => {
    const category = c.req.param("category");
    const file = c.req.param("file");
    if (!ALLOWED_CATEGORIES.has(category) || !SAFE_FILENAME.test(file)) {
      return c.json({ error: "Gói dịch thuật không hợp lệ" }, 400);
    }
    const relPath = `${category}/${file}`;
    const data = await loader(relPath);
    if (!data) {
      return c.json({ error: `Không tìm thấy gói dịch ${relPath}` }, 404);
    }
    c.header("Cache-Control", "private, max-age=600");
    return c.json(data);
  });

  return app;
}
