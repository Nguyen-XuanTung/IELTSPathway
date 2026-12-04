import { z } from "zod";

export const ProvenanceSchema = z.enum(["original_practice", "official_reference", "licensed"]);
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const DifficultyBandSchema = z.enum(["5.5", "6.0", "6.5", "7.0", "7.5", "8.0"]);
export type DifficultyBand = z.infer<typeof DifficultyBandSchema>;

export const SkillAreaSchema = z.enum([
  "grammar",
  "vocabulary",
  "writing_task_1",
  "writing_task_2",
  "reading",
  "speaking_part_1",
  "speaking_part_2",
  "speaking_part_3",
  "pronunciation",
  "topics",
  "diagnostic",
  "exercises",
]);
export type SkillArea = z.infer<typeof SkillAreaSchema>;

export const ValidationStatusSchema = z.enum(["draft", "validated"]);

export const BaseContentMetaSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(3),
  skill: SkillAreaSchema,
  topic: z.string().min(2),
  difficulty: DifficultyBandSchema,
  prerequisites: z.array(z.string()),
  objectives: z.array(z.string()).min(1),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
  version: z.number().int().positive(),
});

// 10-step Mastery Grammar Lesson
export const GrammarExampleSchema = z.object({
  correct: z.string().min(3),
  incorrect: z.string().min(3),
  analysisVi: z.string().min(10),
});

export const GuidedItemSchema = z.object({
  id: z.string().min(2),
  promptVi: z.string().min(5),
  sentenceEn: z.string().min(3),
  hintVi: z.string().min(5),
  options: z.array(z.string()).optional(),
  correctAnswer: z.string().min(1),
  explanationVi: z.string().min(10),
});

export const ConceptCheckItemSchema = z.object({
  id: z.string().min(2),
  questionVi: z.string().min(5),
  options: z.array(z.string()).min(2),
  correctAnswer: z.string().min(1),
  explanationVi: z.string().min(10),
});

export const ErrorFixItemSchema = z.object({
  id: z.string().min(2),
  faultySentence: z.string().min(5),
  errorCategory: z.string().min(2),
  correctedSentence: z.string().min(5),
  explanationVi: z.string().min(10),
});

export const TranslationItemSchema = z.object({
  id: z.string().min(2),
  vietnamese: z.string().min(5),
  acceptableEnglish: z.array(z.string().min(3)).min(1),
  keyStructureNoteVi: z.string().min(5),
});

export const GrammarLessonSchema = BaseContentMetaSchema.extend({
  skill: z.literal("grammar"),
  category: z.string().min(2),
  estimatedMinutes: z.number().int().min(5).max(60),
  // Step 1: Explain from scratch
  explanationVi: z.string().min(40),
  usageContextVi: z.string().min(15),
  vietnameseTrapsVi: z.array(z.string().min(8)).min(1),
  // Step 2 & 3: Simple examples + analysis
  examples: z.array(GrammarExampleSchema).min(2),
  // Step 4: Guided practice
  guidedExercises: z.array(GuidedItemSchema).min(2),
  // Step 5: Understanding check
  conceptChecks: z.array(ConceptCheckItemSchema).min(2),
  // Step 6 & 7: Error fixing + redo
  errorFixes: z.array(ErrorFixItemSchema).min(2),
  // Step 8: Translation / fresh similar context
  similarDrills: z.array(TranslationItemSchema).min(2),
  // Step 9: Independent IELTS application & mastery quiz
  independentPromptVi: z.string().min(10),
  independentModelEn: z.string().min(10),
  independentKeywords: z.array(z.string().min(2)).min(1),
  // Step 10: Spaced review tag
  reviewIntervalDays: z.number().int().min(1).default(3),
});
export type GrammarLesson = z.infer<typeof GrammarLessonSchema>;

// Vocabulary Entry
export const VocabRegisterSchema = z.enum(["academic_writing", "speaking_natural", "both"]);

export const VocabEntrySchema = BaseContentMetaSchema.extend({
  skill: z.literal("vocabulary"),
  word: z.string().min(1),
  ipa: z.string().min(2),
  partOfSpeech: z.string().min(1),
  register: VocabRegisterSchema,
  viMeaning: z.string().min(2),
  exampleEn: z.string().min(5),
  exampleVi: z.string().min(5),
  collocations: z.array(z.string().min(2)).min(1),
  wordFamily: z.array(z.string().min(2)),
  nearSynonyms: z.array(
    z.object({
      word: z.string().min(1),
      nuanceVi: z.string().min(5),
    }),
  ),
  paraphraseOptions: z.array(z.string().min(2)),
  commonErrorVi: z.string().min(5),
  exercise: z.object({
    gapSentence: z.string().min(5),
    answer: z.string().min(1),
    translationPromptVi: z.string().min(5),
    expectedEnglish: z.string().min(3),
  }),
});
export type VocabEntry = z.infer<typeof VocabEntrySchema>;

// Writing Task 1 Visual Specs (deterministic SVG rendering)
export const LineSeriesSchema = z.object({
  name: z.string().min(1),
  color: z.string().optional(),
  values: z.array(z.number()).min(2),
});

export const LineVisualSpecSchema = z.object({
  kind: z.literal("line"),
  title: z.string().min(3),
  xLabel: z.string().min(1),
  yLabel: z.string().min(1),
  unit: z.string().min(1),
  xCategories: z.array(z.string().min(1)).min(2),
  series: z.array(LineSeriesSchema).min(1),
});

export const BarVisualSpecSchema = z.object({
  kind: z.literal("bar"),
  title: z.string().min(3),
  orientation: z.enum(["vertical", "horizontal"]).default("vertical"),
  stacked: z.boolean().default(false),
  xLabel: z.string().min(1),
  yLabel: z.string().min(1),
  unit: z.string().min(1),
  categories: z.array(z.string().min(1)).min(2),
  series: z.array(LineSeriesSchema).min(1),
});

export const PiePanelSchema = z.object({
  label: z.string().min(1),
  slices: z
    .array(
      z.object({
        name: z.string().min(1),
        value: z.number().positive(),
      }),
    )
    .min(2),
});

export const PieVisualSpecSchema = z.object({
  kind: z.literal("pie"),
  title: z.string().min(3),
  unit: z.string().default("%"),
  panels: z.array(PiePanelSchema).min(1),
});

export const TableVisualSpecSchema = z.object({
  kind: z.literal("table"),
  title: z.string().min(3),
  unitNote: z.string().min(1),
  columns: z.array(z.string().min(1)).min(2),
  rows: z
    .array(
      z.object({
        label: z.string().min(1),
        cells: z.array(z.union([z.number(), z.string()])).min(1),
      }),
    )
    .min(2),
});

export const MixedVisualSpecSchema = z.object({
  kind: z.literal("mixed"),
  title: z.string().min(3),
  primary: z.union([LineVisualSpecSchema, BarVisualSpecSchema, PieVisualSpecSchema, TableVisualSpecSchema]),
  secondary: z.union([LineVisualSpecSchema, BarVisualSpecSchema, PieVisualSpecSchema, TableVisualSpecSchema]),
});

export const MapNodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  w: z.number().min(4).max(90),
  h: z.number().min(4).max(90),
  category: z.enum(["building", "road", "water", "green", "facility", "landmark"]),
});

export const MapVisualSpecSchema = z.object({
  kind: z.literal("map"),
  title: z.string().min(3),
  compassDirection: z.string().default("N"),
  beforeLabel: z.string().min(2),
  afterLabel: z.string().min(2),
  beforeNodes: z.array(MapNodeSchema).min(3),
  afterNodes: z.array(MapNodeSchema).min(3),
});

export const ProcessStepSchema = z.object({
  id: z.string().min(1),
  stepNumber: z.number().int().positive(),
  label: z.string().min(2),
  detail: z.string().min(2),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

export const ProcessVisualSpecSchema = z.object({
  kind: z.literal("process"),
  title: z.string().min(3),
  cycleType: z.enum(["linear", "cyclic"]),
  steps: z.array(ProcessStepSchema).min(4),
  edges: z
    .array(
      z.object({
        from: z.string().min(1),
        to: z.string().min(1),
        label: z.string().optional(),
      }),
    )
    .min(3),
});

export const Task1VisualSpecSchema = z.discriminatedUnion("kind", [
  LineVisualSpecSchema,
  BarVisualSpecSchema,
  PieVisualSpecSchema,
  TableVisualSpecSchema,
  MixedVisualSpecSchema,
  MapVisualSpecSchema,
  ProcessVisualSpecSchema,
]);
export type Task1VisualSpec = z.infer<typeof Task1VisualSpecSchema>;

export const Task1TypeSchema = z.enum(["line", "bar", "pie", "table", "mixed", "map", "process"]);

export const WritingTask1ItemSchema = BaseContentMetaSchema.extend({
  skill: z.literal("writing_task_1"),
  chartType: Task1TypeSchema,
  timeTenseNoteVi: z.string().min(5),
  promptEn: z.string().min(20),
  visualSpec: Task1VisualSpecSchema,
  keyFeaturesVi: z.array(z.string().min(8)).min(2),
  outlineVi: z.object({
    introduction: z.string().min(10),
    overview: z.string().min(10),
    body1: z.string().min(10),
    body2: z.string().min(10),
  }),
  hints: z.tuple([z.string().min(8), z.string().min(8), z.string().min(8)]),
  vietL1TrapsVi: z.array(z.string().min(8)).min(1),
  modelBand75En: z.string().min(100),
  explanationVi: z.string().min(20),
  usefulExpressions: z.array(z.string().min(3)).min(3),
});
export type WritingTask1Item = z.infer<typeof WritingTask1ItemSchema>;

// Writing Task 2
export const Task2TypeSchema = z.enum([
  "opinion",
  "agree_disagree",
  "discuss_both_views",
  "advantages_disadvantages",
  "outweigh",
  "problems_solutions",
  "causes_effects",
  "two_part",
  "positive_negative",
  "mixed_type",
]);

export const WritingTask2ItemSchema = BaseContentMetaSchema.extend({
  skill: z.literal("writing_task_2"),
  questionType: Task2TypeSchema,
  promptEn: z.string().min(20),
  promptAnalysisVi: z.object({
    scope: z.string().min(5),
    requirement: z.string().min(5),
    offTopicTrapVi: z.string().min(8),
  }),
  approaches: z
    .array(
      z.object({
        stanceLabelVi: z.string().min(5),
        thesisEn: z.string().min(10),
        body1IdeaVi: z.string().min(10),
        body2IdeaVi: z.string().min(10),
      }),
    )
    .min(2),
  hints: z.tuple([z.string().min(8), z.string().min(8), z.string().min(8)]),
  commonErrorsVi: z.array(z.string().min(8)).min(2),
  modelBand75En: z.string().min(150),
  explanationVi: z.string().min(20),
  microExercises: z.array(GuidedItemSchema).min(2),
});
export type WritingTask2Item = z.infer<typeof WritingTask2ItemSchema>;

// Reading Passage & All 14 Question Types
export const ReadingQuestionTypeSchema = z.enum([
  "multiple_choice",
  "tfng",
  "ynng",
  "matching_headings",
  "matching_information",
  "matching_features",
  "matching_sentence_endings",
  "sentence_completion",
  "summary_completion",
  "note_completion",
  "table_completion",
  "flow_chart_completion",
  "diagram_label_completion",
  "short_answer",
]);
export type ReadingQuestionType = z.infer<typeof ReadingQuestionTypeSchema>;

export const ReadingParagraphSchema = z.object({
  label: z.string().min(1).max(3), // A, B, C...
  text: z.string().min(40),
});

export const ParaphrasePairSchema = z.object({
  questionPhrase: z.string().min(2),
  passagePhrase: z.string().min(2),
});

export const ReadingEvidenceSchema = z.object({
  paragraphLabel: z.string().min(1).max(3).nullable(),
  exactQuote: z.string().nullable(), // verbatim text in paragraph, or null for NOT GIVEN
  explanationVi: z.string().min(15),
  paraphrasePairs: z.array(ParaphrasePairSchema),
  distractorNoteVi: z.string().min(10),
  strategyTipVi: z.string().min(10),
});

export const ReadingQuestionSchema = z.object({
  id: z.string().min(2),
  number: z.number().int().positive(),
  type: ReadingQuestionTypeSchema,
  instructionVi: z.string().optional(),
  prompt: z.string().min(5),
  options: z.array(z.string()).optional(),
  wordLimit: z.number().int().min(1).max(4).optional(),
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  evidence: ReadingEvidenceSchema,
});
export type ReadingQuestion = z.infer<typeof ReadingQuestionSchema>;

export const ReadingPassageSchema = BaseContentMetaSchema.extend({
  skill: z.literal("reading"),
  subtitle: z.string().min(3),
  recommendedMinutes: z.number().int().min(10).max(25).default(20),
  paragraphs: z.array(ReadingParagraphSchema).min(3),
  diagramSvgSpec: ProcessVisualSpecSchema.optional(),
  questions: z.array(ReadingQuestionSchema).min(4),
});
export type ReadingPassage = z.infer<typeof ReadingPassageSchema>;

export const ReadingFullTestSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(3),
  difficulty: DifficultyBandSchema,
  passageIds: z.tuple([z.string().min(3), z.string().min(3), z.string().min(3)]),
  totalQuestions: z.literal(40),
  durationMinutes: z.literal(60),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type ReadingFullTest = z.infer<typeof ReadingFullTestSchema>;

// Speaking Part 1, 2, 3 & Pronunciation
export const SpeakingPart1QuestionSchema = z.object({
  id: z.string().min(2),
  questionEn: z.string().min(5),
  strategyVi: z.string().min(10),
  sampleIdeaPointsVi: z.array(z.string().min(3)).min(2),
  naturalModelEn: z.string().min(15),
  usefulPhrases: z.array(z.string().min(2)).min(2),
});

export const SpeakingPart1GroupSchema = BaseContentMetaSchema.extend({
  skill: z.literal("speaking_part_1"),
  questions: z.array(SpeakingPart1QuestionSchema).min(3),
});
export type SpeakingPart1Group = z.infer<typeof SpeakingPart1GroupSchema>;

export const SpeakingPart2CategorySchema = z.enum([
  "person",
  "place",
  "object",
  "event",
  "experience",
  "activity",
  "skill",
  "memory",
  "book_film",
  "decision",
  "challenge",
  "other",
]);

export const SpeakingPart2CardSchema = BaseContentMetaSchema.extend({
  skill: z.literal("speaking_part_2"),
  category: SpeakingPart2CategorySchema,
  cuePromptEn: z.string().min(10),
  bulletPointsEn: z.array(z.string().min(3)).min(3),
  oneMinuteNotesExampleVi: z.array(z.string().min(2)).min(3),
  storytellingGuideVi: z.string().min(15),
  reusableStoryAnglesVi: z.array(z.string().min(5)).min(2),
  naturalModelEn: z.string().min(80),
  usefulPhrases: z.array(z.string().min(2)).min(3),
});
export type SpeakingPart2Card = z.infer<typeof SpeakingPart2CardSchema>;

export const SpeakingPart3QuestionSchema = BaseContentMetaSchema.extend({
  skill: z.literal("speaking_part_3"),
  abstractionLevel: z.enum(["concrete", "analytical", "abstract"]),
  questionEn: z.string().min(8),
  followUpEn: z.string().min(8),
  thinkingAnglesVi: z.array(z.string().min(5)).min(2),
  structureAdviceVi: z.string().min(10),
  naturalModelEn: z.string().min(35),
  usefulPhrases: z.array(z.string().min(2)).min(2),
});
export type SpeakingPart3Question = z.infer<typeof SpeakingPart3QuestionSchema>;

export const PronunciationDrillItemSchema = z.object({
  id: z.string().min(2),
  focusText: z.string().min(2),
  ipa: z.string().min(2),
  contrastText: z.string().optional(),
  tipVi: z.string().min(8),
  sentenceEn: z.string().min(5),
});

export const PronunciationLessonSchema = BaseContentMetaSchema.extend({
  skill: z.literal("pronunciation"),
  focusType: z.enum([
    "final_consonants",
    "minimal_pairs",
    "word_stress",
    "sentence_stress",
    "connected_speech",
    "intonation",
    "pausing_chunking",
    "vietnamese_habits",
  ]),
  explanationVi: z.string().min(30),
  vietnameseHabitNoteVi: z.string().min(15),
  drills: z.array(PronunciationDrillItemSchema).min(4),
});
export type PronunciationLesson = z.infer<typeof PronunciationLessonSchema>;

// Topic Encyclopedia
export const TopicChapterSchema = BaseContentMetaSchema.extend({
  skill: z.literal("topics"),
  groupType: z.enum(["academic_core", "everyday_speaking"]),
  backgroundVi: z.string().min(40),
  commonExamAnglesVi: z.array(z.string().min(8)).min(3),
  coreVocabularyIds: z.array(z.string()),
  keyCollocations: z.array(z.string().min(3)).min(5),
  ideaBank: z.object({
    perspectivesVi: z.array(z.string().min(8)).min(2),
    proArgumentsVi: z.array(z.string().min(8)).min(2),
    conArgumentsVi: z.array(z.string().min(8)).min(2),
    causesVi: z.array(z.string().min(8)).min(1),
    effectsVi: z.array(z.string().min(8)).min(1),
    solutionsVi: z.array(z.string().min(8)).min(1),
    examples: z
      .array(
        z.object({
          kind: z.enum(["real_world", "hypothetical"]),
          textEn: z.string().min(10),
          noteVi: z.string().min(5),
        }),
      )
      .min(2),
    usefulStructuresEn: z.array(z.string().min(5)).min(3),
  }),
  linkedWritingTask2Ids: z.array(z.string()),
  linkedSpeakingPart1Ids: z.array(z.string()),
  linkedSpeakingPart2Ids: z.array(z.string()),
  linkedSpeakingPart3Ids: z.array(z.string()),
  linkedReadingIds: z.array(z.string()),
  synthesisPromptVi: z.string().min(15),
});
export type TopicChapter = z.infer<typeof TopicChapterSchema>;

// Micro-exercises bank
export const MicroExerciseSchema = BaseContentMetaSchema.extend({
  skill: z.literal("exercises"),
  targetSkill: z.enum([
    "grammar",
    "vocabulary",
    "paraphrasing",
    "writing_task_1",
    "writing_task_2",
    "reading",
    "speaking",
  ]),
  exerciseType: z.enum([
    "multiple_choice",
    "error_correction",
    "gap_fill",
    "paraphrase_rewrite",
    "collocation_match",
    "overview_select",
    "argument_expand",
    "tfng_reason",
  ]),
  promptVi: z.string().min(5),
  stimulusEn: z.string().min(3),
  options: z.array(z.string()).optional(),
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  explanationVi: z.string().min(10),
  errorCategory: z.string().min(2),
});
export type MicroExercise = z.infer<typeof MicroExerciseSchema>;

// Diagnostic Pack
export const DiagnosticObjectiveItemSchema = z.object({
  id: z.string().min(2),
  subskill: z.enum([
    "reading_tfng",
    "reading_paraphrase",
    "vocab_collocation",
    "grammar_tenses",
    "grammar_articles",
    "grammar_clauses",
  ]),
  promptVi: z.string().min(5),
  stimulusEn: z.string().min(3),
  options: z.array(z.string()).min(2),
  correctAnswer: z.string().min(1),
  explanationVi: z.string().min(10),
});

export const DiagnosticPackSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(3),
  version: z.number().int().positive(),
  readingPassage: ReadingPassageSchema,
  objectiveItems: z.array(DiagnosticObjectiveItemSchema).min(12),
  wt1OverviewPrompt: z.object({
    promptEn: z.string().min(15),
    visualSpec: Task1VisualSpecSchema,
    sampleOverviewEn: z.string().min(25),
    checklistVi: z.array(z.string().min(5)).min(3),
  }),
  wt2ParagraphPrompt: z.object({
    promptEn: z.string().min(15),
    instructionVi: z.string().min(10),
    sampleParagraphEn: z.string().min(40),
  }),
  speakingPrompts: z
    .array(
      z.object({
        id: z.string().min(2),
        part: z.enum(["part_1", "part_2", "part_3"]),
        questionEn: z.string().min(8),
        guideVi: z.string().min(8),
      }),
    )
    .min(3),
});
export type DiagnosticPack = z.infer<typeof DiagnosticPackSchema>;

export const UnseenReadinessPackSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(5),
  purposeVi: z.string().min(15),
  heldOutNoticeVi: z.string().min(15),
  readingTest: z.object({
    id: z.string().min(3),
    title: z.string().min(5),
    durationMinutes: z.literal(60),
    totalQuestions: z.literal(40),
    passages: z.tuple([ReadingPassageSchema, ReadingPassageSchema, ReadingPassageSchema]),
  }),
  writingTask1: WritingTask1ItemSchema,
  writingTask2: WritingTask2ItemSchema,
  speakingSet: z.object({
    part1: SpeakingPart1GroupSchema,
    part2: SpeakingPart2CardSchema,
    part3: z.array(SpeakingPart3QuestionSchema).min(2),
  }),
});
export type UnseenReadinessPack = z.infer<typeof UnseenReadinessPackSchema>;
