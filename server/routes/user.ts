import crypto from "node:crypto";
import { Hono } from "hono";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { exportUserBackup, importUserBackup } from "../db/sqlite.js";
import { UserRepository } from "../db/userRepository.js";
import { LocalOnlySyncAdapter } from "../db/syncAdapter.js";
import { readServerGeminiApiKey, writeServerGeminiApiKey } from "../ai/geminiProvider.js";
import { StudyMinutesSchema } from "../../shared/schemas/user.js";

const ProfilePatchSchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  targetOverallBand: z.number().min(5.5).max(9.0).optional(),
  dailyMinutes: StudyMinutesSchema.optional(),
  theme: z.enum(["light", "dark"]).optional(),
  manualListeningBand: z.number().min(0).max(9.0).nullable().optional(),
  targetExamDate: z.string().nullable().optional(),
  aiBudgetMonthlyUsd: z.number().min(0).max(200).optional(),
  aiLiveEnabled: z.boolean().optional(),
});

export function createUserRoutes(db: DatabaseSync) {
  const app = new Hono();
  const userRepo = new UserRepository(db);
  const syncAdapter = new LocalOnlySyncAdapter();

  app.get("/profile", (c) => {
    const profile = userRepo.getProfile();
    const hasGeminiKey = Boolean(readServerGeminiApiKey());
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const usage = db
      .prepare(
        "SELECT COUNT(*) AS calls, COALESCE(SUM(estimated_cost_usd), 0) AS costUsd FROM ai_usage_log WHERE created_at LIKE ?",
      )
      .get(`${monthPrefix}%`) as { calls: number; costUsd: number };

    return c.json({
      profile,
      aiStatus: {
        hasServerKey: hasGeminiKey,
        liveEnabled: profile.aiLiveEnabled,
        monthlyCalls: Number(usage.calls ?? 0),
        monthlyCostUsd: Number(usage.costUsd ?? 0),
        monthlyBudgetUsd: profile.aiBudgetMonthlyUsd,
      },
      syncStatus: syncAdapter.getStatus(),
    });
  });

  app.patch("/profile", async (c) => {
    const body = await c.req.json();
    const parsed = ProfilePatchSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." }, 400);
    }
    const updated = userRepo.updateProfile(parsed.data);
    return c.json({ profile: updated });
  });

  app.post("/ai-key", async (c) => {
    const body = (await c.req.json()) as { apiKey?: string | null };
    if (body.apiKey === null || body.apiKey === "") {
      writeServerGeminiApiKey(null);
      userRepo.updateProfile({ aiLiveEnabled: false });
      return c.json({ hasServerKey: false, liveEnabled: false });
    }
    if (typeof body.apiKey !== "string" || body.apiKey.trim().length < 15) {
      return c.json({ error: "API key không hợp lệ." }, 400);
    }
    writeServerGeminiApiKey(body.apiKey.trim());
    return c.json({ hasServerKey: true });
  });

  app.post("/listening-score", async (c) => {
    const body = (await c.req.json()) as { band?: number; sourceNote?: string };
    const band = Number(body.band);
    if (!Number.isFinite(band) || band < 0 || band > 9 || Math.round(band * 2) !== band * 2) {
      return c.json({ error: "Điểm Listening phải là bội số 0.5 từ 0 đến 9.0." }, 400);
    }
    const id = `lis-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO listening_scores (id, band, source_note, recorded_at) VALUES (?, ?, ?, ?)",
    ).run(id, band, String(body.sourceNote ?? "Tự luyện bên ngoài"), now);
    userRepo.updateProfile({ manualListeningBand: band });
    return c.json({ id, band, recordedAt: now });
  });

  app.get("/listening-scores", (c) => {
    const items = db
      .prepare("SELECT * FROM listening_scores ORDER BY recorded_at DESC LIMIT 30")
      .all();
    return c.json({ items });
  });

  app.get("/bookmarks", (c) => {
    const items = db.prepare("SELECT * FROM bookmarks ORDER BY created_at DESC").all();
    return c.json({ items });
  });

  app.post("/bookmarks", async (c) => {
    const body = (await c.req.json()) as {
      itemId: string;
      skill: string;
      title: string;
      route: string;
    };
    const existing = db
      .prepare("SELECT id FROM bookmarks WHERE item_id = ? AND skill = ?")
      .get(body.itemId, body.skill) as { id: string } | undefined;
    if (existing) {
      return c.json({ id: existing.id, alreadySaved: true });
    }
    const id = `bm-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      "INSERT INTO bookmarks (id, item_id, skill, title, route, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(id, body.itemId, body.skill, body.title, body.route, new Date().toISOString());
    return c.json({ id, alreadySaved: false });
  });

  app.delete("/bookmarks/:id", (c) => {
    db.prepare("DELETE FROM bookmarks WHERE id = ? OR item_id = ?").run(
      c.req.param("id"),
      c.req.param("id"),
    );
    return c.json({ ok: true });
  });

  app.get("/notes", (c) => {
    const items = db.prepare("SELECT * FROM personal_notes ORDER BY updated_at DESC").all();
    return c.json({ items });
  });

  app.post("/notes", async (c) => {
    const body = (await c.req.json()) as { id?: string; itemId?: string | null; title: string; content: string };
    const id = body.id || `note-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT OR REPLACE INTO personal_notes (id, item_id, title, content, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(id, body.itemId ?? null, body.title.trim() || "Ghi chú mới", body.content, now);
    return c.json({ id, updatedAt: now });
  });

  app.delete("/notes/:id", (c) => {
    db.prepare("DELETE FROM personal_notes WHERE id = ?").run(c.req.param("id"));
    return c.json({ ok: true });
  });

  app.get("/history", (c) => {
    const writing = db
      .prepare("SELECT id, task_id, task_type, mode, word_count, updated_at FROM writing_drafts ORDER BY updated_at DESC LIMIT 25")
      .all();
    const reading = db
      .prepare("SELECT id, passage_or_test_id, kind, mode, raw_score, total_questions, submitted, updated_at FROM reading_attempts ORDER BY updated_at DESC LIMIT 25")
      .all();
    const speaking = db
      .prepare("SELECT id, prompt_id, part, mode, duration_seconds, created_at FROM speaking_attempts ORDER BY created_at DESC LIMIT 25")
      .all();
    const mocks = db
      .prepare("SELECT id, mock_type, title, reading_band, writing_band, speaking_band, listening_manual_band, overall_estimated_band, created_at FROM mock_attempts ORDER BY created_at DESC LIMIT 25")
      .all();
    const lessons = db
      .prepare("SELECT lesson_id, skill, current_step, completed, mastery_score, attempts, last_practiced_at FROM lesson_progress ORDER BY last_practiced_at DESC LIMIT 25")
      .all();
    return c.json({ writing, reading, speaking, mocks, lessons });
  });

  app.get("/backup/export", (c) => {
    const bundle = exportUserBackup(db);
    return c.json(bundle);
  });

  app.post("/backup/import", async (c) => {
    try {
      const raw = await c.req.json();
      const res = importUserBackup(db, raw);
      return c.json({ ok: true, restoredRows: res.restoredRows });
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : "Tệp sao lưu không hợp lệ." },
        400,
      );
    }
  });

  return app;
}
