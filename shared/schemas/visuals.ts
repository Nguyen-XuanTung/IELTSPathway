import { z } from "zod";
import { DifficultyBandSchema, ProvenanceSchema, ValidationStatusSchema } from "./content.js";

// 1. Asset Manifest Entry (IMAGE_CREDITS.md + ASSET_MANIFEST.json)
export const AssetCategorySchema = z.enum([
  "wt1_chart",
  "wt2_idea_map",
  "speaking_visual",
  "pronunciation_visual",
  "grammar_visual",
  "vocab_visual",
  "topic_visual",
]);

export const AssetManifestEntrySchema = z.object({
  assetId: z.string().min(3),
  path: z.string().min(3),
  category: AssetCategorySchema,
  source: z.enum(["original_svg", "wikimedia_commons", "openverse", "public_domain", "cc_by"]),
  author: z.string().min(2),
  license: z.string().min(2),
  attribution: z.string().min(2),
  pedagogicalGoal: z.string().min(8),
  relatedLessonIds: z.array(z.string()).min(1),
  altText: z.string().min(5),
  validationStatus: ValidationStatusSchema,
});
export type AssetManifestEntry = z.infer<typeof AssetManifestEntrySchema>;

// 2. Grammar Visual Diagram (150 items)
export const GrammarVisualTypeSchema = z.enum([
  "timeline",
  "svo_tree",
  "article_flow",
  "comparison_scale",
  "clause_bridge",
  "conditional_branch",
  "passive_swap",
  "parallel_grid",
  "quantifier_split",
]);

export const GrammarVisualSpecSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(3),
  grammarLessonId: z.string().min(3),
  diagramType: GrammarVisualTypeSchema,
  difficulty: DifficultyBandSchema,
  captionVi: z.string().min(10),
  altText: z.string().min(8),
  nodes: z
    .array(
      z.object({
        label: z.string().min(1),
        role: z.string().min(1),
        highlight: z.boolean().default(false),
      }),
    )
    .min(2),
  exampleEn: z.string().min(5),
  contrastErrorEn: z.string().min(5),
  explanationVi: z.string().min(15),
  miniCheck: z.object({
    questionVi: z.string().min(5),
    options: z.array(z.string()).min(2),
    correctAnswer: z.string().min(1),
    explanationVi: z.string().min(10),
  }),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type GrammarVisualSpec = z.infer<typeof GrammarVisualSpecSchema>;

// 3. Pronunciation Visual Diagram (80 items)
export const PronunciationVisualTypeSchema = z.enum([
  "vocal_tract_sagittal",
  "vowel_quadrilateral",
  "word_stress_contour",
  "sentence_stress_rhythm",
  "linking_arc",
  "intonation_curve",
  "chunking_bars",
]);

export const ArticulationPlaceSchema = z.enum([
  "bilabial",
  "labiodental",
  "dental",
  "alveolar",
  "postalveolar",
  "palatal",
  "velar",
  "glottal",
  "vowel_front",
  "vowel_central",
  "vowel_back",
  "prosody",
]);

export const PronunciationVisualSpecSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(3),
  lessonId: z.string().min(3),
  visualType: PronunciationVisualTypeSchema,
  place: ArticulationPlaceSchema,
  voiced: z.boolean().nullable(),
  ipaSymbol: z.string().min(2),
  contrastIpa: z.string().optional(),
  sampleWords: z.array(z.string().min(1)).min(2),
  sampleSentence: z.string().min(5),
  tongueTipPositionVi: z.string().min(10),
  airstreamNoteVi: z.string().min(10),
  vietnameseTrapVi: z.string().min(10),
  altText: z.string().min(8),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type PronunciationVisualSpec = z.infer<typeof PronunciationVisualSpecSchema>;

// 4. Visual Speaking Scenario (250 items)
export const SpeakingSceneThemeSchema = z.enum([
  "daily_life",
  "story_sequence",
  "dialogue",
  "place",
  "work",
  "education",
  "travel",
  "technology",
  "environment",
  "social_issue",
]);

export const VisualSpeakingScenarioSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(3),
  theme: SpeakingSceneThemeSchema,
  difficulty: DifficultyBandSchema,
  isOfficialIeltsFormat: z.literal(false),
  disclaimerVi: z.string().min(10),
  sceneElements: z
    .array(
      z.object({
        label: z.string().min(2),
        role: z.enum(["person", "object", "setting", "action", "sign"]),
        x: z.number().min(5).max(95),
        y: z.number().min(5).max(95),
      }),
    )
    .min(3),
  altText: z.string().min(10),
  situationVi: z.string().min(15),
  guidedQuestionsEn: z.array(z.string().min(8)).min(3),
  usefulPhrases: z.array(z.string().min(3)).min(3),
  recoveryPhrasesEn: z.array(z.string().min(5)).min(2),
  modelResponseEn: z.string().min(35),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type VisualSpeakingScenario = z.infer<typeof VisualSpeakingScenarioSchema>;

// 5. Vocabulary Visual (800 items: concrete illustration or semantic network)
export const VocabVisualSpecSchema = z.object({
  id: z.string().min(3),
  vocabId: z.string().min(3),
  word: z.string().min(1),
  visualKind: z.enum(["concrete_scene", "semantic_network"]),
  topic: z.string().min(2),
  svgAssetPath: z.string().min(5),
  altText: z.string().min(8),
  centerLabel: z.string().min(1),
  nodes: z
    .array(
      z.object({
        label: z.string().min(1),
        relation: z.enum(["collocation", "synonym", "contrast", "word_family", "context_object"]),
      }),
    )
    .min(3),
  memoryHookVi: z.string().min(10),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type VocabVisualSpec = z.infer<typeof VocabVisualSpecSchema>;

// 6. Topic Visual (150 items)
export const TopicVisualSpecSchema = z.object({
  id: z.string().min(3),
  topicId: z.string().min(3),
  topic: z.string().min(2),
  title: z.string().min(3),
  visualKind: z.enum(["mind_map", "cause_effect_solution", "stakeholder_comparison"]),
  svgAssetPath: z.string().min(5),
  altText: z.string().min(8),
  branches: z
    .array(
      z.object({
        heading: z.string().min(2),
        points: z.array(z.string().min(2)).min(2),
      }),
    )
    .min(3),
  summaryVi: z.string().min(15),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type TopicVisualSpec = z.infer<typeof TopicVisualSpecSchema>;

// 7. Writing Task 2 Idea Map (200 distinct maps)
export const IdeaBranchSchema = z.object({
  id: z.string().min(2),
  stance: z.enum(["supporting", "opposing", "balanced", "cause", "effect", "solution"]),
  claimVi: z.string().min(6),
  claimEn: z.string().min(8),
  reasonVi: z.string().min(8),
  explanationEn: z.string().min(12),
  exampleKind: z.enum(["real_world", "hypothetical"]),
  exampleEn: z.string().min(12),
  resultEn: z.string().min(8),
  counterArgumentVi: z.string().optional(),
});

export const WritingTask2IdeaMapSchema = z.object({
  id: z.string().min(3),
  task2Id: z.string().min(3),
  topic: z.string().min(2),
  keywords: z.array(z.string().min(2)).min(3),
  scopeVi: z.string().min(10),
  requirementVi: z.string().min(10),
  recommendedApproachVi: z.string().min(10),
  branches: z.array(IdeaBranchSchema).min(2),
  topicVocabulary: z.array(z.string().min(2)).min(4),
  sentenceFramesEn: z.array(z.string().min(8)).min(3),
  vietToEnBridge: z.object({
    simpleIdeaVi: z.string().min(10),
    clearSentenceEn: z.string().min(10),
    developedParagraphEn: z.string().min(40),
  }),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type WritingTask2IdeaMap = z.infer<typeof WritingTask2IdeaMapSchema>;

// 8. Sentence & Paragraph Lab Exercise
export const SentenceLabCategorySchema = z.enum([
  "simple_sentence",
  "compound_sentence",
  "complex_sentence",
  "error_correction",
  "vi_to_en",
  "sentence_combining",
  "sentence_rewrite",
  "paraphrase",
  "argument_expansion",
  "topic_sentence",
  "explanation_sentence",
  "example_sentence",
  "full_paragraph",
]);

export const SentenceLabExerciseSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(3),
  category: SentenceLabCategorySchema,
  difficulty: DifficultyBandSchema,
  instructionVi: z.string().min(8),
  promptInput: z.string().min(5),
  weakExampleEn: z.string().min(5),
  clearExampleEn: z.string().min(5),
  flexibleExampleEn: z.string().min(5),
  whyBetterVi: z.string().min(20),
  acceptableAnswers: z.array(z.string().min(5)).min(1),
  errorCategory: z.string().min(2),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type SentenceLabExercise = z.infer<typeof SentenceLabExerciseSchema>;

// 9. Reading Skill Training Drill (10 core skills)
export const ReadingSkillDrillSchema = z.object({
  id: z.string().min(3),
  skillKey: z.enum([
    "skimming",
    "scanning",
    "main_ideas",
    "locating_evidence",
    "recognising_paraphrase",
    "reference_words",
    "inference",
    "authors_opinion",
    "word_limits",
    "time_management",
  ]),
  title: z.string().min(3),
  explanationVi: z.string().min(30),
  pitfallVi: z.string().min(15),
  items: z
    .array(
      z.object({
        id: z.string().min(2),
        miniTextEn: z.string().min(25),
        questionPrompt: z.string().min(6),
        options: z.array(z.string()).optional(),
        acceptedAnswers: z.array(z.string().min(1)).min(1),
        explanationVi: z.string().min(15),
      }),
    )
    .min(3),
  provenance: ProvenanceSchema,
  validationStatus: ValidationStatusSchema,
});
export type ReadingSkillDrill = z.infer<typeof ReadingSkillDrillSchema>;
