import crypto from "node:crypto";
import {
  createEmptyDimensionProgress,
  createInitialFsrsCard,
  isWordTrulyMastered,
  scheduleFsrsCard,
  type FsrsRating,
  type VocabDimensionProgress,
  type VocabMemoryDimension,
} from "../../shared/domain/fsrs.js";
import type {
  DiagnosticResult,
  ErrorCategory,
  ErrorNotebookEntry,
  FsrsCardState,
  LearnerProfile,
  StudyMinutesPerDay,
  StudyPlan,
} from "../../shared/schemas/user.js";
import type { DbAdapter, SqlParam } from "./adapter.js";

export class UserRepository {
  constructor(private db: DbAdapter) {}

  async getProfile(): Promise<LearnerProfile> {
    const row = await this.db.queryOne<Record<string, unknown>>(
      "SELECT * FROM learner_profile WHERE id = 'default'",
    );

    if (!row) {
      const now = new Date().toISOString();
      return {
        id: "default",
        displayName: "Học viên IELTS",
        targetOverallBand: 7.5,
        dailyMinutes: 60,
        theme: "light",
        manualListeningBand: null,
        targetExamDate: null,
        aiBudgetMonthlyUsd: 5,
        aiLiveEnabled: false,
        updatedAt: now,
      };
    }

    return {
      id: String(row.id),
      displayName: String(row.display_name),
      targetOverallBand: Number(row.target_overall_band),
      dailyMinutes: Number(row.daily_minutes) as StudyMinutesPerDay,
      theme: row.theme === "dark" ? "dark" : "light",
      manualListeningBand:
        row.manual_listening_band === null || row.manual_listening_band === undefined
          ? null
          : Number(row.manual_listening_band),
      targetExamDate: row.target_exam_date ? String(row.target_exam_date) : null,
      aiBudgetMonthlyUsd: Number(row.ai_budget_monthly_usd ?? 5),
      aiLiveEnabled: Number(row.ai_live_enabled ?? 0) === 1,
      updatedAt: String(row.updated_at),
    };
  }

  async updateProfile(patch: Partial<LearnerProfile>): Promise<LearnerProfile> {
    const current = await this.getProfile();
    const next: LearnerProfile = {
      ...current,
      ...patch,
      id: "default",
      updatedAt: new Date().toISOString(),
    };
    await this.db.execute(
      `INSERT OR REPLACE INTO learner_profile
       (id, display_name, target_overall_band, daily_minutes, theme,
        manual_listening_band, target_exam_date, ai_budget_monthly_usd,
        ai_live_enabled, updated_at)
       VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        next.displayName,
        next.targetOverallBand,
        next.dailyMinutes,
        next.theme,
        next.manualListeningBand,
        next.targetExamDate,
        next.aiBudgetMonthlyUsd,
        next.aiLiveEnabled ? 1 : 0,
        next.updatedAt,
      ],
    );
    return next;
  }

  async saveDiagnostic(result: DiagnosticResult): Promise<void> {
    await this.db.execute(
      "INSERT INTO diagnostic_attempts (id, created_at, result_json) VALUES (?, ?, ?)",
      [result.id, result.createdAt, JSON.stringify(result)],
    );
  }

  async getLatestDiagnostic(): Promise<DiagnosticResult | null> {
    const row = await this.db.queryOne<{ result_json: string }>(
      "SELECT result_json FROM diagnostic_attempts ORDER BY created_at DESC LIMIT 1",
    );
    return row ? (JSON.parse(row.result_json) as DiagnosticResult) : null;
  }

  async saveStudyPlan(plan: StudyPlan): Promise<void> {
    await this.db.execute(
      "INSERT OR REPLACE INTO study_plans (id, plan_json, updated_at) VALUES (?, ?, ?)",
      ["active", JSON.stringify(plan), new Date().toISOString()],
    );
  }

  async getActiveStudyPlan(): Promise<StudyPlan | null> {
    const row = await this.db.queryOne<{ plan_json: string }>(
      "SELECT plan_json FROM study_plans WHERE id = 'active'",
    );
    return row ? (JSON.parse(row.plan_json) as StudyPlan) : null;
  }

  async saveLessonProgress(input: {
    lessonId: string;
    skill: string;
    currentStep: number;
    completed: boolean;
    masteryScore: number;
  }): Promise<void> {
    const existing = await this.db.queryOne<{
      attempts: number;
      mastery_score: number;
      completed: number;
    }>("SELECT attempts, mastery_score, completed FROM lesson_progress WHERE lesson_id = ?", [
      input.lessonId,
    ]);

    const attempts = Number(existing?.attempts ?? 0) + 1;
    const bestMastery = Math.max(Number(existing?.mastery_score ?? 0), input.masteryScore);
    const completed = Number(existing?.completed ?? 0) === 1 || input.completed ? 1 : 0;

    await this.db.execute(
      `INSERT OR REPLACE INTO lesson_progress
       (lesson_id, skill, current_step, completed, mastery_score, attempts, last_practiced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.lessonId,
        input.skill,
        input.currentStep,
        completed,
        bestMastery,
        attempts,
        new Date().toISOString(),
      ],
    );
  }

  async listLessonProgress(skill?: string): Promise<Record<string, unknown>[]> {
    if (skill) {
      return this.db.queryAll(
        "SELECT * FROM lesson_progress WHERE skill = ? ORDER BY last_practiced_at DESC",
        [skill],
      );
    }
    return this.db.queryAll("SELECT * FROM lesson_progress ORDER BY last_practiced_at DESC");
  }

  async addOrIncrementError(input: {
    originalText: string;
    category: ErrorCategory;
    correction: string;
    explanationVi: string;
    context: string;
    skill: string;
    severity: "low" | "medium" | "high";
  }): Promise<ErrorNotebookEntry> {
    const now = new Date();
    const existing = await this.db.queryOne<Record<string, unknown>>(
      `SELECT * FROM error_notebook
       WHERE lower(original_text) = lower(?) AND category = ? AND resolved = 0
       LIMIT 1`,
      [input.originalText.trim(), input.category],
    );

    if (existing) {
      const nextCount = Number(existing.recurrence_count) + 1;
      const nextReview = new Date(now.getTime() + 86400000).toISOString();
      await this.db.execute(
        `UPDATE error_notebook
         SET recurrence_count = ?, next_review_at = ?, correction = ?, explanation_vi = ?
         WHERE id = ?`,
        [nextCount, nextReview, input.correction, input.explanationVi, String(existing.id)],
      );

      return (await this.getErrorById(String(existing.id)))!;
    }

    const id = `err-${crypto.randomUUID().slice(0, 8)}`;
    const nextReviewAt = now.toISOString();
    await this.db.execute(
      `INSERT INTO error_notebook
       (id, original_text, category, correction, explanation_vi, context, skill, severity,
        recurrence_count, discovered_at, next_review_at, interval_days, stability, difficulty, resolved)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1, 1.0, 5.0, 0)`,
      [
        id,
        input.originalText.trim(),
        input.category,
        input.correction.trim(),
        input.explanationVi.trim(),
        input.context,
        input.skill,
        input.severity,
        now.toISOString(),
        nextReviewAt,
      ],
    );

    return (await this.getErrorById(id))!;
  }

  async getErrorById(id: string): Promise<ErrorNotebookEntry | null> {
    const r = await this.db.queryOne<Record<string, unknown>>(
      "SELECT * FROM error_notebook WHERE id = ?",
      [id],
    );
    if (!r) return null;
    return this.mapErrorRow(r);
  }

  async listErrors(filter?: {
    category?: string;
    resolved?: boolean;
    dueOnly?: boolean;
  }): Promise<ErrorNotebookEntry[]> {
    const clauses: string[] = [];
    const params: SqlParam[] = [];
    if (filter?.category && filter.category !== "all") {
      clauses.push("category = ?");
      params.push(filter.category);
    }
    if (filter?.resolved !== undefined) {
      clauses.push("resolved = ?");
      params.push(filter.resolved ? 1 : 0);
    }
    if (filter?.dueOnly) {
      clauses.push("next_review_at <= ?");
      params.push(new Date().toISOString());
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = await this.db.queryAll<Record<string, unknown>>(
      `SELECT * FROM error_notebook ${where} ORDER BY recurrence_count DESC, next_review_at ASC`,
      params,
    );
    return rows.map((r) => this.mapErrorRow(r));
  }

  async reviewErrorEntry(id: string, success: boolean): Promise<ErrorNotebookEntry | null> {
    const entry = await this.getErrorById(id);
    if (!entry) return null;
    const now = new Date();
    const nextInterval = success ? Math.min(30, Math.max(1, entry.intervalDays * 2)) : 1;
    const nextReviewAt = new Date(now.getTime() + nextInterval * 86400000).toISOString();
    const resolved = success && entry.intervalDays >= 7 ? 1 : 0;
    await this.db.execute(
      `UPDATE error_notebook
       SET interval_days = ?, next_review_at = ?, resolved = ?
       WHERE id = ?`,
      [nextInterval, nextReviewAt, resolved, id],
    );
    return this.getErrorById(id);
  }

  async setErrorResolved(id: string, resolved: boolean): Promise<ErrorNotebookEntry | null> {
    await this.db.execute("UPDATE error_notebook SET resolved = ? WHERE id = ?", [
      resolved ? 1 : 0,
      id,
    ]);
    return this.getErrorById(id);
  }

  private mapErrorRow(r: Record<string, unknown>): ErrorNotebookEntry {
    return {
      id: String(r.id),
      originalText: String(r.original_text),
      category: String(r.category) as ErrorCategory,
      correction: String(r.correction),
      explanationVi: String(r.explanation_vi),
      context: String(r.context ?? ""),
      skill: String(r.skill),
      severity: (String(r.severity) as "low" | "medium" | "high") ?? "medium",
      recurrenceCount: Number(r.recurrence_count),
      discoveredAt: String(r.discovered_at),
      nextReviewAt: String(r.next_review_at),
      intervalDays: Number(r.interval_days),
      stability: Number(r.stability),
      difficulty: Number(r.difficulty),
      resolved: Number(r.resolved) === 1,
    };
  }

  async getOrCreateFsrsCard(vocabId: string, mode: "passive" | "active"): Promise<FsrsCardState> {
    const cardKey = `${vocabId}::${mode}`;
    const row = await this.db.queryOne<Record<string, unknown>>(
      "SELECT * FROM fsrs_cards WHERE card_key = ?",
      [cardKey],
    );
    if (!row) {
      const initial = createInitialFsrsCard(vocabId, mode);
      await this.saveFsrsCard(initial);
      return initial;
    }
    return this.mapFsrsRow(row);
  }

  async reviewFsrsCard(
    vocabId: string,
    mode: "passive" | "active",
    rating: FsrsRating,
  ): Promise<FsrsCardState> {
    const current = await this.getOrCreateFsrsCard(vocabId, mode);
    const updated = scheduleFsrsCard(current, rating);
    await this.saveFsrsCard(updated);
    return updated;
  }

  async listDueFsrsCards(limit = 30): Promise<FsrsCardState[]> {
    const nowIso = new Date().toISOString();
    const rows = await this.db.queryAll<Record<string, unknown>>(
      "SELECT * FROM fsrs_cards WHERE due_at <= ? ORDER BY due_at ASC LIMIT ?",
      [nowIso, limit],
    );
    return rows.map((r) => this.mapFsrsRow(r));
  }

  async getAllVocabDimensionsMap(): Promise<Map<string, VocabDimensionProgress>> {
    const rows = await this.db.queryAll<Record<string, unknown>>(
      "SELECT * FROM vocab_memory_dimensions",
    );
    const map = new Map<string, VocabDimensionProgress>();
    for (const r of rows) {
      const mapped = this.mapDimensionRow(r);
      map.set(mapped.vocabId, mapped);
    }
    return map;
  }

  async getFsrsStats() {
    const nowIso = new Date().toISOString();
    const [totalRow, dueRow, passiveRow, activeRow, activeCards, dimMap] = await Promise.all([
      this.db.queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM fsrs_cards"),
      this.db.queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM fsrs_cards WHERE due_at <= ?", [
        nowIso,
      ]),
      this.db.queryOne<{ c: number }>(
        "SELECT COUNT(*) AS c FROM fsrs_cards WHERE mode = 'passive' AND scheduled_days >= 7",
      ),
      this.db.queryOne<{ c: number }>(
        "SELECT COUNT(*) AS c FROM fsrs_cards WHERE mode = 'active' AND scheduled_days >= 7",
      ),
      this.db.queryAll<Record<string, unknown>>("SELECT * FROM fsrs_cards WHERE mode = 'active'"),
      this.getAllVocabDimensionsMap(),
    ]);

    let trulyMastered = 0;
    for (const r of activeCards) {
      const card = this.mapFsrsRow(r);
      const dims = dimMap.get(card.vocabId) ?? createEmptyDimensionProgress(card.vocabId);
      if (isWordTrulyMastered(card, dims)) trulyMastered++;
    }

    return {
      total: Number(totalRow?.c ?? 0),
      due: Number(dueRow?.c ?? 0),
      masteredPassive: Number(passiveRow?.c ?? 0),
      masteredActive: Number(activeRow?.c ?? 0),
      trulyMastered,
    };
  }

  async getVocabDimensions(vocabId: string): Promise<VocabDimensionProgress> {
    const r = await this.db.queryOne<Record<string, unknown>>(
      "SELECT * FROM vocab_memory_dimensions WHERE vocab_id = ?",
      [vocabId],
    );
    if (!r) return createEmptyDimensionProgress(vocabId);
    return this.mapDimensionRow(r);
  }

  private mapDimensionRow(r: Record<string, unknown>): VocabDimensionProgress {
    return {
      vocabId: String(r.vocab_id),
      recognitionHits: Number(r.recognition_hits ?? 0),
      activeRecallHits: Number(r.active_recall_hits ?? 0),
      spellingHits: Number(r.spelling_hits ?? 0),
      collocationHits: Number(r.collocation_hits ?? 0),
      contextHits: Number(r.context_hits ?? 0),
      sentenceProductionHits: Number(r.sentence_production_hits ?? 0),
      appliedUsageHits: Number(r.applied_usage_hits ?? 0),
      distinctReviewDays: Number(r.distinct_review_days ?? 0),
      lastPracticedDate: r.last_practiced_date ? String(r.last_practiced_date) : null,
    };
  }

  async recordVocabDimensionHit(
    vocabId: string,
    dimension: VocabMemoryDimension,
    todayDate: string = new Date().toISOString().slice(0, 10),
  ): Promise<VocabDimensionProgress> {
    const cur = await this.getVocabDimensions(vocabId);
    const nextDays =
      cur.lastPracticedDate === todayDate ? cur.distinctReviewDays : cur.distinctReviewDays + 1;
    const next: VocabDimensionProgress = {
      ...cur,
      recognitionHits: cur.recognitionHits + (dimension === "recognition" ? 1 : 0),
      activeRecallHits: cur.activeRecallHits + (dimension === "active_recall" ? 1 : 0),
      spellingHits: cur.spellingHits + (dimension === "spelling" ? 1 : 0),
      collocationHits: cur.collocationHits + (dimension === "collocation" ? 1 : 0),
      contextHits: cur.contextHits + (dimension === "context" ? 1 : 0),
      sentenceProductionHits:
        cur.sentenceProductionHits + (dimension === "sentence_production" ? 1 : 0),
      appliedUsageHits: cur.appliedUsageHits + (dimension === "applied_usage" ? 1 : 0),
      distinctReviewDays: nextDays,
      lastPracticedDate: todayDate,
    };
    await this.db.execute(
      `INSERT OR REPLACE INTO vocab_memory_dimensions
       (vocab_id, recognition_hits, active_recall_hits, spelling_hits, collocation_hits,
        context_hits, sentence_production_hits, applied_usage_hits, distinct_review_days,
        last_practiced_date, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        vocabId,
        next.recognitionHits,
        next.activeRecallHits,
        next.spellingHits,
        next.collocationHits,
        next.contextHits,
        next.sentenceProductionHits,
        next.appliedUsageHits,
        next.distinctReviewDays,
        next.lastPracticedDate,
        new Date().toISOString(),
      ],
    );
    return next;
  }

  async getVocabDimensionSummary() {
    const rows = await this.db.queryAll<Record<string, unknown>>(
      "SELECT * FROM vocab_memory_dimensions",
    );
    return {
      trackedWords: rows.length,
      withActiveRecall: rows.filter((r) => Number(r.active_recall_hits ?? 0) > 0).length,
      withSpelling: rows.filter((r) => Number(r.spelling_hits ?? 0) > 0).length,
      withCollocation: rows.filter((r) => Number(r.collocation_hits ?? 0) > 0).length,
      withSentenceProduction: rows.filter((r) => Number(r.sentence_production_hits ?? 0) > 0).length,
      multiDayRetained: rows.filter((r) => Number(r.distinct_review_days ?? 0) >= 2).length,
    };
  }

  async getDueSmartReviewCount(): Promise<number> {
    const nowIso = new Date().toISOString();
    const row = await this.db.queryOne<{ c: number }>(
      "SELECT COUNT(*) AS c FROM smart_review_items WHERE due_at <= ?",
      [nowIso],
    );
    return Number(row?.c ?? 0);
  }

  private async saveFsrsCard(c: FsrsCardState): Promise<void> {
    await this.db.execute(
      `INSERT OR REPLACE INTO fsrs_cards
       (card_key, vocab_id, mode, stability, difficulty, elapsed_days, scheduled_days,
        reps, lapses, state, last_review_at, due_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        c.cardKey,
        c.vocabId,
        c.mode,
        c.stability,
        c.difficulty,
        c.elapsedDays,
        c.scheduledDays,
        c.reps,
        c.lapses,
        c.state,
        c.lastReviewAt,
        c.dueAt,
      ],
    );
  }

  private mapFsrsRow(r: Record<string, unknown>): FsrsCardState {
    return {
      cardKey: String(r.card_key),
      vocabId: String(r.vocab_id),
      mode: r.mode === "active" ? "active" : "passive",
      stability: Number(r.stability),
      difficulty: Number(r.difficulty),
      elapsedDays: Number(r.elapsed_days),
      scheduledDays: Number(r.scheduled_days),
      reps: Number(r.reps),
      lapses: Number(r.lapses),
      state: String(r.state) as FsrsCardState["state"],
      lastReviewAt: r.last_review_at ? String(r.last_review_at) : null,
      dueAt: String(r.due_at),
    };
  }
}
