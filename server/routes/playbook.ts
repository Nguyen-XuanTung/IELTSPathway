import crypto from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { scheduleFsrsCard, type FsrsRating } from "../../shared/domain/fsrs.js";
import {
  analyzeWritingPromptForIdeas,
  buildOutlineFromSelectedIdeas,
} from "../../shared/domain/ideaFinder.js";
import {
  computePersonalPlaybookGuidance,
  type PlaybookItemStateRecord,
} from "../../shared/domain/playbookPersonalizer.js";
import { checkTemplateUsage } from "../../shared/domain/templateChecker.js";
import type {
  IdeaBankIndexEntry,
  IdeaBankItem,
  PlaybookDrill,
  PlaybookMasterIndex,
  PlaybookTemplate,
} from "../../shared/schemas/playbook.js";
import type { FsrsCardState } from "../../shared/schemas/user.js";
import type { Task1VisualSpec } from "../../shared/schemas/content.js";
import type { ContentStore } from "../db/contentStore.js";
import type { DbAdapter } from "../db/types.js";
import { UserRepository } from "../db/userRepository.js";

export type PlaybookAssetLoader = (relPath: string) => Promise<unknown | null>;

const ALLOWED_ROOT_FILES = new Set([
  "index.json",
  "reused-mappings.json",
  "writing-task1-templates.json",
  "writing-task1-banks.json",
  "writing-task2-templates.json",
  "speaking-part1-templates.json",
  "speaking-part2-templates.json",
  "speaking-part3-templates.json",
  "paragraph-models.json",
  "emergency-kits.json",
  "unseen-transfer.json",
]);

const ALLOWED_DIRS = new Set([
  "writing-task1-samples",
  "writing-task2-samples",
  "idea-bank",
  "speaking-part1-samples",
  "personal-stories",
  "cue-card-mappings",
  "speaking-part3-samples",
  "sentence-bank",
  "drills",
]);

const SAFE_FILENAME = /^[a-z0-9][a-z0-9_-]*\.json$/i;

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const UserTemplateBodySchema = z.object({
  id: z.string().optional(),
  baseTemplateId: z.string().nullable().optional(),
  skill: z.string().min(2),
  groupKey: z.string().min(2),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  title: z.string().min(2).max(160),
  roleTag: z.enum(["default", "fallback", "custom"]).default("custom"),
  isFavorite: z.boolean().default(false),
  sections: z
    .array(
      z.object({
        key: z.string().min(1),
        labelVi: z.string().min(1),
        purposeVi: z.string().default(""),
        templateEn: z.string().min(1),
        translationVi: z.string().default(""),
        fixedPhrases: z.array(z.string()).default([]),
      }),
    )
    .min(1),
  personalNotesVi: z.string().default(""),
  changeNote: z.string().default("Cập nhật bộ khung cá nhân"),
});

const ItemStateBodySchema = z.object({
  itemType: z.enum(["template", "sentence", "idea", "story", "cue_card", "drill"]),
  itemId: z.string().min(2),
  skill: z.string().min(2),
  groupKey: z.string().default(""),
  status: z
    .enum(["unseen", "learning", "remembered_frame", "practiced_application", "can_adapt", "needs_review"])
    .optional(),
  roleTag: z.enum(["none", "default", "fallback"]).optional(),
  isFavorite: z.boolean().optional(),
  stageReached: z.number().int().min(0).max(6).optional(),
  incrementViewed: z.boolean().optional(),
});

const PersonalStoryBodySchema = z.object({
  id: z.string().optional(),
  baseStoryId: z.string().nullable().optional(),
  category: z.string().min(2),
  title: z.string().min(2).max(160),
  summaryVi: z.string().min(2),
  slotValues: z.record(z.string()).default({}),
  oneMinuteNotes: z.array(z.string()).default([]),
  customScriptEn: z.string().default(""),
  customScriptVi: z.string().default(""),
  englishKeywords: z.array(z.string()).default([]),
  linkedCueCards: z.array(z.string()).default([]),
  isFavorite: z.boolean().default(false),
});

export function createPlaybookRoutes(
  loader: PlaybookAssetLoader,
  contentRepo: ContentStore,
  db: DbAdapter,
) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  async function loadItemStates(): Promise<PlaybookItemStateRecord[]> {
    const rows = await db.queryAll<Record<string, unknown>>(
      "SELECT * FROM playbook_item_states ORDER BY updated_at DESC",
    );
    return rows.map((r) => ({
      itemKey: String(r.item_key),
      itemType: String(r.item_type),
      itemId: String(r.item_id),
      skill: String(r.skill),
      groupKey: String(r.group_key ?? ""),
      status: String(r.status),
      roleTag: String(r.role_tag ?? "none"),
      isFavorite: Number(r.is_favorite ?? 0) === 1,
      viewedCount: Number(r.viewed_count ?? 0),
      frameRecallHits: Number(r.frame_recall_hits ?? 0),
      sentenceRecallHits: Number(r.sentence_recall_hits ?? 0),
      correctUseHits: Number(r.correct_use_hits ?? 0),
      adaptationHits: Number(r.adaptation_hits ?? 0),
      stageReached: Number(r.stage_reached ?? 0),
      dueAt: r.due_at ? String(r.due_at) : null,
    }));
  }

  app.get("/index", async (c) => {
    const [masterIndex, errors, itemStates, tplCountRow] = await Promise.all([
      loader("index.json") as Promise<PlaybookMasterIndex | null>,
      userRepo.listErrors({ resolved: false }),
      loadItemStates(),
      db.queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM playbook_user_templates"),
    ]);
    if (!masterIndex) {
      return c.json({ error: "Không tìm thấy chỉ mục Playbook." }, 404);
    }

    const guidance = computePersonalPlaybookGuidance({
      errors,
      itemStates,
      customTemplatesCount: Number(tplCountRow?.c ?? 0),
    });

    return c.json({
      index: masterIndex,
      guidance,
      states: itemStates,
    });
  });

  app.get("/pack/:file", async (c) => {
    const file = c.req.param("file");
    if (!ALLOWED_ROOT_FILES.has(file)) {
      return c.json({ error: "Gói Playbook không hợp lệ." }, 400);
    }
    const data = await loader(file);
    if (!data) return c.json({ error: `Không tìm thấy ${file}` }, 404);
    c.header("Cache-Control", "private, max-age=600");
    return c.json(data);
  });

  app.get("/pack/:dir/:file", async (c) => {
    const dir = c.req.param("dir");
    const file = c.req.param("file");
    if (!ALLOWED_DIRS.has(dir) || !SAFE_FILENAME.test(file)) {
      return c.json({ error: "Đường dẫn gói Playbook không hợp lệ." }, 400);
    }
    const data = await loader(`${dir}/${file}`);
    if (!data) return c.json({ error: `Không tìm thấy ${dir}/${file}` }, 404);
    c.header("Cache-Control", "private, max-age=600");
    return c.json(data);
  });

  app.post("/idea-finder", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { promptEn?: string };
    const promptEn = String(body.promptEn ?? "").trim();
    if (promptEn.length < 10) {
      return c.json({ error: "Vui lòng nhập đề bài tiếng Anh đầy đủ (ít nhất 10 ký tự)." }, 400);
    }
    const ideaIndex = (await loader("idea-bank/index.json")) as IdeaBankIndexEntry[] | null;
    if (!ideaIndex) {
      return c.json({ error: "Chưa nạp được chỉ mục Idea Bank." }, 500);
    }
    const analysis = analyzeWritingPromptForIdeas(promptEn, ideaIndex);

    // Load full details for top 8 matched ideas across their batches
    const batchesNeeded = [...new Set(analysis.matchedIdeas.slice(0, 8).map((m) => m.batchFile))];
    const batchMap = new Map<string, IdeaBankItem[]>();
    await Promise.all(
      batchesNeeded.map(async (bf) => {
        const items = (await loader(bf)) as IdeaBankItem[] | null;
        if (items) batchMap.set(bf, items);
      }),
    );

    const matchedIds = new Set(analysis.matchedIdeas.slice(0, 8).map((m) => m.id));
    const fullMatchedIdeas: IdeaBankItem[] = [];
    for (const items of batchMap.values()) {
      for (const it of items) {
        if (matchedIds.has(it.id)) fullMatchedIdeas.push(it);
      }
    }

    return c.json({
      analysis,
      detailedIdeas: fullMatchedIdeas,
    });
  });

  app.post("/outline-builder", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      promptEn?: string;
      stanceLabelVi?: string;
      thesisEn?: string;
      ideaIds?: string[];
      templateId?: string;
    };
    const promptEn = String(body.promptEn ?? "").trim();
    const ideaIds = Array.isArray(body.ideaIds) ? body.ideaIds : [];
    const ideaIndex = (await loader("idea-bank/index.json")) as IdeaBankIndexEntry[] | null;
    const pickedEntries = (ideaIndex ?? []).filter((e) => ideaIds.includes(e.id));
    const batches = [...new Set(pickedEntries.map((e) => e.batchFile))];
    const fullIdeas: IdeaBankItem[] = [];
    for (const bf of batches) {
      const arr = (await loader(bf)) as IdeaBankItem[] | null;
      if (arr) {
        for (const it of arr) {
          if (ideaIds.includes(it.id)) fullIdeas.push(it);
        }
      }
    }

    let tpl: PlaybookTemplate | null = null;
    if (body.templateId) {
      const wt2 = (await loader("writing-task2-templates.json")) as PlaybookTemplate[] | null;
      tpl = wt2?.find((t) => t.id === body.templateId) ?? null;
    }

    const outline = buildOutlineFromSelectedIdeas({
      promptEn,
      stanceLabelVi: body.stanceLabelVi?.trim() || "Quan điểm cá nhân rõ ràng",
      thesisEn: body.thesisEn?.trim() || "In my view, this issue requires a balanced practical approach.",
      selectedIdeas: fullIdeas,
      template: tpl,
    });

    return c.json({ outline });
  });

  app.post("/check-usage", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      taskType: "writing_task_1" | "writing_task_2" | "speaking_part_1" | "speaking_part_2" | "speaking_part_3";
      promptEn: string;
      userText: string;
      selectedGroupKey?: string;
      visualSpec?: Task1VisualSpec;
      cueBulletsEn?: string[];
      taskId?: string;
      templateId?: string;
      stage?: number;
      supportMode?: "guided_playbook" | "independent" | "unseen_exam";
      saveAttempt?: boolean;
    };

    const report = checkTemplateUsage({
      taskType: body.taskType,
      promptEn: body.promptEn ?? "",
      userText: body.userText ?? "",
      selectedGroupKey: body.selectedGroupKey,
      visualSpec: body.visualSpec,
      cueBulletsEn: body.cueBulletsEn,
    });

    if (body.saveAttempt) {
      const id = `pba-${crypto.randomUUID().slice(0, 8)}`;
      const passed = report.ruleBasedErrors.filter((e) => e.severity === "high").length === 0 ? 1 : 0;
      await db.execute(
        `INSERT INTO playbook_practice_attempts
         (id, target_type, target_id, template_id, stage, support_mode, user_output, diagnostics_json, passed, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          body.taskType,
          body.taskId ?? "custom",
          body.templateId ?? null,
          body.stage ?? 3,
          body.supportMode ?? "guided_playbook",
          body.userText ?? "",
          JSON.stringify(report),
          passed,
          new Date().toISOString(),
        ],
      );

      for (const err of report.ruleBasedErrors.slice(0, 2)) {
        if (err.severity === "high") {
          await userRepo.addOrIncrementError({
            originalText: err.userSentence.slice(0, 180) || err.specificErrorVi,
            category:
              err.category === "missing_overview" ||
              err.category === "off_topic" ||
              err.category === "mechanical_linkers" ||
              err.category === "tense_error" ||
              err.category === "countable_uncountable"
                ? (err.category as "missing_overview")
                : "other",
            correction: err.fixedSentenceEn,
            explanationVi: `${err.specificErrorVi} ${err.reasonVi}`,
            context: `Playbook ${body.taskType} (${body.taskId ?? "custom"})`,
            skill: body.taskType,
            severity: err.severity,
          });
        }
      }
    }

    return c.json({ report });
  });

  // Personal Template Editor + Versioning
  app.get("/user-templates", async (c) => {
    const rows = await db.queryAll<Record<string, unknown>>(
      "SELECT * FROM playbook_user_templates ORDER BY updated_at DESC",
    );
    return c.json({
      items: rows.map((r) => ({
        id: String(r.id),
        baseTemplateId: r.base_template_id ? String(r.base_template_id) : null,
        skill: String(r.skill),
        groupKey: String(r.group_key),
        level: Number(r.level) as 1 | 2 | 3,
        title: String(r.title),
        roleTag: String(r.role_tag),
        isFavorite: Number(r.is_favorite) === 1,
        sections: JSON.parse(String(r.sections_json || "[]")),
        personalNotesVi: String(r.personal_notes_vi ?? ""),
        currentVersion: Number(r.current_version ?? 1),
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      })),
    });
  });

  app.post("/user-templates", async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const parsed = UserTemplateBodySchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu khung không hợp lệ." }, 400);
    }
    const d = parsed.data;
    const now = new Date().toISOString();
    const id = d.id || `utpl-${crypto.randomUUID().slice(0, 8)}`;

    if (d.roleTag === "default") {
      await db.execute(
        "UPDATE playbook_user_templates SET role_tag = 'custom' WHERE skill = ? AND group_key = ? AND role_tag = 'default'",
        [d.skill, d.groupKey],
      );
    }

    const existing = await db.queryOne<{ current_version: number; created_at: string }>(
      "SELECT current_version, created_at FROM playbook_user_templates WHERE id = ?",
      [id],
    );
    const nextVersion = existing ? Number(existing.current_version) + 1 : 1;
    const createdAt = existing?.created_at ?? now;

    await db.execute(
      `INSERT OR REPLACE INTO playbook_user_templates
       (id, base_template_id, skill, group_key, level, title, role_tag, is_favorite, sections_json, personal_notes_vi, current_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        d.baseTemplateId ?? null,
        d.skill,
        d.groupKey,
        d.level,
        d.title,
        d.roleTag,
        d.isFavorite ? 1 : 0,
        JSON.stringify(d.sections),
        d.personalNotesVi,
        nextVersion,
        createdAt,
        now,
      ],
    );

    const snapshot = {
      title: d.title,
      level: d.level,
      roleTag: d.roleTag,
      isFavorite: d.isFavorite,
      sections: d.sections,
      personalNotesVi: d.personalNotesVi,
    };
    await db.execute(
      `INSERT INTO playbook_template_versions
       (id, user_template_id, version_number, snapshot_json, change_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [`utplv-${crypto.randomUUID().slice(0, 8)}`, id, nextVersion, JSON.stringify(snapshot), d.changeNote, now],
    );

    return c.json({ id, currentVersion: nextVersion, updatedAt: now });
  });

  app.put("/user-templates/:id", async (c) => {
    const id = c.req.param("id");
    const raw = await c.req.json().catch(() => ({}));
    const parsed = UserTemplateBodySchema.safeParse({ ...(raw as Record<string, unknown>), id });
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu khung không hợp lệ." }, 400);
    }
    const existing = await db.queryOne<{ current_version: number; created_at: string }>(
      "SELECT current_version, created_at FROM playbook_user_templates WHERE id = ?",
      [id],
    );
    if (!existing) return c.json({ error: "Không tìm thấy khung cá nhân." }, 404);

    const d = parsed.data;
    const now = new Date().toISOString();
    const nextVersion = Number(existing.current_version) + 1;

    if (d.roleTag === "default") {
      await db.execute(
        "UPDATE playbook_user_templates SET role_tag = 'custom' WHERE skill = ? AND group_key = ? AND role_tag = 'default' AND id != ?",
        [d.skill, d.groupKey, id],
      );
    }

    await db.execute(
      `UPDATE playbook_user_templates
       SET title = ?, level = ?, role_tag = ?, is_favorite = ?, sections_json = ?, personal_notes_vi = ?, current_version = ?, updated_at = ?
       WHERE id = ?`,
      [
        d.title,
        d.level,
        d.roleTag,
        d.isFavorite ? 1 : 0,
        JSON.stringify(d.sections),
        d.personalNotesVi,
        nextVersion,
        now,
        id,
      ],
    );

    const snapshot = {
      title: d.title,
      level: d.level,
      roleTag: d.roleTag,
      isFavorite: d.isFavorite,
      sections: d.sections,
      personalNotesVi: d.personalNotesVi,
    };
    await db.execute(
      `INSERT INTO playbook_template_versions
       (id, user_template_id, version_number, snapshot_json, change_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [`utplv-${crypto.randomUUID().slice(0, 8)}`, id, nextVersion, JSON.stringify(snapshot), d.changeNote, now],
    );

    return c.json({ id, currentVersion: nextVersion, updatedAt: now });
  });

  app.get("/user-templates/:id/versions", async (c) => {
    const id = c.req.param("id");
    const rows = await db.queryAll<Record<string, unknown>>(
      "SELECT * FROM playbook_template_versions WHERE user_template_id = ? ORDER BY version_number DESC",
      [id],
    );
    return c.json({
      versions: rows.map((r) => ({
        id: String(r.id),
        versionNumber: Number(r.version_number),
        snapshot: JSON.parse(String(r.snapshot_json)),
        changeNote: String(r.change_note ?? ""),
        createdAt: String(r.created_at),
      })),
    });
  });

  app.post("/user-templates/:id/restore", async (c) => {
    const id = c.req.param("id");
    const body = (await c.req.json().catch(() => ({}))) as { versionNumber?: number };
    const [tpl, verRow] = await Promise.all([
      db.queryOne<Record<string, unknown>>("SELECT * FROM playbook_user_templates WHERE id = ?", [id]),
      db.queryOne<Record<string, unknown>>(
        "SELECT * FROM playbook_template_versions WHERE user_template_id = ? AND version_number = ?",
        [id, Number(body.versionNumber ?? 1)],
      ),
    ]);
    if (!tpl || !verRow) {
      return c.json({ error: "Không tìm thấy phiên bản khung cần khôi phục." }, 404);
    }

    const snap = JSON.parse(String(verRow.snapshot_json)) as {
      title: string;
      level: number;
      roleTag: string;
      isFavorite: boolean;
      sections: unknown[];
      personalNotesVi: string;
    };
    const nextVersion = Number(tpl.current_version) + 1;
    const now = new Date().toISOString();

    await db.execute(
      `UPDATE playbook_user_templates
       SET title = ?, level = ?, role_tag = ?, is_favorite = ?, sections_json = ?, personal_notes_vi = ?, current_version = ?, updated_at = ?
       WHERE id = ?`,
      [
        snap.title,
        snap.level ?? 2,
        snap.roleTag ?? "custom",
        snap.isFavorite ? 1 : 0,
        JSON.stringify(snap.sections ?? []),
        snap.personalNotesVi ?? "",
        nextVersion,
        now,
        id,
      ],
    );
    await db.execute(
      `INSERT INTO playbook_template_versions
       (id, user_template_id, version_number, snapshot_json, change_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        `utplv-${crypto.randomUUID().slice(0, 8)}`,
        id,
        nextVersion,
        JSON.stringify(snap),
        `Khôi phục từ v${body.versionNumber}`,
        now,
      ],
    );

    return c.json({ ok: true, id, currentVersion: nextVersion, restoredFrom: body.versionNumber });
  });

  app.delete("/user-templates/:id", async (c) => {
    const id = c.req.param("id");
    await db.batchExecute([
      { sql: "DELETE FROM playbook_template_versions WHERE user_template_id = ?", params: [id] },
      { sql: "DELETE FROM playbook_user_templates WHERE id = ?", params: [id] },
    ]);
    return c.json({ ok: true });
  });

  // Learning Status, Favorites & Default/Fallback Selection
  app.get("/item-states", async (c) => {
    const states = await loadItemStates();
    return c.json({ items: states });
  });

  app.post("/item-state", async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const parsed = ItemStateBodySchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Trạng thái không hợp lệ." }, 400);
    }
    const d = parsed.data;
    const itemKey = `${d.itemType}:${d.itemId}`;
    const now = new Date().toISOString();

    if (d.roleTag === "default" && d.groupKey) {
      await db.execute(
        "UPDATE playbook_item_states SET role_tag = 'none' WHERE item_type = ? AND skill = ? AND group_key = ? AND role_tag = 'default' AND item_key != ?",
        [d.itemType, d.skill, d.groupKey, itemKey],
      );
    }

    const existing = await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM playbook_item_states WHERE item_key = ?",
      [itemKey],
    );

    const status = d.status ?? (existing ? String(existing.status) : "learning");
    const roleTag = d.roleTag ?? (existing ? String(existing.role_tag) : "none");
    const isFav = d.isFavorite !== undefined ? (d.isFavorite ? 1 : 0) : Number(existing?.is_favorite ?? 0);
    const viewed = Number(existing?.viewed_count ?? 0) + (d.incrementViewed ? 1 : 0);
    const stageReached = Math.max(Number(existing?.stage_reached ?? 0), d.stageReached ?? 0);
    const dueAt = existing?.due_at ? String(existing.due_at) : now;

    await db.execute(
      `INSERT OR REPLACE INTO playbook_item_states
       (item_key, item_type, item_id, skill, group_key, status, role_tag, is_favorite, viewed_count,
        frame_recall_hits, sentence_recall_hits, correct_use_hits, adaptation_hits, stage_reached,
        stability, difficulty, scheduled_days, reps, lapses, fsrs_state, last_review_at, due_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        itemKey,
        d.itemType,
        d.itemId,
        d.skill,
        d.groupKey,
        status,
        roleTag,
        isFav,
        viewed,
        Number(existing?.frame_recall_hits ?? 0),
        Number(existing?.sentence_recall_hits ?? 0),
        Number(existing?.correct_use_hits ?? 0),
        Number(existing?.adaptation_hits ?? 0),
        stageReached,
        Number(existing?.stability ?? 0),
        Number(existing?.difficulty ?? 5),
        Number(existing?.scheduled_days ?? 0),
        Number(existing?.reps ?? 0),
        Number(existing?.lapses ?? 0),
        String(existing?.fsrs_state ?? "new"),
        existing?.last_review_at ? String(existing.last_review_at) : null,
        dueAt,
        now,
      ],
    );

    return c.json({
      itemKey,
      status,
      roleTag,
      isFavorite: isFav === 1,
      stageReached,
      updatedAt: now,
    });
  });

  // Memory Mode (5 / 10 / 15 min) integrated with FSRS-4.5
  app.get("/memory-queue", async (c) => {
    const minutes = Number(c.req.query("minutes") ?? 5);
    const skillFilter = c.req.query("skill") ?? "all";
    const cap = minutes >= 15 ? 14 : minutes >= 10 ? 9 : 5;
    const nowIso = new Date().toISOString();

    const master = (await loader("index.json")) as PlaybookMasterIndex | null;
    const drillBatches = master?.drillBatches ?? ["drills/batch-01.json"];
    const pool: PlaybookDrill[] = [];
    for (const rel of drillBatches.slice(0, 3)) {
      const arr = (await loader(rel)) as PlaybookDrill[] | null;
      if (arr) pool.push(...arr);
    }

    const filteredPool =
      skillFilter !== "all" ? pool.filter((d) => d.skill === skillFilter) : pool;

    const states = await loadItemStates();
    const stateMap = new Map(states.map((s) => [s.itemId, s]));

    const dueFirst = filteredPool
      .filter((d) => {
        const st = stateMap.get(d.id);
        return !st || !st.dueAt || st.dueAt <= nowIso;
      })
      .slice(0, cap);

    return c.json({
      minutes,
      cap,
      items: dueFirst.map((d) => ({
        ...d,
        state: stateMap.get(d.id) ?? null,
      })),
    });
  });

  app.post("/memory-review", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      drillId: string;
      drillType: string;
      skill: string;
      groupKey: string;
      passed: boolean;
      rating?: FsrsRating;
    };
    if (!body.drillId) return c.json({ error: "Thiếu mã bài luyện." }, 400);

    const itemKey = `drill:${body.drillId}`;
    const existing = await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM playbook_item_states WHERE item_key = ?",
      [itemKey],
    );

    const card: FsrsCardState = {
      cardKey: itemKey,
      vocabId: body.drillId,
      mode: "active",
      stability: Number(existing?.stability ?? 0),
      difficulty: Number(existing?.difficulty ?? 5),
      elapsedDays: 0,
      scheduledDays: Number(existing?.scheduled_days ?? 0),
      reps: Number(existing?.reps ?? 0),
      lapses: Number(existing?.lapses ?? 0),
      state: (existing?.fsrs_state ? String(existing.fsrs_state) : "new") as FsrsCardState["state"],
      lastReviewAt: existing?.last_review_at ? String(existing.last_review_at) : null,
      dueAt: existing?.due_at ? String(existing.due_at) : new Date().toISOString(),
    };

    const rawRating = Number(body.rating);
    const rating: FsrsRating =
      rawRating === 1 || rawRating === 2 || rawRating === 3 || rawRating === 4
        ? rawRating
        : body.passed
          ? 3
          : 1;
    const next = scheduleFsrsCard(card, rating);
    const now = new Date().toISOString();

    const frameHits = Number(existing?.frame_recall_hits ?? 0) + (body.passed ? 1 : 0);
    const sentHits =
      Number(existing?.sentence_recall_hits ?? 0) +
      (body.passed && (body.drillType === "vi_to_frame_en" || body.drillType === "keyword_to_sentence") ? 1 : 0);
    const correctHits = Number(existing?.correct_use_hits ?? 0) + (body.passed ? 1 : 0);
    const adaptHits =
      Number(existing?.adaptation_hits ?? 0) +
      (body.passed && (body.drillType === "slot_substitution" || body.drillType === "paraphrase_reframe") ? 1 : 0);

    const nextStatus = !body.passed
      ? "needs_review"
      : adaptHits >= 1
        ? "can_adapt"
        : correctHits >= 2
          ? "remembered_frame"
          : "learning";

    await db.execute(
      `INSERT OR REPLACE INTO playbook_item_states
       (item_key, item_type, item_id, skill, group_key, status, role_tag, is_favorite, viewed_count,
        frame_recall_hits, sentence_recall_hits, correct_use_hits, adaptation_hits, stage_reached,
        stability, difficulty, scheduled_days, reps, lapses, fsrs_state, last_review_at, due_at, updated_at)
       VALUES (?, 'drill', ?, ?, ?, ?, 'none', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        itemKey,
        body.drillId,
        body.skill || "writing_task_2",
        body.groupKey || "",
        nextStatus,
        Number(existing?.is_favorite ?? 0),
        Number(existing?.viewed_count ?? 0) + 1,
        frameHits,
        sentHits,
        correctHits,
        adaptHits,
        Math.max(Number(existing?.stage_reached ?? 0), body.passed ? 2 : 1),
        next.stability,
        next.difficulty,
        next.scheduledDays,
        next.reps,
        next.lapses,
        next.state,
        next.lastReviewAt,
        next.dueAt,
        now,
      ],
    );

    return c.json({
      itemKey,
      status: nextStatus,
      scheduledDays: next.scheduledDays,
      nextDueAt: next.dueAt,
      reps: next.reps,
    });
  });

  // Personal Story Bank (unified with speaking_stories)
  app.get("/personal-stories", async (c) => {
    const [pbStories, legacyStories] = await Promise.all([
      db.queryAll<Record<string, unknown>>(
        "SELECT * FROM playbook_personal_stories ORDER BY updated_at DESC",
      ),
      db.queryAll<Record<string, unknown>>(
        "SELECT * FROM speaking_stories ORDER BY updated_at DESC",
      ),
    ]);

    return c.json({
      items: pbStories.map((r) => ({
        id: String(r.id),
        baseStoryId: r.base_story_id ? String(r.base_story_id) : null,
        category: String(r.category),
        title: String(r.title),
        summaryVi: String(r.summary_vi),
        slotValues: JSON.parse(String(r.slot_values_json || "{}")),
        oneMinuteNotes: JSON.parse(String(r.one_minute_notes_json || "[]")),
        customScriptEn: String(r.custom_script_en ?? ""),
        customScriptVi: String(r.custom_script_vi ?? ""),
        englishKeywords: JSON.parse(String(r.english_keywords_json || "[]")),
        linkedCueCards: JSON.parse(String(r.linked_cue_cards_json || "[]")),
        isFavorite: Number(r.is_favorite ?? 0) === 1,
        updatedAt: String(r.updated_at),
      })),
      legacyStories: legacyStories.map((r) => ({
        id: String(r.id),
        category: String(r.category),
        title: String(r.title),
        storyNotesVi: String(r.story_notes_vi),
        englishKeywords: JSON.parse(String(r.english_keywords_json || "[]")),
        linkedCueCards: JSON.parse(String(r.linked_cue_cards_json || "[]")),
        updatedAt: String(r.updated_at),
      })),
    });
  });

  app.post("/personal-stories", async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const parsed = PersonalStoryBodySchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu câu chuyện không hợp lệ." }, 400);
    }
    const d = parsed.data;
    const id = d.id || `pstory-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    await db.execute(
      `INSERT OR REPLACE INTO playbook_personal_stories
       (id, base_story_id, category, title, summary_vi, slot_values_json, one_minute_notes_json,
        custom_script_en, custom_script_vi, english_keywords_json, linked_cue_cards_json, is_favorite, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        d.baseStoryId ?? null,
        d.category,
        d.title,
        d.summaryVi,
        JSON.stringify(d.slotValues),
        JSON.stringify(d.oneMinuteNotes),
        d.customScriptEn,
        d.customScriptVi,
        JSON.stringify(d.englishKeywords),
        JSON.stringify(d.linkedCueCards),
        d.isFavorite ? 1 : 0,
        now,
      ],
    );

    return c.json({ id, updatedAt: now });
  });

  app.delete("/personal-stories/:id", async (c) => {
    await db.execute("DELETE FROM playbook_personal_stories WHERE id = ?", [c.req.param("id")]);
    return c.json({ ok: true });
  });

  // Concise Personal Quick-Review Handbook HTML / PDF (ONLY selected/pinned items + top errors)
  async function buildPersonalHandbookHtml(mode: string): Promise<string> {
    const [userTpls, userStories, states, activeErrors] = await Promise.all([
      db.queryAll<Record<string, unknown>>(
        "SELECT * FROM playbook_user_templates ORDER BY updated_at DESC LIMIT 12",
      ),
      db.queryAll<Record<string, unknown>>(
        "SELECT * FROM playbook_personal_stories ORDER BY updated_at DESC LIMIT 8",
      ),
      loadItemStates(),
      userRepo.listErrors({ resolved: false }),
    ]);

    const selectedStates = states.filter((s) => s.roleTag !== "none" || s.isFavorite);
    const [wt1Tpls, wt2Tpls] = await Promise.all([
      loader("writing-task1-templates.json") as Promise<PlaybookTemplate[] | null>,
      loader("writing-task2-templates.json") as Promise<PlaybookTemplate[] | null>,
    ]);
    const allSysTpls = [...(wt1Tpls ?? []), ...(wt2Tpls ?? [])];
    const selectedIds = new Set(
      selectedStates.filter((s) => s.itemType === "template").map((s) => s.itemId),
    );
    const chosenSysTpls =
      selectedIds.size > 0
        ? allSysTpls.filter((t) => selectedIds.has(t.id)).slice(0, 8)
        : allSysTpls.filter((t) => t.isRecommendedDefault).slice(0, 4);

    const maxErrors = mode === "5m" ? 3 : 6;

    return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<title>My IELTS Playbook - Cẩm nang ôn nhanh</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #1c1f22; font-size: 11.5px; line-height: 1.5; }
  h1 { font-size: 18px; color: #274C3D; margin: 0 0 4px 0; }
  h2 { font-size: 13.5px; color: #213A56; margin: 14px 0 6px 0; border-bottom: 1px solid #ddd7ca; padding-bottom: 3px; }
  .meta { font-size: 10.5px; color: #555c65; margin-bottom: 12px; }
  .box { border: 1px solid #ddd7ca; border-radius: 4px; padding: 8px 10px; margin-bottom: 8px; page-break-inside: avoid; }
  .en { font-family: Georgia, serif; }
  .vi { color: #4b525a; font-size: 11px; margin-top: 2px; }
  ul { margin: 4px 0; padding-left: 18px; }
</style>
</head>
<body>
  <h1>My IELTS Playbook - Cẩm nang ôn nhanh (${escHtml(mode)})</h1>
  <div class="meta">Chỉ tổng hợp khung bạn đã chọn, câu chuyện cá nhân và lỗi hay lặp (không in toàn bộ kho). Ngày xuất: ${new Date().toISOString().slice(0, 10)}</div>

  <h2>1. Khung Writing cá nhân (${userTpls.length + chosenSysTpls.length} khung)</h2>
  ${userTpls
    .map((u) => {
      const secs = JSON.parse(String(u.sections_json || "[]")) as Array<{
        labelVi: string;
        templateEn: string;
      }>;
      return `<div class="box"><strong>${escHtml(String(u.title))}</strong> (${escHtml(String(u.role_tag))})<ul>${secs
        .map((s) => `<li><strong>${escHtml(s.labelVi)}:</strong> <span class="en">${escHtml(s.templateEn)}</span></li>`)
        .join("")}</ul></div>`;
    })
    .join("")}
  ${chosenSysTpls
    .map(
      (t) => `<div class="box"><strong>${escHtml(t.groupTitleVi)} (${escHtml(t.levelLabelVi)})</strong><div class="en">${escHtml(t.fullTemplateEn)}</div><div class="vi">${escHtml(t.fullTranslationVi)}</div></div>`,
    )
    .join("")}

  <h2>2. Câu chuyện Speaking Part 2 của tôi (${userStories.length})</h2>
  ${
    userStories.length === 0
      ? `<div class="box">Bạn chưa lưu câu chuyện cá nhân hóa nào. Hãy mở mục Câu chuyện của tôi trong Playbook để điền chi tiết thật.</div>`
      : userStories
          .map(
            (st) =>
              `<div class="box"><strong>${escHtml(String(st.title))}</strong><div class="vi">${escHtml(String(st.summary_vi))}</div><div>Từ khóa: ${escHtml((JSON.parse(String(st.english_keywords_json || "[]")) as string[]).join(", "))}</div></div>`,
          )
          .join("")
  }

  <h2>3. Lỗi cá nhân cần tránh trước khi nộp bài</h2>
  ${
    activeErrors.length === 0
      ? `<div class="box">Chưa có lỗi tồn đọng. Vẫn luôn rà lại: đủ yêu cầu đề bài, nhất quán quan điểm, Overview Task 1 và thì động từ.</div>`
      : activeErrors
          .slice(0, maxErrors)
          .map(
            (e) =>
              `<div class="box"><span style="color:#a33327">${escHtml(e.originalText)}</span> -> <span style="color:#2a5e46"><strong>${escHtml(e.correction)}</strong></span><div class="vi">${escHtml(e.explanationVi)}</div></div>`,
          )
          .join("")
  }

  <h2>4. Danh sách kiểm tra 3 phút cuối</h2>
  <div class="box">
    <ul>
      <li>Task 1: Đã có Overview rõ (không nhồi số liệu)? Đơn vị, thì và đối tượng đo đúng chưa?</li>
      <li>Task 2: Trả lời đủ mọi câu hỏi trong đề chưa? Mở bài và Kết bài cùng một lập trường chưa?</li>
      <li>Ngữ pháp: Kiểm tra a/an/the, số ít/nhiều, chia động từ theo chủ ngữ, bỏ 'although ... but'.</li>
    </ul>
  </div>
</body>
</html>`;
  }

  app.post("/handbook-preview", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { mode?: string };
    const html = await buildPersonalHandbookHtml(body.mode ?? "exam_eve");
    return c.html(html);
  });

  app.post("/handbook-pdf", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { mode?: string };
    const html = await buildPersonalHandbookHtml(body.mode ?? "exam_eve");
    try {
      const isNodeRuntime = typeof process !== "undefined" && Boolean(process.versions?.node);
      if (!isNodeRuntime) throw new Error("No Chromium on edge worker");
      const playwrightPkg = "@playwright/" + "test";
      const { chromium } = (await import(/* @vite-ignore */ playwrightPkg)) as typeof import("@playwright/test");
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "load" });
        const pdfBuffer = await page.pdf({
          format: "A4",
          printBackground: true,
          margin: { top: "14mm", right: "14mm", bottom: "14mm", left: "14mm" },
        });
        return new Response(new Uint8Array(pdfBuffer), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="my-ielts-playbook.pdf"`,
          },
        });
      } finally {
        await browser.close();
      }
    } catch {
      return c.json(
        {
          error:
            "Trên máy chủ cloud không chạy Chromium trực tiếp. Hãy dùng nút Xem trước cẩm nang rồi nhấn In / Lưu PDF trên trình duyệt.",
        },
        503,
      );
    }
  });

  // Unused param lint guard if contentRepo needed for prompt title enrichment
  void contentRepo;

  return app;
}
