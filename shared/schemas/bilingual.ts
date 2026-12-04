import { z } from "zod";

export const BilingualModeSchema = z.enum([
  "bilingual",
  "on_demand",
  "independent",
  "exam",
]);
export type BilingualMode = z.infer<typeof BilingualModeSchema>;

export const VocabAnnotationSchema = z.object({
  term: z.string().min(1),
  lemma: z.string().optional(),
  pos: z.string().optional(),
  ipa: z.string().optional(),
  viMeaning: z.string().min(1),
  explanationVi: z.string().optional(),
  grammarRoleVi: z.string().optional(),
  exampleEn: z.string().optional(),
  exampleVi: z.string().optional(),
  vocabId: z.string().optional(),
});
export type VocabAnnotation = z.infer<typeof VocabAnnotationSchema>;

export const SentencePairSchema = z.object({
  id: z.string().optional(),
  en: z.string().min(1),
  vi: z.string().min(1),
  notesVi: z.string().optional(),
});
export type SentencePair = z.infer<typeof SentencePairSchema>;

export const ParagraphTranslationSchema = z.object({
  label: z.string().min(1),
  vi: z.string().min(1),
  sentences: z.array(SentencePairSchema).min(1),
  summaryVi: z.string().optional(),
});
export type ParagraphTranslation = z.infer<typeof ParagraphTranslationSchema>;

export const ReadingQuestionTranslationSchema = z.object({
  id: z.string().min(1),
  promptVi: z.string().min(1),
  optionsVi: z.record(z.string().min(1)).optional(),
  notGivenDetailVi: z.string().optional(),
});
export type ReadingQuestionTranslation = z.infer<typeof ReadingQuestionTranslationSchema>;

export const ReadingPassageTranslationSchema = z.object({
  id: z.string().min(1),
  titleVi: z.string().min(1),
  subtitleVi: z.string().optional(),
  paragraphs: z.array(ParagraphTranslationSchema).min(1),
  questions: z.array(ReadingQuestionTranslationSchema).min(1),
  keyPhrases: z.array(VocabAnnotationSchema).default([]),
});
export type ReadingPassageTranslation = z.infer<typeof ReadingPassageTranslationSchema>;

export const WritingTask1VisualTranslationSchema = z.object({
  titleVi: z.string().min(1),
  xLabelVi: z.string().optional(),
  yLabelVi: z.string().optional(),
  unitVi: z.string().optional(),
  categoriesVi: z.record(z.string()).default({}),
  seriesVi: z.record(z.string()).default({}),
});
export type WritingTask1VisualTranslation = z.infer<typeof WritingTask1VisualTranslationSchema>;

export const WritingTask1TranslationSchema = z.object({
  id: z.string().min(1),
  promptVi: z.string().min(1),
  visual: WritingTask1VisualTranslationSchema.optional(),
  modelSummaryVi: z.string().min(1),
  modelSentences: z.array(SentencePairSchema).min(1),
  usefulExpressions: z.array(VocabAnnotationSchema).default([]),
});
export type WritingTask1Translation = z.infer<typeof WritingTask1TranslationSchema>;

export const WritingTask2TranslationSchema = z.object({
  id: z.string().min(1),
  promptVi: z.string().min(1),
  ideaBridgeVi: z.array(z.string().min(1)).optional(),
  modelSummaryVi: z.string().min(1),
  modelSentences: z.array(SentencePairSchema).min(1),
  usefulCollocations: z.array(VocabAnnotationSchema).default([]),
});
export type WritingTask2Translation = z.infer<typeof WritingTask2TranslationSchema>;

export const SpeakingPart1TranslationSchema = z.object({
  id: z.string().min(1),
  questions: z.array(
    z.object({
      id: z.string().min(1),
      questionVi: z.string().min(1),
      sampleAnswerVi: z.string().min(1),
      sampleSentences: z.array(SentencePairSchema).min(1),
    }),
  ),
  usefulPhrases: z.array(VocabAnnotationSchema).default([]),
});
export type SpeakingPart1Translation = z.infer<typeof SpeakingPart1TranslationSchema>;

export const SpeakingPart2TranslationSchema = z.object({
  id: z.string().min(1),
  topicVi: z.string().min(1),
  bulletsVi: z.array(z.string().min(1)).min(1),
  sampleAnswerVi: z.string().min(1),
  sampleSentences: z.array(SentencePairSchema).min(1),
  usefulExpressions: z.array(VocabAnnotationSchema).default([]),
});
export type SpeakingPart2Translation = z.infer<typeof SpeakingPart2TranslationSchema>;

export const SpeakingPart3TranslationSchema = z.object({
  id: z.string().min(1),
  questionVi: z.string().min(1),
  sampleAnswerVi: z.string().min(1),
  sampleSentences: z.array(SentencePairSchema).min(1),
  usefulPhrases: z.array(VocabAnnotationSchema).default([]),
});
export type SpeakingPart3Translation = z.infer<typeof SpeakingPart3TranslationSchema>;

export const GrammarTranslationSchema = z.object({
  id: z.string().min(1),
  examples: z.array(SentencePairSchema).default([]),
  guidedExercises: z.array(
    z.object({
      id: z.string().min(1),
      sentenceEn: z.string().optional(),
      sentenceVi: z.string().min(1),
      optionsVi: z.record(z.string().min(1)).optional(),
    }),
  ),
  errorFixes: z.array(
    z.object({
      id: z.string().min(1),
      wrongEn: z.string().min(1),
      wrongMeaningVi: z.string().min(1),
      rightEn: z.string().min(1),
      rightVi: z.string().min(1),
    }),
  ),
});
export type GrammarTranslation = z.infer<typeof GrammarTranslationSchema>;

export const ReadingDrillTranslationSchema = z.object({
  id: z.string().min(1),
  items: z.array(
    z.object({
      id: z.string().min(1),
      miniTextVi: z.string().min(1),
      sentences: z.array(SentencePairSchema).min(1),
    }),
  ),
});
export type ReadingDrillTranslation = z.infer<typeof ReadingDrillTranslationSchema>;

export const PronunciationTranslationSchema = z.object({
  id: z.string().min(1),
  drillSentences: z.array(SentencePairSchema).min(1),
  minimalPairsVi: z.record(z.string()).default({}),
});
export type PronunciationTranslation = z.infer<typeof PronunciationTranslationSchema>;

export const DiagnosticTranslationSchema = z.object({
  id: z.string().min(1),
  readingPassage: ReadingPassageTranslationSchema,
  objectiveItems: z.array(
    z.object({
      id: z.string().min(1),
      stimulusVi: z.string().min(1),
      optionsVi: z.record(z.string()).optional(),
    }),
  ),
  wt1PromptVi: z.string().min(1),
  wt1Visual: WritingTask1VisualTranslationSchema.optional(),
});
export type DiagnosticTranslation = z.infer<typeof DiagnosticTranslationSchema>;

export const UnseenReadinessTranslationSchema = z.object({
  id: z.string().min(1),
  passages: z.array(ReadingPassageTranslationSchema).length(3),
  wt1PromptVi: z.string().optional(),
  wt2PromptVi: z.string().optional(),
});
export type UnseenReadinessTranslation = z.infer<typeof UnseenReadinessTranslationSchema>;

export const GlossaryEntrySchema = z.object({
  lemma: z.string().min(1),
  pos: z.string().optional(),
  ipa: z.string().optional(),
  viMeaning: z.string().min(1),
  explanationVi: z.string().optional(),
  exampleEn: z.string().optional(),
  exampleVi: z.string().optional(),
  vocabId: z.string().optional(),
});
export type GlossaryEntry = z.infer<typeof GlossaryEntrySchema>;

export const TranslationPackIndexSchema = z.object({
  version: z.number().int().positive(),
  generatedAt: z.string(),
  items: z.record(z.string().min(1)),
  stats: z.object({
    readingPassages: z.number().int().nonnegative(),
    readingDrills: z.number().int().nonnegative(),
    writingTask1: z.number().int().nonnegative(),
    writingTask2: z.number().int().nonnegative(),
    speakingPart1: z.number().int().nonnegative(),
    speakingPart2: z.number().int().nonnegative(),
    speakingPart3: z.number().int().nonnegative(),
    grammar: z.number().int().nonnegative(),
    pronunciation: z.number().int().nonnegative(),
    glossaryTerms: z.number().int().nonnegative(),
  }),
});
export type TranslationPackIndex = z.infer<typeof TranslationPackIndexSchema>;

const ABBREV_MARKER = "\u0001";
const ABBREVIATIONS = [
  "e.g.",
  "i.e.",
  "etc.",
  "vs.",
  "Dr.",
  "Mr.",
  "Mrs.",
  "Ms.",
  "Prof.",
  "St.",
  "U.S.",
  "U.K.",
  "a.m.",
  "p.m.",
  "Fig.",
  "No.",
];

/**
 * Deterministic sentence splitter shared by translation generation, validation, and UI rendering.
 */
export function splitEnglishSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  let masked = normalized;
  for (const abbr of ABBREVIATIONS) {
    const escaped = abbr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    masked = masked.replace(new RegExp(escaped, "g"), (m) => m.replaceAll(".", ABBREV_MARKER));
  }
  // Protect decimals like 3.5 or 42.1%
  masked = masked.replace(/(\d)\.(\d)/g, `$1${ABBREV_MARKER}$2`);

  const parts = masked
    .split(/(?<=[.!?]["”']?)\s+(?=[A-Z0-9"“'(])/)
    .map((part) => part.replaceAll(ABBREV_MARKER, ".").trim())
    .filter(Boolean);

  return parts.length > 0 ? parts : [normalized];
}
