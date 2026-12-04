import crypto from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import type { DbAdapter } from "../db/types.js";
import { exportUserBackup, importUserBackup } from "../db/backup.js";
import { UserRepository } from "../db/userRepository.js";
import { AppSyncStatusAdapter } from "../db/syncAdapter.js";
import {
  isCloudRuntime,
  readServerGeminiApiKey,
  writeServerGeminiApiKey,
} from "../ai/geminiProvider.js";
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

const ExamPreferencesSchema = z.object({
  skippedTypes: z.array(z.string().max(60)).max(60).default([]),
  diagnosticSkipped: z.boolean().default(false),
  ratioSplit: z
    .object({
      practice: z.number().int().min(40).max(90),
      fix: z.number().int().min(5).max(40),
      theory: z.number().int().min(0).max(30),
    })
    .default({ practice: 70, fix: 20, theory: 10 }),
});

export function createUserRoutes(
  db: DbAdapter,
  env: Record<string, string | undefined> = process.env,
) {
  const app = new Hono();
  const userRepo = new UserRepository(db);
  const syncAdapter = new AppSyncStatusAdapter();

  app.get("/profile", async (c) => {
    const profile = await userRepo.getProfile();
    const hasGeminiKey = Boolean(readServerGeminiApiKey(env));
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const usage = await db.queryOne<{ calls: number; costUsd: number }>(
      "SELECT COUNT(*) AS calls, COALESCE(SUM(estimated_cost_usd), 0) AS costUsd FROM ai_usage_log WHERE created_at LIKE ?",
      [`${monthPrefix}%`],
    );

    return c.json({
      profile,
      aiStatus: {
        hasServerKey: hasGeminiKey,
        liveEnabled: profile.aiLiveEnabled,
        cloudManaged: isCloudRuntime(env),
        monthlyCalls: Number(usage?.calls ?? 0),
        monthlyCostUsd: Number(usage?.costUsd ?? 0),
        monthlyBudgetUsd: profile.aiBudgetMonthlyUsd,
      },
      syncStatus: syncAdapter.getStatus(db.mode),
    });
  });

  app.patch("/profile", async (c) => {
    const body = await c.req.json();
    const parsed = ProfilePatchSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." }, 400);
    }
    const updated = await userRepo.updateProfile(parsed.data);
    return c.json({ profile: updated });
  });

  app.post("/ai-key", async (c) => {
    if (isCloudRuntime(env)) {
      return c.json(
        {
          error:
            "Trên môi trường cloud, không lưu API key vào hệ thống. Hãy đặt GEMINI_API_KEY trong Cloudflare Workers Secrets nếu muốn dùng sau này.",
        },
        400,
      );
    }
    const body = (await c.req.json()) as { apiKey?: string | null };
    if (body.apiKey === null || body.apiKey === "") {
      writeServerGeminiApiKey(null, env);
      await userRepo.updateProfile({ aiLiveEnabled: false });
      return c.json({ hasServerKey: false, liveEnabled: false });
    }
    if (typeof body.apiKey !== "string" || body.apiKey.trim().length < 15) {
      return c.json({ error: "API key không hợp lệ." }, 400);
    }
    writeServerGeminiApiKey(body.apiKey.trim(), env);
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
    await db.execute(
      "INSERT INTO listening_scores (id, band, source_note, recorded_at) VALUES (?, ?, ?, ?)",
      [id, band, String(body.sourceNote ?? "Tự luyện bên ngoài"), now],
    );
    await userRepo.updateProfile({ manualListeningBand: band });
    return c.json({ id, band, recordedAt: now });
  });

  app.get("/listening-scores", async (c) => {
    const items = await db.queryAll(
      "SELECT * FROM listening_scores ORDER BY recorded_at DESC LIMIT 30",
    );
    return c.json({ items });
  });

  app.get("/bookmarks", async (c) => {
    const items = await db.queryAll("SELECT * FROM bookmarks ORDER BY created_at DESC");
    return c.json({ items });
  });

  app.post("/bookmarks", async (c) => {
    const body = (await c.req.json()) as {
      itemId: string;
      skill: string;
      title: string;
      route: string;
    };
    const existing = await db.queryOne<{ id: string }>(
      "SELECT id FROM bookmarks WHERE item_id = ? AND skill = ?",
      [body.itemId, body.skill],
    );
    if (existing) {
      return c.json({ id: existing.id, alreadySaved: true });
    }
    const id = `bm-${crypto.randomUUID().slice(0, 8)}`;
    await db.execute(
      "INSERT INTO bookmarks (id, item_id, skill, title, route, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [id, body.itemId, body.skill, body.title, body.route, new Date().toISOString()],
    );
    return c.json({ id, alreadySaved: false });
  });

  app.delete("/bookmarks/:id", async (c) => {
    const id = c.req.param("id");
    await db.execute("DELETE FROM bookmarks WHERE id = ? OR item_id = ?", [id, id]);
    return c.json({ ok: true });
  });

  app.get("/notes", async (c) => {
    const items = await db.queryAll("SELECT * FROM personal_notes ORDER BY updated_at DESC");
    return c.json({ items });
  });

  app.post("/notes", async (c) => {
    const body = (await c.req.json()) as {
      id?: string;
      itemId?: string | null;
      title: string;
      content: string;
    };
    const id = body.id || `note-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO personal_notes (id, item_id, title, content, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      [id, body.itemId ?? null, body.title.trim() || "Ghi chú mới", body.content, now],
    );
    return c.json({ id, updatedAt: now });
  });

  app.delete("/notes/:id", async (c) => {
    await db.execute("DELETE FROM personal_notes WHERE id = ?", [c.req.param("id")]);
    return c.json({ ok: true });
  });

  app.get("/history", async (c) => {
    const [writing, reading, speaking, mocks, lessons] = await Promise.all([
      db.queryAll(
        "SELECT id, task_id, task_type, mode, word_count, updated_at FROM writing_drafts ORDER BY updated_at DESC LIMIT 25",
      ),
      db.queryAll(
        "SELECT id, passage_or_test_id, kind, mode, raw_score, total_questions, submitted, updated_at FROM reading_attempts ORDER BY updated_at DESC LIMIT 25",
      ),
      db.queryAll(
        "SELECT id, prompt_id, part, mode, duration_seconds, created_at FROM speaking_attempts ORDER BY created_at DESC LIMIT 25",
      ),
      db.queryAll(
        "SELECT id, mock_type, title, reading_band, writing_band, speaking_band, listening_manual_band, overall_estimated_band, created_at FROM mock_attempts ORDER BY created_at DESC LIMIT 25",
      ),
      db.queryAll(
        "SELECT lesson_id, skill, current_step, completed, mastery_score, attempts, last_practiced_at FROM lesson_progress ORDER BY last_practiced_at DESC LIMIT 25",
      ),
    ]);
    return c.json({ writing, reading, speaking, mocks, lessons });
  });

  app.get("/preferences", async (c) => {
    const row = await db.queryOne<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'exam_preferences'",
    );
    if (!row?.value) {
      return c.json(ExamPreferencesSchema.parse({}));
    }
    try {
      const parsed = ExamPreferencesSchema.safeParse(JSON.parse(row.value));
      return c.json(parsed.success ? parsed.data : ExamPreferencesSchema.parse({}));
    } catch {
      return c.json(ExamPreferencesSchema.parse({}));
    }
  });

  app.put("/preferences", async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const existingRow = await db.queryOne<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'exam_preferences'",
    );
    let current = ExamPreferencesSchema.parse({});
    if (existingRow?.value) {
      try {
        const prev = ExamPreferencesSchema.safeParse(JSON.parse(existingRow.value));
        if (prev.success) current = prev.data;
      } catch {
        // ignore invalid existing json
      }
    }
    const merged = ExamPreferencesSchema.safeParse({ ...current, ...(raw as Record<string, unknown>) });
    if (!merged.success) {
      return c.json({ error: merged.error.issues[0]?.message ?? "Tùy chọn không hợp lệ." }, 400);
    }
    await db.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('exam_preferences', ?)", [
      JSON.stringify(merged.data),
    ]);
    return c.json(merged.data);
  });

  app.get("/backup/export", async (c) => {
    const bundle = await exportUserBackup(db);
    return c.json(bundle);
  });

  app.post("/backup/import", async (c) => {
    try {
      const raw = await c.req.json();
      const res = await importUserBackup(db, raw);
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
