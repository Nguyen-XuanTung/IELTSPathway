import { z } from "zod";
import { ErrorCategorySchema } from "./user.js";

export const TutorModeSchema = z.enum([
  "re_explain",
  "simplify",
  "another_example",
  "hint",
  "quiz",
  "teach_vocab",
  "teach_grammar",
  "grade",
  "analyze_prompt",
  "reflex_drill",
  "speaking_interview",
  "generate_similar",
  "review_old_errors",
]);
export type TutorMode = z.infer<typeof TutorModeSchema>;

export const ExaminerCriterionScoreSchema = z.object({
  criterion: z.string(),
  estimatedBand: z.number().min(0).max(9).nullable(),
  evidenceQuotes: z.array(z.string()),
  commentVi: z.string(),
});

export const ExaminerErrorItemSchema = z.object({
  original: z.string(),
  correction: z.string(),
  category: ErrorCategorySchema,
  severity: z.enum(["low", "medium", "high"]),
  explanationVi: z.string(),
  kind: z.enum(["actual_error", "improvement_suggestion"]),
  intendedMeaningVi: z.string().optional(),
  problemLabelVi: z.string().optional(),
  correctedVi: z.string().optional(),
  whyVi: z.string().optional(),
  transferRuleVi: z.string().optional(),
  examplePatternEn: z.string().optional(),
  examplePatternVi: z.string().optional(),
  sentenceOriginal: z.string().optional(),
  sentenceCorrected: z.string().optional(),
});
export type ExaminerErrorItem = z.infer<typeof ExaminerErrorItemSchema>;

export const SentenceDiagnosticSchema = z.object({
  sentenceIndex: z.number().int().positive(),
  originalSentence: z.string(),
  issueType: z.string(),
  commentVi: z.string(),
  minimalFix: z.string(),
});

export const WritingReviewPayloadSchema = z.object({
  isEstimated: z.literal(true),
  analysisMode: z.enum(["offline_rules_only", "ai_estimated"]).default("ai_estimated"),
  disclaimerVi: z.string(),
  taskType: z.enum(["writing_task_1", "writing_task_2"]),
  estimatedBand: z.number().min(0).max(9).nullable(),
  criteria: z.array(ExaminerCriterionScoreSchema).length(4),
  strengthsVi: z.array(z.string()),
  topErrors: z.array(ExaminerErrorItemSchema),
  sentenceDiagnostics: z.array(SentenceDiagnosticSchema).optional(),
  criterionErrorMap: z.record(z.string(), z.array(z.string())).optional(),
  minimalFixEn: z.string(),
  upgradedVersionEn: z.string(),
  remediationDrillVi: z.string(),
  rewriteInstructionVi: z.string(),
  source: z.enum(["offline_analyzer", "gemini_api", "manual_gemini_ultra"]),
});
export type WritingReviewPayload = z.infer<typeof WritingReviewPayloadSchema>;

export const SpeakingReviewPayloadSchema = z.object({
  isEstimated: z.literal(true),
  analysisMode: z.enum(["offline_rules_only", "ai_estimated"]).default("ai_estimated"),
  disclaimerVi: z.string(),
  pronunciationAssessed: z.boolean(),
  pronunciationNoteVi: z.string(),
  estimatedBand: z.number().min(0).max(9).nullable(),
  criteria: z.object({
    fluencyCoherence: z.number().min(0).max(9).nullable(),
    lexicalResource: z.number().min(0).max(9).nullable(),
    grammaticalRange: z.number().min(0).max(9).nullable(),
    pronunciation: z.number().min(0).max(9).nullable(),
  }),
  strengthsVi: z.array(z.string()),
  improvementsVi: z.array(z.string()),
  selfFixChecklistVi: z.array(z.string()).optional(),
  recoverySuggestionsEn: z.array(z.string()).optional(),
  followUpQuestionEn: z.string(),
  topErrors: z.array(ExaminerErrorItemSchema),
  source: z.enum(["offline_analyzer", "gemini_api", "manual_gemini_ultra"]),
});
export type SpeakingReviewPayload = z.infer<typeof SpeakingReviewPayloadSchema>;
