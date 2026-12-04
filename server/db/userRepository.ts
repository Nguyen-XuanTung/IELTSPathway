import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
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

export class UserRepository {
  constructor(private db: DatabaseSync) {}

  getProfile(): LearnerProfile {
    const row = this.db
      .prepare("SELECT * FROM learner_profile WHERE id = 'default'")
      .get() as Record<string, unknown> | undefined;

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

  updateProfile(patch: Partial<LearnerProfile>): LearnerProfile {
    const current = this.getProfile();
    const next: LearnerProfile = {
      ...current,
      ...patch,
      id: "default",
      updatedAt: new Date().toISOString(),
    };
    this.db
      .prepare(
        `UPDATE learner_profile
         SET display_name = ?, target_overall_band = ?, daily_minutes = ?, theme = ?,
             manual_listening_band = ?, target_exam_date = ?, ai_budget_monthly_usd = ?,
             ai_live_enabled = ?, updated_at = ?
         WHERE id = 'default'`,
      )
      .run(
        next.displayName,
        next.targetOverallBand,
        next.dailyMinutes,
        next.theme,
        next.manualListeningBand,
        next.targetExamDate,
        next.aiBudgetMonthlyUsd,
        next.aiLiveEnabled ? 1 : 0,
        next.updatedAt,
      );
    return next;
  }

  saveDiagnostic(result: DiagnosticResult): void {
    this.db
      .prepare("INSERT INTO diagnostic_attempts (id, created_at, result_json) VALUES (?, ?, ?)")
      .run(result.id, result.createdAt, JSON.stringify(result));
  }

  getLatestDiagnostic(): DiagnosticResult | null {
    const row = this.db
      .prepare("SELECT result_json FROM diagnostic_attempts ORDER BY created_at DESC LIMIT 1")
      .get() as { result_json: string } | undefined;
    return row ? (JSON.parse(row.result_json) as DiagnosticResult) : null;
  }

  saveStudyPlan(plan: StudyPlan): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO study_plans (id, plan_json, updated_at) VALUES (?, ?, ?)`,
      )
      .run("active", JSON.stringify(plan), new Date().toISOString());
  }

  getActiveStudyPlan(): StudyPlan | null {
    const row = this.db
      .prepare("SELECT plan_json FROM study_plans WHERE id = 'active'")
      .get() as { plan_json: string } | undefined;
    return row ? (JSON.parse(row.plan_json) as StudyPlan) : null;
  }

  saveLessonProgress(input: {
    lessonId: string;
    skill: string;
    currentStep: number;
    completed: boolean;
    masteryScore: number;
  }): void {
    const existing = this.db
      .prepare("SELECT attempts, mastery_score, completed FROM lesson_progress WHERE lesson_id = ?")
      .get(input.lessonId) as { attempts: number; mastery_score: number; completed: number } | undefined;

    const attempts = (existing?.attempts ?? 0) + 1;
    const bestMastery = Math.max(existing?.mastery_score ?? 0, input.masteryScore);
    const completed = existing?.completed === 1 || input.completed ? 1 : 0;

    this.db
      .prepare(
        `INSERT OR REPLACE INTO lesson_progress
         (lesson_id, skill, current_step, completed, mastery_score, attempts, last_practiced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.lessonId,
        input.skill,
        input.currentStep,
        completed,
        bestMastery,
        attempts,
        new Date().toISOString(),
      );
  }

  listLessonProgress(skill?: string) {
    if (skill) {
      return this.db
        .prepare("SELECT * FROM lesson_progress WHERE skill = ? ORDER BY last_practiced_at DESC")
        .all(skill);
    }
    return this.db.prepare("SELECT * FROM lesson_progress ORDER BY last_practiced_at DESC").all();
  }

  addOrIncrementError(input: {
    originalText: string;
    category: ErrorCategory;
    correction: string;
    explanationVi: string;
    context: string;
    skill: string;
    severity: "low" | "medium" | "high";
  }): ErrorNotebookEntry {
    const now = new Date();
    const existing = this.db
      .prepare(
        `SELECT * FROM error_notebook
         WHERE lower(original_text) = lower(?) AND category = ? AND resolved = 0
         LIMIT 1`,
      )
      .get(input.originalText.trim(), input.category) as Record<string, unknown> | undefined;

    if (existing) {
      const nextCount = Number(existing.recurrence_count) + 1;
      const nextReview = new Date(now.getTime() + 86400000).toISOString();
      this.db
        .prepare(
          `UPDATE error_notebook
           SET recurrence_count = ?, next_review_at = ?, correction = ?, explanation_vi = ?
           WHERE id = ?`,
        )
        .run(nextCount, nextReview, input.correction, input.explanationVi, String(existing.id));

      return this.getErrorById(String(existing.id))!;
    }

    const id = `err-${crypto.randomUUID().slice(0, 8)}`;
    const nextReviewAt = now.toISOString();
    this.db
      .prepare(
        `INSERT INTO error_notebook
         (id, original_text, category, correction, explanation_vi, context, skill, severity,
          recurrence_count, discovered_at, next_review_at, interval_days, stability, difficulty, resolved)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1, 1.0, 5.0, 0)`,
      )
      .run(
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
      );

    return this.getErrorById(id)!;
  }

  getErrorById(id: string): ErrorNotebookEntry | null {
    const r = this.db
      .prepare("SELECT * FROM error_notebook WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    if (!r) return null;
    return this.mapErrorRow(r);
  }

  listErrors(filter?: { category?: string; resolved?: boolean; dueOnly?: boolean }): ErrorNotebookEntry[] {
    const clauses: string[] = [];
    const params: (string | number)[] = [];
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
    const rows = this.db
      .prepare(`SELECT * FROM error_notebook ${where} ORDER BY recurrence_count DESC, next_review_at ASC`)
      .all(...params) as Record<string, unknown>[];
    return rows.map((r) => this.mapErrorRow(r));
  }

  reviewErrorEntry(id: string, success: boolean): ErrorNotebookEntry | null {
    const entry = this.getErrorById(id);
    if (!entry) return null;
    const now = new Date();
    const nextInterval = success ? Math.min(30, Math.max(1, entry.intervalDays * 2)) : 1;
    const nextReviewAt = new Date(now.getTime() + nextInterval * 86400000).toISOString();
    const resolved = success && entry.intervalDays >= 7 ? 1 : 0;
    this.db
      .prepare(
        `UPDATE error_notebook
         SET interval_days = ?, next_review_at = ?, resolved = ?
         WHERE id = ?`,
      )
      .run(nextInterval, nextReviewAt, resolved, id);
    return this.getErrorById(id);
  }

  setErrorResolved(id: string, resolved: boolean): ErrorNotebookEntry | null {
    this.db
      .prepare("UPDATE error_notebook SET resolved = ? WHERE id = ?")
      .run(resolved ? 1 : 0, id);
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

  getOrCreateFsrsCard(vocabId: string, mode: "passive" | "active"): FsrsCardState {
    const cardKey = `${vocabId}::${mode}`;
    const row = this.db
      .prepare("SELECT * FROM fsrs_cards WHERE card_key = ?")
      .get(cardKey) as Record<string, unknown> | undefined;
    if (!row) {
      const initial = createInitialFsrsCard(vocabId, mode);
      this.saveFsrsCard(initial);
      return initial;
    }
    return this.mapFsrsRow(row);
  }

  reviewFsrsCard(vocabId: string, mode: "passive" | "active", rating: FsrsRating): FsrsCardState {
    const current = this.getOrCreateFsrsCard(vocabId, mode);
    const updated = scheduleFsrsCard(current, rating);
    this.saveFsrsCard(updated);
    return updated;
  }

  listDueFsrsCards(limit = 30): FsrsCardState[] {
    const nowIso = new Date().toISOString();
    const rows = this.db
      .prepare("SELECT * FROM fsrs_cards WHERE due_at <= ? ORDER BY due_at ASC LIMIT ?")
      .all(nowIso, limit) as Record<string, unknown>[];
    return rows.map((r) => this.mapFsrsRow(r));
  }

  getFsrsStats() {
    const nowIso = new Date().toISOString();
    const total = (
      this.db.prepare("SELECT COUNT(*) AS c FROM fsrs_cards").get() as { c: number }
    ).c;
    const due = (
      this.db
        .prepare("SELECT COUNT(*) AS c FROM fsrs_cards WHERE due_at <= ?")
        .get(nowIso) as { c: number }
    ).c;
    const masteredPassive = (
      this.db
        .prepare(
          "SELECT COUNT(*) AS c FROM fsrs_cards WHERE mode = 'passive' AND scheduled_days >= 7",
        )
        .get() as { c: number }
    ).c;
    const masteredActive = (
      this.db
        .prepare(
          "SELECT COUNT(*) AS c FROM fsrs_cards WHERE mode = 'active' AND scheduled_days >= 7",
        )
        .get() as { c: number }
    ).c;
    const activeCards = this.db
      .prepare("SELECT * FROM fsrs_cards WHERE mode = 'active'")
      .all() as Record<string, unknown>[];
    let trulyMastered = 0;
    for (const r of activeCards) {
      const card = this.mapFsrsRow(r);
      const dims = this.getVocabDimensions(card.vocabId);
      if (isWordTrulyMastered(card, dims)) trulyMastered++;
    }
    return { total, due, masteredPassive, masteredActive, trulyMastered };
  }

  getVocabDimensions(vocabId: string): VocabDimensionProgress {
    const r = this.db
      .prepare("SELECT * FROM vocab_memory_dimensions WHERE vocab_id = ?")
      .get(vocabId) as Record<string, unknown> | undefined;
    if (!r) return createEmptyDimensionProgress(vocabId);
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

  recordVocabDimensionHit(
    vocabId: string,
    dimension: VocabMemoryDimension,
    todayDate: string = new Date().toISOString().slice(0, 10),
  ): VocabDimensionProgress {
    const cur = this.getVocabDimensions(vocabId);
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
    this.db
      .prepare(
        `INSERT OR REPLACE INTO vocab_memory_dimensions
         (vocab_id, recognition_hits, active_recall_hits, spelling_hits, collocation_hits,
          context_hits, sentence_production_hits, applied_usage_hits, distinct_review_days,
          last_practiced_date, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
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
      );
    return next;
  }

  getVocabDimensionSummary() {
    const rows = this.db
      .prepare("SELECT * FROM vocab_memory_dimensions")
      .all() as Record<string, unknown>[];
    return {
      trackedWords: rows.length,
      withActiveRecall: rows.filter((r) => Number(r.active_recall_hits ?? 0) > 0).length,
      withSpelling: rows.filter((r) => Number(r.spelling_hits ?? 0) > 0).length,
      withCollocation: rows.filter((r) => Number(r.collocation_hits ?? 0) > 0).length,
      withSentenceProduction: rows.filter((r) => Number(r.sentence_production_hits ?? 0) > 0).length,
      multiDayRetained: rows.filter((r) => Number(r.distinct_review_days ?? 0) >= 2).length,
    };
  }

  getDueSmartReviewCount(): number {
    const nowIso = new Date().toISOString();
    const row = this.db
      .prepare("SELECT COUNT(*) AS c FROM smart_review_items WHERE due_at <= ?")
      .get(nowIso) as { c: number } | undefined;
    return row?.c ?? 0;
  }

  private saveFsrsCard(c: FsrsCardState): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO fsrs_cards
         (card_key, vocab_id, mode, stability, difficulty, elapsed_days, scheduled_days,
          reps, lapses, state, last_review_at, due_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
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
