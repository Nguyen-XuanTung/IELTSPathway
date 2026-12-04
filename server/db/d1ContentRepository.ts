import type { D1Database } from "@cloudflare/workers-types";
import type { DiagnosticPack, MicroExercise, UnseenReadinessPack, VocabEntry } from "../../shared/schemas/content.js";
import type { VisualSpeakingScenario, VocabVisualSpec, WritingTask2IdeaMap } from "../../shared/schemas/visuals.js";
import {
  SKILL_TO_COLLECTION,
  type ContentArrayCollections,
  type ContentCollectionKey,
  type ContentSearchHit,
  type ContentStore,
  type GrammarSummary,
  type ReadingPassageSummary,
  type WritingTask1Summary,
  type WritingTask2Summary,
} from "./contentStore.js";

export class D1ContentRepository implements ContentStore {
  private metaCache = new Map<string, unknown>();

  constructor(private db: D1Database) {}

  private async getMetaJson<T>(key: string, fallback: T): Promise<T> {
    if (this.metaCache.has(key)) {
      return this.metaCache.get(key) as T;
    }
    const row = await this.db
      .prepare("SELECT value_json FROM content_meta WHERE key = ?")
      .bind(key)
      .first<{ value_json: string }>();
    if (!row) return fallback;
    const parsed = JSON.parse(row.value_json) as T;
    this.metaCache.set(key, parsed);
    return parsed;
  }

  async getCounts(): Promise<Record<string, number>> {
    return this.getMetaJson<Record<string, number>>("counts", {});
  }

  async getCollection<K extends ContentCollectionKey>(
    key: K,
  ): Promise<ContentArrayCollections[K]> {
    const cacheKey = `col:${key}`;
    if (this.metaCache.has(cacheKey)) {
      return this.metaCache.get(cacheKey) as ContentArrayCollections[K];
    }
    const res = await this.db
      .prepare(
        "SELECT data_json FROM content_items WHERE collection = ? ORDER BY sort_order ASC, item_id ASC",
      )
      .bind(key)
      .all<{ data_json: string }>();

    const parsed = res.results.map((r) => JSON.parse(r.data_json)) as ContentArrayCollections[K];
    if (res.results.length <= 250) {
      this.metaCache.set(cacheKey, parsed);
    }
    return parsed;
  }

  async getDiagnostic(): Promise<DiagnosticPack | null> {
    return this.getMetaJson<DiagnosticPack | null>("diagnostic", null);
  }

  async getUnseenReadiness(): Promise<UnseenReadinessPack | null> {
    return this.getMetaJson<UnseenReadinessPack | null>("unseenReadiness", null);
  }

  async getById(skill: string, id: string): Promise<unknown> {
    const col = SKILL_TO_COLLECTION[skill];
    if (!col) return null;

    const cachedCol = this.metaCache.get(`col:${col}`) as Array<{ id?: string }> | undefined;
    if (cachedCol) {
      return cachedCol.find((item) => item.id === id) ?? null;
    }

    const row = await this.db
      .prepare("SELECT data_json FROM content_items WHERE collection = ? AND item_id = ?")
      .bind(col, id)
      .first<{ data_json: string }>();
    return row ? (JSON.parse(row.data_json) as unknown) : null;
  }

  async getIdeaMapByTask2Id(task2Id: string): Promise<WritingTask2IdeaMap | null> {
    const row = await this.db
      .prepare(
        "SELECT data_json FROM content_items WHERE collection = 'wt2IdeaMaps' AND extra_key = ? LIMIT 1",
      )
      .bind(task2Id)
      .first<{ data_json: string }>();
    return row ? (JSON.parse(row.data_json) as WritingTask2IdeaMap) : null;
  }

  async getGrammarSummaries(): Promise<GrammarSummary[]> {
    return this.getMetaJson<GrammarSummary[]>("summary:grammar", []);
  }

  async getWritingTask1Summaries(): Promise<WritingTask1Summary[]> {
    return this.getMetaJson<WritingTask1Summary[]>("summary:writingTask1", []);
  }

  async getWritingTask2Summaries(): Promise<WritingTask2Summary[]> {
    return this.getMetaJson<WritingTask2Summary[]>("summary:writingTask2", []);
  }

  async getReadingPassageSummaries(): Promise<ReadingPassageSummary[]> {
    return this.getMetaJson<ReadingPassageSummary[]>("summary:readingPassages", []);
  }

  async queryVocabulary(opts: {
    topic?: string;
    register?: string;
    difficulty?: string;
    q?: string;
    page: number;
    limit: number;
  }): Promise<{ total: number; items: VocabEntry[] }> {
    const clauses: string[] = ["collection = 'vocabulary'"];
    const params: (string | number)[] = [];

    if (opts.topic && opts.topic !== "all") {
      clauses.push("topic = ?");
      params.push(opts.topic);
    }
    if (opts.register && opts.register !== "all") {
      clauses.push("sub_type = ?");
      params.push(opts.register);
    }
    if (opts.difficulty && opts.difficulty !== "all") {
      clauses.push("difficulty = ?");
      params.push(opts.difficulty);
    }
    const q = opts.q?.trim().toLowerCase();
    if (q) {
      clauses.push("search_text LIKE ?");
      params.push(`%${q}%`);
    }

    const whereSql = clauses.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRow, rowsRes] = await Promise.all([
      this.db
        .prepare(`SELECT COUNT(*) AS cnt FROM content_items WHERE ${whereSql}`)
        .bind(...params)
        .first<{ cnt: number }>(),
      this.db
        .prepare(
          `SELECT data_json FROM content_items WHERE ${whereSql} ORDER BY sort_order ASC, item_id ASC LIMIT ? OFFSET ?`,
        )
        .bind(...params, opts.limit, offset)
        .all<{ data_json: string }>(),
    ]);

    return {
      total: Number(countRow?.cnt ?? 0),
      items: rowsRes.results.map((r) => JSON.parse(r.data_json) as VocabEntry),
    };
  }

  async queryExercises(opts: {
    targetSkill?: string;
    difficulty?: string;
    topic?: string;
    errorCategory?: string;
    page: number;
    limit: number;
  }): Promise<{ total: number; items: MicroExercise[] }> {
    const clauses: string[] = ["collection = 'exercises'"];
    const params: (string | number)[] = [];

    if (opts.targetSkill && opts.targetSkill !== "all") {
      clauses.push("sub_type = ?");
      params.push(opts.targetSkill);
    }
    if (opts.difficulty && opts.difficulty !== "all") {
      clauses.push("difficulty = ?");
      params.push(opts.difficulty);
    }
    if (opts.topic && opts.topic !== "all") {
      clauses.push("topic = ?");
      params.push(opts.topic);
    }
    if (opts.errorCategory && opts.errorCategory !== "all") {
      clauses.push("extra_key = ?");
      params.push(opts.errorCategory);
    }

    const whereSql = clauses.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRow, rowsRes] = await Promise.all([
      this.db
        .prepare(`SELECT COUNT(*) AS cnt FROM content_items WHERE ${whereSql}`)
        .bind(...params)
        .first<{ cnt: number }>(),
      this.db
        .prepare(
          `SELECT data_json FROM content_items WHERE ${whereSql} ORDER BY sort_order ASC, item_id ASC LIMIT ? OFFSET ?`,
        )
        .bind(...params, opts.limit, offset)
        .all<{ data_json: string }>(),
    ]);

    return {
      total: Number(countRow?.cnt ?? 0),
      items: rowsRes.results.map((r) => JSON.parse(r.data_json) as MicroExercise),
    };
  }

  async querySpeakingVisuals(opts: {
    theme?: string;
    page: number;
    limit: number;
  }): Promise<{ total: number; items: VisualSpeakingScenario[] }> {
    const clauses: string[] = ["collection = 'speakingVisuals'"];
    const params: (string | number)[] = [];
    if (opts.theme && opts.theme !== "all") {
      clauses.push("sub_type = ?");
      params.push(opts.theme);
    }
    const whereSql = clauses.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRow, rowsRes] = await Promise.all([
      this.db
        .prepare(`SELECT COUNT(*) AS cnt FROM content_items WHERE ${whereSql}`)
        .bind(...params)
        .first<{ cnt: number }>(),
      this.db
        .prepare(
          `SELECT data_json FROM content_items WHERE ${whereSql} ORDER BY sort_order ASC, item_id ASC LIMIT ? OFFSET ?`,
        )
        .bind(...params, opts.limit, offset)
        .all<{ data_json: string }>(),
    ]);

    return {
      total: Number(countRow?.cnt ?? 0),
      items: rowsRes.results.map((r) => JSON.parse(r.data_json) as VisualSpeakingScenario),
    };
  }

  async getVocabVisualByVocabId(vocabId: string): Promise<VocabVisualSpec | null> {
    const row = await this.db
      .prepare(
        "SELECT data_json FROM content_items WHERE collection = 'vocabVisuals' AND extra_key = ? LIMIT 1",
      )
      .bind(vocabId)
      .first<{ data_json: string }>();
    return row ? (JSON.parse(row.data_json) as VocabVisualSpec) : null;
  }

  async getByIds<K extends ContentCollectionKey>(
    collection: K,
    ids: string[],
  ): Promise<ContentArrayCollections[K]> {
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return [] as unknown as ContentArrayCollections[K];

    const results: unknown[] = [];
    const chunkSize = 80;
    for (let i = 0; i < unique.length; i += chunkSize) {
      const slice = unique.slice(i, i + chunkSize);
      const placeholders = slice.map(() => "?").join(", ");
      const res = await this.db
        .prepare(
          `SELECT data_json FROM content_items WHERE collection = ? AND item_id IN (${placeholders})`,
        )
        .bind(collection, ...slice)
        .all<{ data_json: string }>();
      for (const r of res.results) {
        results.push(JSON.parse(r.data_json));
      }
    }
    return results as ContentArrayCollections[K];
  }

  async getFirstItems<K extends ContentCollectionKey>(
    collection: K,
    opts: {
      topic?: string;
      difficulty?: string;
      subType?: string;
      extraKey?: string;
      limit: number;
    },
  ): Promise<ContentArrayCollections[K]> {
    const clauses: string[] = ["collection = ?"];
    const params: (string | number)[] = [collection];

    if (opts.topic && opts.topic !== "all") {
      clauses.push("topic = ?");
      params.push(opts.topic);
    }
    if (opts.difficulty && opts.difficulty !== "all") {
      clauses.push("difficulty = ?");
      params.push(opts.difficulty);
    }
    if (opts.subType && opts.subType !== "all") {
      clauses.push("sub_type = ?");
      params.push(opts.subType);
    }
    if (opts.extraKey && opts.extraKey !== "all") {
      clauses.push("extra_key = ?");
      params.push(opts.extraKey);
    }

    const res = await this.db
      .prepare(
        `SELECT data_json FROM content_items WHERE ${clauses.join(" AND ")} ORDER BY sort_order ASC, item_id ASC LIMIT ?`,
      )
      .bind(...params, Math.max(1, opts.limit))
      .all<{ data_json: string }>();

    return res.results.map((r) => JSON.parse(r.data_json)) as ContentArrayCollections[K];
  }

  async search(query: string, skillFilter?: string, limit = 30): Promise<ContentSearchHit[]> {
    const cleaned = query
      .trim()
      .replace(/["'*^(){}[\]:]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => `${term}*`)
      .join(" ");

    if (!cleaned) return [];

    if (skillFilter && skillFilter !== "all") {
      const res = await this.db
        .prepare(
          `SELECT id, skill, topic, difficulty, title, snippet(content_fts, 5, '[', ']', '...', 18) AS snippet
           FROM content_fts
           WHERE content_fts MATCH ? AND skill = ?
           ORDER BY bm25(content_fts)
           LIMIT ?`,
        )
        .bind(cleaned, skillFilter, limit)
        .all<ContentSearchHit>();
      return res.results;
    }

    const res = await this.db
      .prepare(
        `SELECT id, skill, topic, difficulty, title, snippet(content_fts, 5, '[', ']', '...', 18) AS snippet
         FROM content_fts
         WHERE content_fts MATCH ?
         ORDER BY bm25(content_fts)
         LIMIT ?`,
      )
      .bind(cleaned, limit)
      .all<ContentSearchHit>();
    return res.results;
  }
}
