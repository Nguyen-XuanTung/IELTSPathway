import { z } from "zod";

export const CefrBandEstimateSchema = z.enum([
  "foundation",
  "developing",
  "independent",
  "advanced",
]);
export type CefrBandEstimate = z.infer<typeof CefrBandEstimateSchema>;

export const SupportLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export type SupportLevel = z.infer<typeof SupportLevelSchema>;

export const DiscoveryGenreSchema = z.enum([
  "slice_of_life",
  "mystery",
  "detective",
  "adventure",
  "science_fiction",
  "fantasy",
  "comedy",
  "friendship",
  "university_life",
  "technology",
  "historical_fiction",
  "travel",
  "survival_safe",
  "psychological_fiction",
  "family",
  "workplace",
  "moral_dilemmas",
  "folk_tales",
  "animals",
  "everyday_misunderstandings",
]);

export const KnowledgeDomainSchema = z.enum([
  "astronomy",
  "physics",
  "biology",
  "human_body",
  "psychology",
  "neuroscience",
  "nature",
  "animals",
  "environment",
  "history",
  "geography",
  "culture",
  "economics",
  "technology",
  "artificial_intelligence",
  "mathematics",
  "engineering",
  "philosophy",
  "everyday_science",
  "life_skills",
]);

export const PhraseCategorySchema = z.enum([
  "phrasal_verbs",
  "collocations",
  "lexical_chunks",
  "common_expressions",
  "conversational_patterns",
  "academic_phrases",
  "cause_and_effect",
  "comparison_structures",
  "storytelling_expressions",
  "expressions_of_uncertainty",
  "descriptions_of_feelings",
  "everyday_requests",
]);

export const MeaningChunkSchema = z.object({
  chunkEn: z.string().min(2),
  roleOrMeaningVi: z.string().min(3),
  simpleNoteEn: z.string().optional(),
});
export type MeaningChunk = z.infer<typeof MeaningChunkSchema>;

export const MeaningCheckOptionSchema = z.object({
  id: z.string().min(1),
  textEn: z.string().min(2),
  visualId: z.string().optional(),
});

export const MeaningCheckQuestionSchema = z.object({
  id: z.string().min(2),
  type: z.enum([
    "event_order",
    "paraphrase_match",
    "picture_match",
    "cause_effect",
    "inference",
    "prediction",
    "short_retell",
  ]),
  promptEn: z.string().min(5),
  promptVi: z.string().min(5),
  options: z.array(MeaningCheckOptionSchema).optional(),
  correctOptionId: z.string().optional(),
  sampleAnswerEn: z.string().optional(),
  explanationSimpleEn: z.string().min(5),
  explanationVi: z.string().min(5),
});
export type MeaningCheckQuestion = z.infer<typeof MeaningCheckQuestionSchema>;

export const VocabInSegmentNoteSchema = z.object({
  termEn: z.string().min(2),
  meaningInContextVi: z.string().min(2),
  simpleEn: z.string().min(3),
  collocationEn: z.string().optional(),
  commonMistakeVi: z.string().optional(),
});

export const ThinkInEnglishSegmentSchema = z.object({
  id: z.string().min(2),
  contextEn: z.string().optional(),
  contextVi: z.string().optional(),
  visualId: z.string().optional(),
  originalEn: z.string().min(8),
  simpleEn: z.string().min(6),
  meaningChunks: z.array(MeaningChunkSchema).min(2),
  viMeaning: z.string().min(5),
  vocabNotes: z.array(VocabInSegmentNoteSchema).optional().default([]),
  grammarNoteVi: z.string().optional(),
  culturalNoteVi: z.string().optional(),
  meaningCheck: MeaningCheckQuestionSchema.optional(),
});
export type ThinkInEnglishSegment = z.infer<typeof ThinkInEnglishSegmentSchema>;

export const IeltsBridgeLinkSchema = z.object({
  readingTopicSlug: z.string().optional(),
  writingTask2PromptEn: z.string().optional(),
  writingTask2Id: z.string().optional(),
  speakingPart1Topic: z.string().optional(),
  speakingPart3Questions: z.array(z.string()).default([]),
  playbookIdeaKeywords: z.array(z.string()).default([]),
  playbookSentencePatterns: z.array(z.string()).default([]),
});
export type IeltsBridgeLink = z.infer<typeof IeltsBridgeLinkSchema>;

export const DiscoveryVisualAssetSchema = z.object({
  id: z.string().min(3),
  svgPath: z.string().regex(/^\/assets\/visuals\/discovery\/[a-z0-9_-]+\.svg$/i),
  kind: z.enum([
    "motion_comparison",
    "timeline",
    "storyboard",
    "scene",
    "science_diagram",
    "before_after",
  ]),
  isFictionalIllustration: z.boolean(),
  source: z.string().min(3),
  author: z.string().min(2),
  license: z.string().min(3),
  altEn: z.string().min(5),
  altVi: z.string().min(5),
  captionEn: z.string().min(4),
  depictedConcepts: z.array(z.string().min(2)).min(1),
  semanticAuditStatus: z.literal("verified_automated_and_editorial"),
});
export type DiscoveryVisualAsset = z.infer<typeof DiscoveryVisualAssetSchema>;

export const CaptionAvailabilitySchema = z.enum([
  "english_manual",
  "english_auto",
  "vietnamese_manual",
  "auto_translate_only",
  "none",
  "player_controlled_unverified",
]);

export const DiscoveryVideoSchema = z.object({
  id: z.string().min(3),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  canonicalUrl: z.string().regex(/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/),
  title: z.string().min(3),
  channel: z.string().min(2),
  durationLabel: z.string().min(3),
  durationMinutes: z.number().min(0).max(180),
  topic: z.string().min(2),
  categoryKey: z.string().min(2),
  language: z.literal("en"),
  accent: z.enum(["british", "american", "international", "mixed", "unverified"]),
  estimatedDifficulty: CefrBandEstimateSchema,
  speechRate: z.enum(["slow_clear", "moderate", "natural_fast", "unverified"]),
  captionAvailability: CaptionAvailabilitySchema,
  captionLanguages: z.array(z.string()).default(["en"]),
  captionSourceNoteVi: z.string().min(5),
  embedStatus: z.enum(["verified_oembed", "fallback_external_only"]),
  availability: z.literal("available"),
  verificationScope: z.enum([
    "oembed_and_description_verified",
    "oembed_metadata_verified_content_unwatched",
  ]),
  lastVerifiedDate: z.string().min(8),
  warmUpSimpleEn: z.string().min(8),
  warmUpVi: z.string().min(8),
  summaryEn: z.string().min(12),
  summaryVi: z.string().min(12),
  learningObjectivesVi: z.array(z.string().min(4)).min(1),
  usefulChunks: z
    .array(
      z.object({
        chunkEn: z.string().min(2),
        simpleEn: z.string().min(4),
        viMeaning: z.string().min(3),
        exampleEn: z.string().min(5),
        exampleVi: z.string().min(5),
        collocationEn: z.string().optional(),
      }),
    )
    .min(3),
  meaningChecks: z.array(MeaningCheckQuestionSchema).min(1),
  shadowingPrompts: z
    .array(
      z.object({
        id: z.string().min(2),
        sentenceEn: z.string().min(5),
        prosodyNoteVi: z.string().min(5),
        viMeaning: z.string().min(5),
      }),
    )
    .min(1),
  retellingPrompts: z.array(z.string().min(5)).min(1),
  discussionPrompts: z.array(z.string().min(5)).min(1),
  ieltsBridge: IeltsBridgeLinkSchema,
});
export type DiscoveryVideo = z.infer<typeof DiscoveryVideoSchema>;

export const DiscoveryStoryEditionSchema = z.object({
  level: CefrBandEstimateSchema,
  wordCount: z.number().int().min(30),
  estimatedMinutes: z.number().int().min(1),
  lexicalCoverageHintVi: z.string().min(5),
  paragraphs: z.array(ThinkInEnglishSegmentSchema).min(2),
});

export const DiscoveryStorySchema = z.object({
  id: z.string().min(3),
  slug: z.string().min(3),
  title: z.string().min(3),
  genre: DiscoveryGenreSchema,
  topicTags: z.array(z.string().min(2)).min(1),
  summaryEn: z.string().min(10),
  summaryVi: z.string().min(10),
  settingEn: z.string().min(4),
  characters: z.array(z.string().min(2)).min(1),
  primaryLevel: CefrBandEstimateSchema,
  editions: z.array(DiscoveryStoryEditionSchema).min(1).max(4),
  coverVisualId: z.string().optional(),
  targetChunks: z.array(z.string().min(2)).min(2),
  comprehensionQuestions: z.array(MeaningCheckQuestionSchema).min(1),
  retellingPrompts: z.array(z.string().min(5)).min(1),
  ieltsBridge: IeltsBridgeLinkSchema,
  license: z.literal("IELTS Pathway Original Content"),
});
export type DiscoveryStory = z.infer<typeof DiscoveryStorySchema>;

export const SerialChapterSchema = z.object({
  id: z.string().min(3),
  chapterNumber: z.number().int().min(1),
  title: z.string().min(3),
  level: CefrBandEstimateSchema,
  wordCount: z.number().int().min(40),
  estimatedMinutes: z.number().int().min(1),
  previousRecapSimpleEn: z.string().min(4),
  previousRecapVi: z.string().min(4),
  paragraphs: z.array(ThinkInEnglishSegmentSchema).min(2),
  comprehensionQuestions: z.array(MeaningCheckQuestionSchema).min(1),
  retellingPromptEn: z.string().min(5),
});
export type SerialChapter = z.infer<typeof SerialChapterSchema>;

export const SerialStorySchema = z.object({
  id: z.string().min(3),
  seriesId: z.string().min(3),
  title: z.string().min(3),
  genre: DiscoveryGenreSchema,
  primaryLevel: CefrBandEstimateSchema,
  premiseEn: z.string().min(10),
  premiseVi: z.string().min(10),
  coverVisualId: z.string().optional(),
  storyBible: z.object({
    characters: z
      .array(
        z.object({
          name: z.string().min(2),
          roleEn: z.string().min(2),
          traitsEn: z.string().min(3),
        }),
      )
      .min(2),
    relationshipsEn: z.array(z.string().min(4)).min(1),
    settingEn: z.string().min(4),
    timelineSummaryEn: z.string().min(6),
    coreConflictEn: z.string().min(6),
    targetVocabulary: z.array(z.string().min(2)).min(3),
    chapterLevels: z.array(CefrBandEstimateSchema).min(2),
  }),
  chapters: z.array(SerialChapterSchema).min(4),
});
export type SerialStory = z.infer<typeof SerialStorySchema>;

export const KnowledgeArticleSchema = z.object({
  id: z.string().min(3),
  kind: z.enum(["discover_world", "what_if"]),
  domain: KnowledgeDomainSchema,
  title: z.string().min(4),
  questionHookEn: z.string().min(6),
  questionHookVi: z.string().min(6),
  assumptionsEn: z.array(z.string()).default([]),
  isThoughtExperiment: z.boolean().default(false),
  safetyOrPhysicsNoteVi: z.string().optional(),
  level: CefrBandEstimateSchema,
  estimatedMinutes: z.number().int().min(1),
  visualId: z.string().min(3),
  sections: z.array(ThinkInEnglishSegmentSchema).min(2),
  calculationOrScienceCheckNoteEn: z.string().optional(),
  sources: z
    .array(
      z.object({
        title: z.string().min(3),
        publisher: z.string().min(2),
        url: z.string().optional(),
        scopeNoteVi: z.string().min(5),
      }),
    )
    .min(1),
  comprehensionQuestions: z.array(MeaningCheckQuestionSchema).min(1),
  discussionQuestionsEn: z.array(z.string().min(5)).min(1),
  ieltsBridge: IeltsBridgeLinkSchema,
});
export type KnowledgeArticle = z.infer<typeof KnowledgeArticleSchema>;

export const ContextualPhraseEntrySchema = z.object({
  id: z.string().min(3),
  headwordOrChunkEn: z.string().min(2),
  category: PhraseCategorySchema,
  topic: z.string().min(2),
  level: CefrBandEstimateSchema,
  originalSentenceEn: z.string().min(6),
  meaningInContextVi: z.string().min(3),
  simpleEnDefinition: z.string().min(5),
  pronunciationTipEn: z.string().min(2),
  collocations: z.array(z.string().min(2)).min(1),
  secondExampleEn: z.string().min(6),
  secondExampleVi: z.string().min(5),
  commonMistakeVi: z.string().min(5),
  relatedSenseGroupKey: z.string().optional(),
  relatedContentIds: z.array(z.string()).default([]),
  playbookLink: z
    .object({
      section: z.string().min(2),
      noteVi: z.string().min(3),
    })
    .optional(),
});
export type ContextualPhraseEntry = z.infer<typeof ContextualPhraseEntrySchema>;

export const ShadowingDrillItemSchema = z.object({
  id: z.string().min(3),
  topic: z.string().min(2),
  level: CefrBandEstimateSchema,
  textEn: z.string().min(6),
  chunkedDisplayEn: z.string().min(6),
  stressAndLinkingNoteVi: z.string().min(5),
  intonationNoteVi: z.string().min(5),
  simpleEn: z.string().min(5),
  viMeaning: z.string().min(5),
  relatedContentId: z.string().optional(),
});
export type ShadowingDrillItem = z.infer<typeof ShadowingDrillItemSchema>;

export const RetellFormatSchema = z.enum([
  "retell_30s",
  "retell_1m",
  "summary_3_sentences",
  "explain_to_beginner",
  "interesting_fact",
  "opinion",
  "explain_cause",
  "predict_outcome",
  "personal_comparison",
  "pros_cons",
]);

export const RetellDiscussItemSchema = z.object({
  id: z.string().min(3),
  format: RetellFormatSchema,
  titleVi: z.string().min(4),
  topic: z.string().min(2),
  level: CefrBandEstimateSchema,
  sourceContentId: z.string().optional(),
  promptEn: z.string().min(6),
  promptVi: z.string().min(6),
  keywordsEn: z.array(z.string().min(2)).min(2),
  simpleOutlineEn: z.array(z.string().min(4)).min(2),
  starterWhenStuckEn: z.string().min(4),
  usefulPhrasesEn: z.array(z.string().min(2)).min(2),
  sampleResponseEn: z.string().min(10),
  sampleResponseVi: z.string().min(10),
  linkedSpeakingPart: z.enum(["part1", "part2", "part3"]).optional(),
});
export type RetellDiscussItem = z.infer<typeof RetellDiscussItemSchema>;

export const MeaningExerciseTypeSchema = z.enum([
  "picture_matching",
  "situation_matching",
  "paraphrase_matching",
  "event_ordering",
  "cause_and_effect",
  "prediction",
  "inference",
  "retelling",
  "meaning_recall",
  "contextual_completion",
]);

export const MeaningExerciseItemSchema = z.object({
  id: z.string().min(3),
  type: MeaningExerciseTypeSchema,
  level: CefrBandEstimateSchema,
  topic: z.string().min(2),
  visualId: z.string().optional(),
  contextEn: z.string().min(5),
  promptEn: z.string().min(5),
  promptVi: z.string().min(5),
  options: z.array(MeaningCheckOptionSchema).min(2),
  correctOptionId: z.string().min(1),
  explanationSimpleEn: z.string().min(5),
  explanationVi: z.string().min(5),
  targetChunkEn: z.string().min(2),
});
export type MeaningExerciseItem = z.infer<typeof MeaningExerciseItemSchema>;

export const NarrowCollectionSchema = z.object({
  id: z.string().min(3),
  slug: z.string().min(3),
  titleEn: z.string().min(4),
  titleVi: z.string().min(4),
  themeDescriptionVi: z.string().min(8),
  targetChunks: z.array(z.string().min(2)).min(2),
  storyId: z.string().min(3),
  articleId: z.string().min(3),
  whatIfId: z.string().optional(),
  videoId: z.string().min(3),
  shadowingId: z.string().min(3),
  retellId: z.string().min(3),
  speakingPromptEn: z.string().min(6),
  writingPromptEn: z.string().min(8),
  playbookTopicKey: z.string().min(2),
});
export type NarrowCollection = z.infer<typeof NarrowCollectionSchema>;

export const DiscoverySearchEntrySchema = z.object({
  key: z.string().min(3),
  kind: z.enum([
    "video",
    "story",
    "serial",
    "discover_world",
    "what_if",
    "phrase",
    "collection",
  ]),
  id: z.string().min(2),
  title: z.string().min(2),
  subtitleVi: z.string().default(""),
  topic: z.string().min(2),
  level: CefrBandEstimateSchema,
  hasSubtitles: z.boolean().optional(),
  hasGradedEditions: z.boolean().optional(),
  route: z.string().min(1),
  packFile: z.string().optional(),
  searchTextNormalized: z.string().min(2),
});
export type DiscoverySearchEntry = z.infer<typeof DiscoverySearchEntrySchema>;

export const DiscoveryCatalogSummarySchema = z.object({
  key: z.string(),
  id: z.string(),
  kind: z.enum(["video", "story", "serial", "discover_world", "what_if"]),
  title: z.string(),
  subtitleVi: z.string(),
  topic: z.string(),
  genreOrDomain: z.string(),
  level: CefrBandEstimateSchema,
  estimatedMinutes: z.number(),
  packFile: z.string(),
  visualId: z.string().optional(),
  extra: z.record(z.unknown()).default({}),
});
export type DiscoveryCatalogSummary = z.infer<typeof DiscoveryCatalogSummarySchema>;

export const DiscoveryMasterIndexSchema = z.object({
  version: z.string(),
  generatedAt: z.string(),
  counts: z.object({
    videos: z.number().int().min(0),
    storiesUnique: z.number().int().min(0),
    storyGradedEditions: z.number().int().min(0),
    serials: z.number().int().min(0),
    serialChapters: z.number().int().min(0),
    discoverWorld: z.number().int().min(0),
    whatIf: z.number().int().min(0),
    contextualPhrases: z.number().int().min(0),
    shadowingDrills: z.number().int().min(0),
    retellDiscussItems: z.number().int().min(0),
    meaningExercises: z.number().int().min(0),
    narrowCollections: z.number().int().min(0),
    discoveryVisuals: z.number().int().min(0),
  }),
  packManifest: z.object({
    videos: z.array(z.string()),
    stories: z.array(z.string()),
    serials: z.array(z.string()),
    world: z.array(z.string()),
    whatIf: z.array(z.string()),
    phrases: z.array(z.string()),
    shadowing: z.array(z.string()),
    retell: z.array(z.string()),
    exercises: z.array(z.string()),
  }),
  summaries: z.array(DiscoveryCatalogSummarySchema),
  narrowCollections: z.array(NarrowCollectionSchema),
});
export type DiscoveryMasterIndex = z.infer<typeof DiscoveryMasterIndexSchema>;
