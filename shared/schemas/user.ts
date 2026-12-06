import { z } from "zod";

export const StudyMinutesSchema = z.union([
  z.literal(30),
  z.literal(60),
  z.literal(90),
  z.literal(120),
  z.literal(180),
]);
export type StudyMinutesPerDay = z.infer<typeof StudyMinutesSchema>;

export const SubskillRatingSchema = z.enum(["yeu", "trung_binh", "kha", "vung"]);
export type SubskillRating = z.infer<typeof SubskillRatingSchema>;

export const SubskillKeySchema = z.enum([
  "wt1_overview",
  "wt1_data_accuracy",
  "wt2_argument",
  "wt2_cohesion",
  "reading_tfng",
  "reading_paraphrase",
  "speaking_extension",
  "grammar_tenses",
  "grammar_articles",
  "grammar_clauses",
  "vocab_collocation",
]);
export type SubskillKey = z.infer<typeof SubskillKeySchema>;

export const LearnerProfileSchema = z.object({
  id: z.string().default("default"),
  displayName: z.string().min(1).default("Học viên IELTS"),
  targetOverallBand: z.number().min(5.5).max(9.0).default(7.5),
  dailyMinutes: StudyMinutesSchema.default(60),
  theme: z.enum(["light", "dark"]).default("light"),
  manualListeningBand: z.number().min(0).max(9).nullable().default(null),
  targetExamDate: z.string().nullable().default(null),
  aiBudgetMonthlyUsd: z.number().min(0).max(200).default(5),
  aiLiveEnabled: z.boolean().default(false),
  updatedAt: z.string(),
});
export type LearnerProfile = z.infer<typeof LearnerProfileSchema>;

export const DiagnosticResultSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  subskillRatings: z.record(SubskillKeySchema, SubskillRatingSchema) as unknown as z.ZodType<
    Record<SubskillKey, SubskillRating>
  >,
  objectiveScore: z.number().int().min(0),
  objectiveTotal: z.number().int().min(1),
  estimatedBands: z.object({
    reading: z.number().min(0).max(9),
    writing: z.number().min(0).max(9).nullable(),
    speaking: z.number().min(0).max(9).nullable(),
  }),
  recommendationsVi: z.array(z.string()),
  isEstimated: z.literal(true),
});
export type DiagnosticResult = z.infer<typeof DiagnosticResultSchema>;

export const StudyTaskSchema = z.object({
  id: z.string(),
  titleVi: z.string(),
  skill: z.string(),
  route: z.string(),
  targetId: z.string().optional(),
  estimatedMinutes: z.number().int().positive(),
  priority: z.enum(["high", "medium", "normal"]),
  reasonVi: z.string(),
  completed: z.boolean().default(false),
});
export type StudyTask = z.infer<typeof StudyTaskSchema>;

export const StudyWeekSchema = z.object({
  weekNumber: z.number().int().min(1).max(24),
  stage: z.number().int().min(1).max(5),
  stageTitleVi: z.string(),
  focusAreas: z.array(z.string()),
  weeklyGoalVi: z.string(),
  recommendedModules: z.array(
    z.object({
      titleVi: z.string(),
      route: z.string(),
      skill: z.string(),
    }),
  ),
});

export const StudyPlanSchema = z.object({
  id: z.string(),
  totalWeeks: z.number().int().min(4).max(36).default(24),
  currentWeek: z.number().int().min(1).max(24).default(1),
  dailyMinutes: StudyMinutesSchema,
  generatedAt: z.string(),
  lastAdaptedAt: z.string(),
  adaptationNoteVi: z.string(),
  weeks: z.array(StudyWeekSchema),
  todayQueue: z.array(StudyTaskSchema),
});
export type StudyPlan = z.infer<typeof StudyPlanSchema>;

export const ErrorCategorySchema = z.enum([
  "article_error",
  "tense_error",
  "sv_agreement",
  "collocation_error",
  "unnatural_lexis",
  "preposition_by_to",
  "percentage_vs_point",
  "countable_uncountable",
  "missing_overview",
  "off_topic",
  "weak_explanation",
  "mechanical_linkers",
  "tfng_confusion",
  "missed_paraphrase",
  "word_limit_exceeded",
  "speaking_short_answer",
  "pronunciation_habit",
  "other",
]);
export type ErrorCategory = z.infer<typeof ErrorCategorySchema>;

export const ErrorNotebookEntrySchema = z.object({
  id: z.string(),
  originalText: z.string().min(1),
  category: ErrorCategorySchema,
  correction: z.string().min(1),
  explanationVi: z.string().min(5),
  context: z.string(),
  skill: z.string(),
  severity: z.enum(["low", "medium", "high"]),
  recurrenceCount: z.number().int().min(1),
  discoveredAt: z.string(),
  nextReviewAt: z.string(),
  intervalDays: z.number().min(0),
  stability: z.number().min(0),
  difficulty: z.number().min(1).max(10),
  resolved: z.boolean(),
});
export type ErrorNotebookEntry = z.infer<typeof ErrorNotebookEntrySchema>;

export const FsrsCardStateSchema = z.object({
  cardKey: z.string(), // `${vocabId}::passive` | `${vocabId}::active`
  vocabId: z.string(),
  mode: z.enum(["passive", "active"]),
  stability: z.number().min(0),
  difficulty: z.number().min(1).max(10),
  elapsedDays: z.number().min(0),
  scheduledDays: z.number().min(0),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  state: z.enum(["new", "learning", "review", "relearning"]),
  lastReviewAt: z.string().nullable(),
  dueAt: z.string(),
});
export type FsrsCardState = z.infer<typeof FsrsCardStateSchema>;

import { BilingualModeSchema } from "./bilingual.js";

export const ExamPreferencesSchema = z.object({
  skippedTypes: z.array(z.string().max(60)).max(60).default([]),
  diagnosticSkipped: z.boolean().default(false),
  ratioSplit: z
    .object({
      practice: z.number().int().min(40).max(90),
      fix: z.number().int().min(5).max(40),
      theory: z.number().int().min(0).max(30),
    })
    .default({ practice: 70, fix: 20, theory: 10 }),
  bilingualMode: BilingualModeSchema.default("on_demand"),
  beginnerSupport: z.boolean().default(false),
});
export type ExamPreferences = z.infer<typeof ExamPreferencesSchema>;

export const BackupBundleSchema = z.object({
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  exportedAt: z.string(),
  tables: z.object({
    meta: z.array(z.record(z.unknown())).optional().default([]),
    learner_profile: z.array(z.record(z.unknown())),
    diagnostic_attempts: z.array(z.record(z.unknown())),
    study_plans: z.array(z.record(z.unknown())),
    daily_logs: z.array(z.record(z.unknown())),
    lesson_progress: z.array(z.record(z.unknown())),
    writing_drafts: z.array(z.record(z.unknown())),
    writing_revisions: z.array(z.record(z.unknown())),
    writing_reviews: z.array(z.record(z.unknown())),
    reading_attempts: z.array(z.record(z.unknown())),
    speaking_attempts: z.array(z.record(z.unknown())),
    fsrs_cards: z.array(z.record(z.unknown())),
    error_notebook: z.array(z.record(z.unknown())),
    mock_attempts: z.array(z.record(z.unknown())),
    listening_scores: z.array(z.record(z.unknown())),
    bookmarks: z.array(z.record(z.unknown())),
    personal_notes: z.array(z.record(z.unknown())),
    speaking_stories: z.array(z.record(z.unknown())).optional().default([]),
    smart_review_items: z.array(z.record(z.unknown())).optional().default([]),
    sentence_lab_attempts: z.array(z.record(z.unknown())).optional().default([]),
    vocab_memory_dimensions: z.array(z.record(z.unknown())).optional().default([]),
    playbook_user_templates: z.array(z.record(z.unknown())).optional().default([]),
    playbook_template_versions: z.array(z.record(z.unknown())).optional().default([]),
    playbook_item_states: z.array(z.record(z.unknown())).optional().default([]),
    playbook_personal_stories: z.array(z.record(z.unknown())).optional().default([]),
    playbook_practice_attempts: z.array(z.record(z.unknown())).optional().default([]),
    discovery_item_states: z.array(z.record(z.unknown())).optional().default([]),
    discovery_highlights_notes: z.array(z.record(z.unknown())).optional().default([]),
    discovery_collections: z.array(z.record(z.unknown())).optional().default([]),
    discovery_profile: z.array(z.record(z.unknown())).optional().default([]),
    discovery_context_cards: z.array(z.record(z.unknown())).optional().default([]),
  }),
});
export type BackupBundle = z.infer<typeof BackupBundleSchema>;
