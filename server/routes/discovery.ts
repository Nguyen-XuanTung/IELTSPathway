import crypto from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import {
  CefrBandEstimateSchema,
  SupportLevelSchema,
  type CefrBandEstimate,
  type DiscoveryMasterIndex,
  type SupportLevel,
} from "../../shared/schemas/discovery.js";
import {
  recommendNextDiscoveryItems,
  type DiscoveryStateSnapshot,
} from "../../shared/domain/thinkInEnglish.js";
import type { ContentStore } from "../db/contentStore.js";
import type { DbAdapter } from "../db/types.js";
import { UserRepository } from "../db/userRepository.js";

export type DiscoveryAssetLoader = (relPath: string) => Promise<unknown | null>;

const ALLOWED_ROOT_FILES = new Set([
  "index.json",
  "search-index.json",
  "collections.json",
]);

const ALLOWED_DIRS = new Set([
  "videos",
  "stories",
  "serials",
  "world",
  "what-if",
  "phrases",
  "shadowing",
  "retell",
  "exercises",
  "visuals",
]);

const SAFE_FILENAME = /^[a-z0-9][a-z0-9_-]*\.json$/i;

const StateUpsertSchema = z.object({
  itemType: z.enum([
    "video",
    "story",
    "serial",
    "discover_world",
    "what_if",
    "phrase",
    "shadowing",
    "retell",
    "exercise",
  ]),
  itemId: z.string().min(2),
  consumeStatus: z.enum(["unseen", "in_progress", "completed"]).optional(),
  practiced: z.boolean().optional(),
  saved: z.boolean().optional(),
  revisitRequested: z.boolean().optional(),
  manualOverride: z.boolean().optional(),
  activeLevel: CefrBandEstimateSchema.optional(),
  position: z.record(z.unknown()).optional(),
  comprehensionScore: z.number().int().min(0).max(100).nullable().optional(),
});

const AnnotationCreateSchema = z.object({
  itemKey: z.string().min(3),
  level: CefrBandEstimateSchema.default("developing"),
  quoteText: z.string().min(2).max(600),
  noteText: z.string().max(1000).default(""),
  colorTag: z.enum(["amber", "emerald", "sky", "rose"]).default("amber"),
  paragraphIdx: z.number().int().min(0).default(0),
});

const CollectionCreateSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(2).max(140),
  description: z.string().max(400).default(""),
  itemKeys: z.array(z.string().min(3)).min(1).max(60),
});

const ProfilePatchSchema = z.object({
  readingSupportLevel: SupportLevelSchema.optional(),
  videoSupportLevel: SupportLevelSchema.optional(),
  speakingSupportLevel: SupportLevelSchema.optional(),
  preferredCefr: CefrBandEstimateSchema.optional(),
  preferredTopics: z.array(z.string().min(1)).max(30).optional(),
  mutedTopics: z.array(z.string().min(1)).max(30).optional(),
  readerFontScale: z.number().int().min(85).max(140).optional(),
  readerLineSpacing: z.number().min(1.4).max(2.2).optional(),
  readerTheme: z.enum(["paper", "sepia", "dark"]).optional(),
  justReadDefault: z.boolean().optional(),
  feedbackAction: z
    .enum(["easier", "harder", "more_topic", "less_topic", "simpler_explanation"])
    .optional(),
  topicKey: z.string().optional(),
});

const SaveContextCardSchema = z.object({
  phraseEn: z.string().min(2).max(200),
  originalSentenceEn: z.string().min(5).max(600),
  simpleEn: z.string().max(400).default(""),
  meaningVi: z.string().min(2).max(400),
  collocations: z.array(z.string()).max(6).default([]),
  sourceItemKey: z.string().default(""),
  mode: z.enum(["passive", "active"]).default("passive"),
});

const CEFR_ORDER: CefrBandEstimate[] = ["foundation", "developing", "independent", "advanced"];

interface DiscoveryProfileRow {
  id: string;
  reading_support_level: number;
  video_support_level: number;
  speaking_support_level: number;
  preferred_cefr: string;
  preferred_topics_json: string;
  muted_topics_json: string;
  reader_font_scale: number;
  reader_line_spacing: number;
  reader_theme: string;
  just_read_default: number;
  updated_at: string;
}

async function ensureDiscoveryProfile(db: DbAdapter) {
  const existing = await db.queryOne<DiscoveryProfileRow>(
    "SELECT * FROM discovery_profile WHERE id = 'default'",
  );
  if (existing) {
    return {
      readingSupportLevel: Number(existing.reading_support_level) as SupportLevel,
      videoSupportLevel: Number(existing.video_support_level) as SupportLevel,
      speakingSupportLevel: Number(existing.speaking_support_level) as SupportLevel,
      preferredCefr: existing.preferred_cefr as CefrBandEstimate,
      preferredTopics: JSON.parse(existing.preferred_topics_json) as string[],
      mutedTopics: JSON.parse(existing.muted_topics_json) as string[],
      readerFontScale: Number(existing.reader_font_scale),
      readerLineSpacing: Number(existing.reader_line_spacing),
      readerTheme: existing.reader_theme as "paper" | "sepia" | "dark",
      justReadDefault: Number(existing.just_read_default) === 1,
      updatedAt: existing.updated_at,
    };
  }
  const now = new Date().toISOString();
  await db.execute(
    `INSERT OR IGNORE INTO discovery_profile
     (id, reading_support_level, video_support_level, speaking_support_level, preferred_cefr,
      preferred_topics_json, muted_topics_json, reader_font_scale, reader_line_spacing, reader_theme, just_read_default, updated_at)
     VALUES ('default', 2, 2, 2, 'developing', '[]', '[]', 100, 1.75, 'paper', 0, ?)`,
    [now],
  );
  return {
    readingSupportLevel: 2 as SupportLevel,
    videoSupportLevel: 2 as SupportLevel,
    speakingSupportLevel: 2 as SupportLevel,
    preferredCefr: "developing" as CefrBandEstimate,
    preferredTopics: [] as string[],
    mutedTopics: [] as string[],
    readerFontScale: 100,
    readerLineSpacing: 1.75,
    readerTheme: "paper" as const,
    justReadDefault: false,
    updatedAt: now,
  };
}

interface StateRow {
  item_key: string;
  item_type: string;
  item_id: string;
  consume_status: "unseen" | "in_progress" | "completed";
  practiced: number;
  saved: number;
  revisit_requested: number;
  manual_override: number;
  active_level: CefrBandEstimate;
  position_json: string;
  comprehension_score: number | null;
  updated_at: string;
}

function mapStateRow(r: StateRow) {
  let position: Record<string, unknown> = {};
  try {
    position = JSON.parse(r.position_json) as Record<string, unknown>;
  } catch {
    position = {};
  }
  return {
    itemKey: r.item_key,
    itemType: r.item_type,
    itemId: r.item_id,
    consumeStatus: r.consume_status,
    practiced: Number(r.practiced) === 1,
    saved: Number(r.saved) === 1,
    revisitRequested: Number(r.revisit_requested) === 1,
    manualOverride: Number(r.manual_override) === 1,
    activeLevel: r.active_level,
    position,
    comprehensionScore: r.comprehension_score,
    updatedAt: r.updated_at,
  };
}

export function createDiscoveryRoutes(
  loader: DiscoveryAssetLoader,
  _contentRepo: ContentStore,
  db: DbAdapter,
) {
  const app = new Hono();
  const userRepo = new UserRepository(db);

  app.get("/index", async (c) => {
    const indexRaw = await loader("index.json");
    if (!indexRaw) {
      return c.json({ error: "Chưa tìm thấy dữ liệu English Discovery." }, 404);
    }
    const index = indexRaw as DiscoveryMasterIndex;
    const [profile, stateRows, collectionsRows] = await Promise.all([
      ensureDiscoveryProfile(db),
      db.queryAll<StateRow>("SELECT * FROM discovery_item_states ORDER BY updated_at DESC"),
      db.queryAll<{
        id: string;
        title: string;
        description: string;
        item_keys_json: string;
        updated_at: string;
      }>("SELECT * FROM discovery_collections ORDER BY updated_at DESC"),
    ]);

    const states = stateRows.map(mapStateRow);
    const snapshots: DiscoveryStateSnapshot[] = states.map((s) => ({
      itemKey: s.itemKey,
      consumeStatus: s.consumeStatus,
      practiced: s.practiced,
      saved: s.saved,
      revisitRequested: s.revisitRequested,
      manualOverride: s.manualOverride,
      activeLevel: s.activeLevel,
      updatedAt: s.updatedAt,
    }));

    const recs = recommendNextDiscoveryItems({
      summaries: index.summaries,
      states: snapshots,
      preferredCefr: profile.preferredCefr,
      preferredTopics: profile.preferredTopics,
      mutedTopics: profile.mutedTopics,
      limit: 12,
    });

    return c.json({
      index,
      profile,
      states,
      continueItems: recs.continueItems,
      recommended: recs.recommended,
      personalCollections: collectionsRows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        itemKeys: JSON.parse(row.item_keys_json) as string[],
        updatedAt: row.updated_at,
      })),
    });
  });

  app.get("/pack/*", async (c) => {
    const relPath = c.req.path.replace(/^\/api\/discovery\/pack\//, "");
    if (!relPath || relPath.includes("..")) {
      return c.json({ error: "Đường dẫn gói học liệu không hợp lệ." }, 400);
    }
    const parts = relPath.split("/");
    if (parts.length === 1) {
      if (!ALLOWED_ROOT_FILES.has(parts[0]!)) {
        return c.json({ error: "Không tìm thấy gói dữ liệu yêu cầu." }, 404);
      }
    } else if (parts.length === 2) {
      if (!ALLOWED_DIRS.has(parts[0]!) || !SAFE_FILENAME.test(parts[1]!)) {
        return c.json({ error: "Không tìm thấy gói dữ liệu yêu cầu." }, 404);
      }
    } else {
      return c.json({ error: "Đường dẫn gói học liệu không hợp lệ." }, 400);
    }

    const payload = await loader(relPath);
    if (!payload) {
      return c.json({ error: "Không tìm thấy file dữ liệu Discovery." }, 404);
    }
    return c.json({ file: relPath, items: payload });
  });

  app.get("/states", async (c) => {
    const rows = await db.queryAll<StateRow>(
      "SELECT * FROM discovery_item_states ORDER BY updated_at DESC",
    );
    return c.json({ items: rows.map(mapStateRow) });
  });

  app.put("/states/:itemKey", async (c) => {
    const itemKey = decodeURIComponent(c.req.param("itemKey")).trim();
    if (itemKey.length < 3) {
      return c.json({ error: "Mã nội dung không hợp lệ." }, 400);
    }
    const parsed = StateUpsertSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu trạng thái không hợp lệ." }, 400);
    }

    const existing = await db.queryOne<StateRow>(
      "SELECT * FROM discovery_item_states WHERE item_key = ?",
      [itemKey],
    );

    const incomingManual = parsed.data.manualOverride === true;
    const isExistingManual = existing ? Number(existing.manual_override) === 1 : false;

    // Respect prior manual override when a passive/auto update tries to overwrite consumeStatus
    const nextConsumeStatus =
      parsed.data.consumeStatus !== undefined
        ? incomingManual || !isExistingManual
          ? parsed.data.consumeStatus
          : existing!.consume_status
        : existing?.consume_status ?? "in_progress";

    const nextManual = incomingManual || isExistingManual ? 1 : 0;

    const nextPracticed =
      parsed.data.practiced !== undefined
        ? parsed.data.practiced
          ? 1
          : 0
        : existing?.practiced ?? 0;

    const nextSaved =
      parsed.data.saved !== undefined ? (parsed.data.saved ? 1 : 0) : existing?.saved ?? 0;

    const nextRevisit =
      parsed.data.revisitRequested !== undefined
        ? parsed.data.revisitRequested
          ? 1
          : 0
        : existing?.revisit_requested ?? 0;

    const nextLevel = parsed.data.activeLevel ?? existing?.active_level ?? "developing";
    const nextPosition =
      parsed.data.position !== undefined
        ? JSON.stringify(parsed.data.position)
        : existing?.position_json ?? "{}";
    const nextScore =
      parsed.data.comprehensionScore !== undefined
        ? parsed.data.comprehensionScore
        : existing?.comprehension_score ?? null;

    const now = new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO discovery_item_states
       (item_key, item_type, item_id, consume_status, practiced, saved, revisit_requested,
        manual_override, active_level, position_json, comprehension_score, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        itemKey,
        parsed.data.itemType,
        parsed.data.itemId,
        nextConsumeStatus,
        nextPracticed,
        nextSaved,
        nextRevisit,
        nextManual,
        nextLevel,
        nextPosition,
        nextScore,
        now,
      ],
    );

    const saved = await db.queryOne<StateRow>(
      "SELECT * FROM discovery_item_states WHERE item_key = ?",
      [itemKey],
    );
    return c.json({ item: saved ? mapStateRow(saved) : null });
  });

  app.get("/annotations/:itemKey", async (c) => {
    const itemKey = decodeURIComponent(c.req.param("itemKey")).trim();
    const rows = await db.queryAll(
      "SELECT * FROM discovery_highlights_notes WHERE item_key = ? ORDER BY paragraph_idx ASC, created_at DESC",
      [itemKey],
    );
    return c.json({ items: rows });
  });

  app.post("/annotations", async (c) => {
    const parsed = AnnotationCreateSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu ghi chú không hợp lệ." }, 400);
    }
    const id = `dnote-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await db.execute(
      `INSERT INTO discovery_highlights_notes
       (id, item_key, level, quote_text, note_text, color_tag, paragraph_idx, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        parsed.data.itemKey,
        parsed.data.level,
        parsed.data.quoteText,
        parsed.data.noteText,
        parsed.data.colorTag,
        parsed.data.paragraphIdx,
        now,
        now,
      ],
    );
    return c.json({ id, createdAt: now });
  });

  app.delete("/annotations/:id", async (c) => {
    const id = c.req.param("id");
    await db.execute("DELETE FROM discovery_highlights_notes WHERE id = ?", [id]);
    return c.json({ ok: true });
  });

  app.get("/collections", async (c) => {
    const rows = await db.queryAll<{
      id: string;
      title: string;
      description: string;
      item_keys_json: string;
      updated_at: string;
    }>("SELECT * FROM discovery_collections ORDER BY updated_at DESC");
    return c.json({
      items: rows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        itemKeys: JSON.parse(r.item_keys_json) as string[],
        updatedAt: r.updated_at,
      })),
    });
  });

  app.post("/collections", async (c) => {
    const parsed = CollectionCreateSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Bộ sưu tập không hợp lệ." }, 400);
    }
    const id = parsed.data.id ?? `dcol-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO discovery_collections (id, title, description, item_keys_json, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      [id, parsed.data.title, parsed.data.description, JSON.stringify(parsed.data.itemKeys), now],
    );
    return c.json({
      item: {
        id,
        title: parsed.data.title,
        description: parsed.data.description,
        itemKeys: parsed.data.itemKeys,
        updatedAt: now,
      },
    });
  });

  app.get("/profile", async (c) => {
    const profile = await ensureDiscoveryProfile(db);
    return c.json({ profile });
  });

  app.patch("/profile", async (c) => {
    const parsed = ProfilePatchSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Cấu hình không hợp lệ." }, 400);
    }
    const current = await ensureDiscoveryProfile(db);
    let preferredCefr = parsed.data.preferredCefr ?? current.preferredCefr;
    let preferredTopics = parsed.data.preferredTopics ?? current.preferredTopics;
    let mutedTopics = parsed.data.mutedTopics ?? current.mutedTopics;
    let readingSupportLevel = parsed.data.readingSupportLevel ?? current.readingSupportLevel;

    if (parsed.data.feedbackAction === "easier") {
      const idx = CEFR_ORDER.indexOf(preferredCefr);
      preferredCefr = CEFR_ORDER[Math.max(0, idx - 1)]!;
    } else if (parsed.data.feedbackAction === "harder") {
      const idx = CEFR_ORDER.indexOf(preferredCefr);
      preferredCefr = CEFR_ORDER[Math.min(CEFR_ORDER.length - 1, idx + 1)]!;
    } else if (parsed.data.feedbackAction === "simpler_explanation") {
      readingSupportLevel = 1;
    } else if (parsed.data.feedbackAction === "more_topic" && parsed.data.topicKey) {
      const tk = parsed.data.topicKey.toLowerCase();
      preferredTopics = [...new Set([...preferredTopics, tk])];
      mutedTopics = mutedTopics.filter((m) => m !== tk);
    } else if (parsed.data.feedbackAction === "less_topic" && parsed.data.topicKey) {
      const tk = parsed.data.topicKey.toLowerCase();
      mutedTopics = [...new Set([...mutedTopics, tk])];
      preferredTopics = preferredTopics.filter((p) => p !== tk);
    }

    const now = new Date().toISOString();
    const next = {
      readingSupportLevel,
      videoSupportLevel: parsed.data.videoSupportLevel ?? current.videoSupportLevel,
      speakingSupportLevel: parsed.data.speakingSupportLevel ?? current.speakingSupportLevel,
      preferredCefr,
      preferredTopics,
      mutedTopics,
      readerFontScale: parsed.data.readerFontScale ?? current.readerFontScale,
      readerLineSpacing: parsed.data.readerLineSpacing ?? current.readerLineSpacing,
      readerTheme: parsed.data.readerTheme ?? current.readerTheme,
      justReadDefault: parsed.data.justReadDefault ?? current.justReadDefault,
      updatedAt: now,
    };

    await db.execute(
      `INSERT OR REPLACE INTO discovery_profile
       (id, reading_support_level, video_support_level, speaking_support_level, preferred_cefr,
        preferred_topics_json, muted_topics_json, reader_font_scale, reader_line_spacing, reader_theme, just_read_default, updated_at)
       VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        next.readingSupportLevel,
        next.videoSupportLevel,
        next.speakingSupportLevel,
        next.preferredCefr,
        JSON.stringify(next.preferredTopics),
        JSON.stringify(next.mutedTopics),
        next.readerFontScale,
        next.readerLineSpacing,
        next.readerTheme,
        next.justReadDefault ? 1 : 0,
        now,
      ],
    );
    return c.json({ profile: next });
  });

  app.post("/save-context-card", async (c) => {
    const parsed = SaveContextCardSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu cụm từ không hợp lệ." }, 400);
    }

    const slug = parsed.data.phraseEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    const cardId = `ctx-${slug}-${crypto.createHash("sha1").update(parsed.data.phraseEn.toLowerCase()).digest("hex").slice(0, 6)}`;
    const now = new Date().toISOString();

    await db.execute(
      `INSERT OR REPLACE INTO discovery_context_cards
       (card_id, phrase_en, original_sentence_en, simple_en, meaning_vi, collocations_json, source_item_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cardId,
        parsed.data.phraseEn,
        parsed.data.originalSentenceEn,
        parsed.data.simpleEn,
        parsed.data.meaningVi,
        JSON.stringify(parsed.data.collocations),
        parsed.data.sourceItemKey,
        now,
      ],
    );

    const card = await userRepo.getOrCreateFsrsCard(cardId, parsed.data.mode);
    return c.json({
      cardId,
      card,
      stats: await userRepo.getFsrsStats(),
    });
  });

  return app;
}
