import { z } from "zod";
import { SentencePairSchema } from "./bilingual.js";
import { Task1VisualSpecSchema } from "./content.js";

export const PlaybookSkillSchema = z.enum([
  "writing_task_1",
  "writing_task_2",
  "speaking_part_1",
  "speaking_part_2",
  "speaking_part_3",
]);
export type PlaybookSkill = z.infer<typeof PlaybookSkillSchema>;

export const Task1GroupKeySchema = z.enum([
  "line_graph",
  "bar_chart",
  "pie_chart",
  "table",
  "mixed_charts",
  "dynamic_charts",
  "static_charts",
  "process_diagram",
  "natural_process",
  "manufacturing_process",
  "map_layout",
  "multiple_maps",
]);
export type Task1GroupKey = z.infer<typeof Task1GroupKeySchema>;

export const Task2GroupKeySchema = z.enum([
  "agree_or_disagree",
  "to_what_extent",
  "discuss_both_views",
  "advantages_disadvantages",
  "outweigh",
  "causes_solutions",
  "problems_solutions",
  "positive_or_negative",
  "direct_questions",
  "two_part_questions",
  "mixed_questions",
]);
export type Task2GroupKey = z.infer<typeof Task2GroupKeySchema>;

export const SpeakingPart1GroupKeySchema = z.enum([
  "likes_dislikes",
  "habits_routines",
  "past_vs_present",
  "preferences_choices",
  "frequency",
  "future_intentions",
]);
export type SpeakingPart1GroupKey = z.infer<typeof SpeakingPart1GroupKeySchema>;

export const SpeakingPart2GroupKeySchema = z.enum([
  "chronological_experience",
  "person_portrait_episode",
  "place_spatial_memory",
  "object_tech_utility",
]);
export type SpeakingPart2GroupKey = z.infer<typeof SpeakingPart2GroupKeySchema>;

export const SpeakingPart3GroupKeySchema = z.enum([
  "opinion",
  "comparison",
  "cause",
  "solution",
  "future_prediction",
  "advantages_disadvantages",
  "individual_and_society",
]);
export type SpeakingPart3GroupKey = z.infer<typeof SpeakingPart3GroupKeySchema>;

export const TemplateSectionSchema = z.object({
  key: z.string().min(2),
  labelVi: z.string().min(2),
  purposeVi: z.string().min(5),
  templateEn: z.string().min(5),
  translationVi: z.string().min(5),
  fixedPhrases: z.array(z.string().min(2)).min(1),
});
export type TemplateSection = z.infer<typeof TemplateSectionSchema>;

export const VariableSlotSchema = z.object({
  slot: z.string().min(2),
  meaningVi: z.string().min(3),
  sampleFillEn: z.string().min(2),
  sampleFillVi: z.string().min(2),
});
export type VariableSlot = z.infer<typeof VariableSlotSchema>;

export const PlaybookTemplateSchema = z.object({
  id: z.string().min(3),
  skill: PlaybookSkillSchema,
  groupKey: z.string().min(2),
  groupTitleVi: z.string().min(3),
  groupTitleEn: z.string().min(3),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  levelLabelVi: z.string().min(3),
  isRecommendedDefault: z.boolean(),
  explanationVi: z.string().min(20),
  sections: z.array(TemplateSectionSchema).min(2),
  fullTemplateEn: z.string().min(20),
  fullTranslationVi: z.string().min(20),
  variableSlots: z.array(VariableSlotSchema).min(2),
  whenToUseVi: z.string().min(10),
  whenNotToUseVi: z.string().min(10),
  appliedExample: z.object({
    promptEn: z.string().min(10),
    promptVi: z.string().min(10),
    filledOutputEn: z.string().min(20),
    filledSentences: z.array(SentencePairSchema).min(2),
    analysisVi: z.string().min(10),
  }),
  commonMistakesVi: z.array(z.string().min(8)).min(2),
  adaptationDrill: z.object({
    promptVi: z.string().min(8),
    newPromptEn: z.string().min(10),
    newPromptVi: z.string().min(10),
    slotHintsVi: z.array(z.string().min(5)).min(2),
    sampleAdaptedEn: z.string().min(20),
    sampleAdaptedVi: z.string().min(20),
  }),
  testedPromptIds: z.array(z.string().min(3)).min(5),
  boundaryPromptTest: z.object({
    promptEn: z.string().min(10),
    promptVi: z.string().min(10),
    whyUnsuitableVi: z.string().min(10),
    recommendedAlternativeGroupKey: z.string().min(2),
  }),
});
export type PlaybookTemplate = z.infer<typeof PlaybookTemplateSchema>;

// Writing Task 1 Phrase & Grammar Banks
export const Task1BanksSchema = z.object({
  introductionBank: z.array(
    z.object({
      id: z.string().min(3),
      groupKeys: z.array(Task1GroupKeySchema).min(1),
      patternEn: z.string().min(10),
      translationVi: z.string().min(10),
      completeExampleEn: z.string().min(15),
      completeExampleVi: z.string().min(15),
      ruleNoteVi: z.string().min(10),
    }),
  ).min(8),
  overviewBank: z.array(
    z.object({
      id: z.string().min(3),
      chartCategory: z.enum(["dynamic", "static", "mixed", "process", "map"]),
      titleVi: z.string().min(5),
      patternEn: z.string().min(12),
      translationVi: z.string().min(12),
      whenToUseVi: z.string().min(10),
      whenNotToUseVi: z.string().min(10),
      exampleEn: z.string().min(15),
      exampleVi: z.string().min(15),
    }),
  ).min(9),
  bodyBank: z.array(
    z.object({
      id: z.string().min(3),
      category: z.enum([
        "increase",
        "decrease",
        "fluctuation",
        "stability",
        "peak",
        "trough",
        "comparison",
        "difference",
        "proportion",
        "approximation",
        "time_change",
        "location_change",
        "process_sequence",
        "passive_voice",
      ]),
      titleVi: z.string().min(4),
      patterns: z.array(
        z.object({
          en: z.string().min(8),
          vi: z.string().min(8),
          exampleEn: z.string().min(12),
          exampleVi: z.string().min(12),
          noteVi: z.string().min(5),
        }),
      ).min(2),
    }),
  ).min(14),
  grammarContrasts: z.array(
    z.object({
      id: z.string().min(3),
      pairTitle: z.string().min(5),
      ruleVi: z.string().min(15),
      wrongEn: z.string().min(8),
      wrongMeaningVi: z.string().min(8),
      rightEn: z.string().min(8),
      rightVi: z.string().min(8),
    }),
  ).min(6),
});
export type Task1Banks = z.infer<typeof Task1BanksSchema>;

// Flagship Playbook Writing Samples
export const PlaybookTask1SampleSchema = z.object({
  id: z.string().min(4),
  groupKey: Task1GroupKeySchema,
  title: z.string().min(5),
  topic: z.string().min(2),
  difficulty: z.enum(["5.5", "6.0", "6.5", "7.0", "7.5"]),
  isDynamic: z.boolean(),
  promptEn: z.string().min(20),
  promptVi: z.string().min(20),
  visualSpec: Task1VisualSpecSchema,
  keyFeaturesVi: z.array(z.string().min(8)).min(2),
  groupingNoteVi: z.string().min(10),
  essayEn: z.string().min(100),
  annotatedSentences: z.array(
    SentencePairSchema.extend({
      section: z.enum(["intro", "overview", "body1", "body2"]),
      roleVi: z.string().min(4),
    }),
  ).min(5),
});
export type PlaybookTask1Sample = z.infer<typeof PlaybookTask1SampleSchema>;

export const PlaybookTask2SampleSchema = z.object({
  id: z.string().min(4),
  groupKey: Task2GroupKeySchema,
  stanceTag: z.enum([
    "full_agree",
    "full_disagree",
    "partial_agree",
    "balanced_opinion",
    "positive",
    "negative",
    "mixed",
    "analytical",
  ]),
  title: z.string().min(5),
  topicKey: z.string().min(2),
  difficulty: z.enum(["5.5", "6.0", "6.5", "7.0", "7.5"]),
  promptEn: z.string().min(20),
  promptVi: z.string().min(20),
  recognitionGuideVi: z.string().min(10),
  stanceGuideVi: z.string().min(10),
  argumentSelectionVi: z.string().min(10),
  paragraphPlanVi: z.array(z.string().min(8)).min(4),
  offTopicTrapsVi: z.array(z.string().min(8)).min(2),
  essayEn: z.string().min(150),
  annotatedSentences: z.array(
    SentencePairSchema.extend({
      paragraph: z.enum(["intro", "body1", "body2", "conclusion"]),
      roleVi: z.string().min(4),
    }),
  ).min(8),
  adaptationPromptEn: z.string().min(15),
  adaptationPromptVi: z.string().min(15),
});
export type PlaybookTask2Sample = z.infer<typeof PlaybookTask2SampleSchema>;

// Paragraph Builder (5 Models)
export const ParagraphModelSchema = z.object({
  id: z.enum(["basic_meer", "peel", "cause_effect", "comparison", "counter_rebuttal"]),
  titleVi: z.string().min(4),
  titleEn: z.string().min(4),
  summaryVi: z.string().min(15),
  flexibilityNoteVi: z.string().min(15),
  steps: z.array(
    z.object({
      key: z.string().min(2),
      labelEn: z.string().min(2),
      labelVi: z.string().min(2),
      guideVi: z.string().min(8),
      starterFramesEn: z.array(z.string().min(4)).min(1),
    }),
  ).min(3),
  examples: z.array(
    z.object({
      id: z.string().min(3),
      topicKey: z.string().min(2),
      topicTitleVi: z.string().min(3),
      ideaSummaryVi: z.string().min(10),
      frameHintEn: z.string().min(10),
      paragraphEn: z.string().min(50),
      sentences: z.array(
        SentencePairSchema.extend({
          stepKey: z.string().min(2),
        }),
      ).min(3),
      clozeTextEn: z.string().min(30),
      clozeAnswers: z.array(z.string().min(1)).min(2),
      alternativeRewriteEn: z.string().min(40),
      alternativeRewriteVi: z.string().min(40),
    }),
  ).min(4),
  unseenPracticePrompts: z.array(
    z.object({
      promptEn: z.string().min(15),
      promptVi: z.string().min(15),
      targetIdeaVi: z.string().min(8),
    }),
  ).min(2),
});
export type ParagraphModel = z.infer<typeof ParagraphModelSchema>;

// Idea Bank (42 Topics, 840+ Arguments, 15 Lenses)
export const IdeaAngleSchema = z.enum([
  "time",
  "cost",
  "convenience",
  "accessibility",
  "health",
  "education",
  "employment",
  "productivity",
  "safety",
  "environment",
  "equality",
  "freedom",
  "privacy",
  "social_relationships",
  "long_term_consequences",
]);
export type IdeaAngle = z.infer<typeof IdeaAngleSchema>;

export const IdeaBankItemSchema = z.object({
  id: z.string().min(4),
  topicKey: z.string().min(2),
  topicTitleVi: z.string().min(2),
  topicTitleEn: z.string().min(2),
  linkedTopicChapterId: z.string().optional(),
  stance: z.enum(["pro", "con", "cause", "solution", "balanced"]),
  angles: z.array(IdeaAngleSchema).min(1),
  keywords: z.array(z.string().min(2)).min(3),
  claimVi: z.string().min(8),
  claimEn: z.string().min(10),
  explanationEn: z.string().min(12),
  explanationVi: z.string().min(12),
  mechanismEn: z.string().min(12),
  mechanismVi: z.string().min(12),
  exampleKind: z.enum(["general_observation", "hypothetical"]),
  exampleEn: z.string().min(12),
  exampleVi: z.string().min(12),
  counterpointEn: z.string().min(8).optional(),
  counterpointVi: z.string().min(8).optional(),
  collocations: z.array(
    z.object({
      en: z.string().min(3),
      vi: z.string().min(2),
    }),
  ).min(2),
  suitableQuestionTypes: z.array(Task2GroupKeySchema).min(1),
  whenNotToUseVi: z.string().min(8),
});
export type IdeaBankItem = z.infer<typeof IdeaBankItemSchema>;

export const IdeaBankIndexEntrySchema = z.object({
  id: z.string(),
  topicKey: z.string(),
  topicTitleVi: z.string(),
  topicTitleEn: z.string(),
  batchFile: z.string(),
  stance: z.enum(["pro", "con", "cause", "solution", "balanced"]),
  angles: z.array(IdeaAngleSchema),
  keywords: z.array(z.string()),
  claimVi: z.string(),
  claimEn: z.string(),
  suitableQuestionTypes: z.array(Task2GroupKeySchema),
});
export type IdeaBankIndexEntry = z.infer<typeof IdeaBankIndexEntrySchema>;

// Speaking Part 1 & Part 3 Playbook Samples
export const PlaybookSpeakingPart1SampleSchema = z.object({
  id: z.string().min(4),
  groupKey: SpeakingPart1GroupKeySchema,
  topic: z.string().min(2),
  questionEn: z.string().min(6),
  questionVi: z.string().min(6),
  answerEn: z.string().min(15),
  answerVi: z.string().min(15),
  breakdown: z.object({
    directEn: z.string().min(4),
    directVi: z.string().min(4),
    reasonEn: z.string().min(4),
    reasonVi: z.string().min(4),
    exampleEn: z.string().optional(),
    exampleVi: z.string().optional(),
  }),
  shortNaturalOptionEn: z.string().min(8),
  shortNaturalOptionVi: z.string().min(8),
});
export type PlaybookSpeakingPart1Sample = z.infer<typeof PlaybookSpeakingPart1SampleSchema>;

export const PlaybookSpeakingPart3SampleSchema = z.object({
  id: z.string().min(4),
  groupKey: SpeakingPart3GroupKeySchema,
  topic: z.string().min(2),
  questionEn: z.string().min(8),
  questionVi: z.string().min(8),
  hedgingPhrases: z.array(z.string().min(3)).min(1),
  answerEn: z.string().min(25),
  sentences: z.array(SentencePairSchema).min(2),
  ideaLogicVi: z.string().min(10),
});
export type PlaybookSpeakingPart3Sample = z.infer<typeof PlaybookSpeakingPart3SampleSchema>;

// Personal Story Bank (32+ Editable Stories) & Cue Card Mapper (300+)
export const PersonalStoryGroupSchema = z.enum([
  "people",
  "places",
  "objects",
  "experiences",
  "hobbies_tech",
]);

export const PersonalStoryBlueprintSchema = z.object({
  id: z.string().min(4),
  group: PersonalStoryGroupSchema,
  groupLabelVi: z.string().min(3),
  titleVi: z.string().min(4),
  titleEn: z.string().min(4),
  isNarrativeChronological: z.boolean(),
  summaryVi: z.string().min(15),
  memoryKeywords: z.array(
    z.object({
      en: z.string().min(2),
      vi: z.string().min(2),
    }),
  ).min(5),
  oneMinuteOutlineVi: z.array(z.string().min(4)).min(5),
  editableSlots: z.array(
    z.object({
      key: z.string().min(2),
      labelVi: z.string().min(3),
      placeholderVi: z.string().min(3),
      illustrativeDefaultEn: z.string().min(2),
      illustrativeDefaultVi: z.string().min(2),
      isUnconfirmedPlaceholder: z.boolean(),
    }),
  ).min(3),
  accessibleVersionEn: z.string().min(60),
  accessibleSentences: z.array(SentencePairSchema).min(4),
  fullSpeakingVersionEn: z.string().min(90),
  fullSentences: z.array(SentencePairSchema).min(5),
  reusableChunks: z.array(
    z.object({
      en: z.string().min(3),
      vi: z.string().min(3),
    }),
  ).min(4),
  followUpQuestions: z.array(
    z.object({
      questionEn: z.string().min(8),
      questionVi: z.string().min(8),
      sampleAnswerEn: z.string().min(15),
      sampleAnswerVi: z.string().min(15),
    }),
  ).min(3),
  blindRecallPromptsVi: z.array(z.string().min(5)).min(4),
});
export type PersonalStoryBlueprint = z.infer<typeof PersonalStoryBlueprintSchema>;

export const CueCardMappingSchema = z.object({
  id: z.string().min(4),
  sourcePart2Id: z.string().optional(),
  category: z.string().min(2),
  cuePromptEn: z.string().min(10),
  cuePromptVi: z.string().min(10),
  bulletPointsEn: z.array(z.string().min(3)).min(3),
  primaryStoryId: z.string().min(4),
  secondaryStoryId: z.string().min(4).optional(),
  focusShiftVi: z.string().min(15),
  openingPivotEn: z.string().min(12),
  openingPivotVi: z.string().min(12),
  bulletAdjustmentsVi: z.array(z.string().min(6)).min(3),
  trapToAvoidVi: z.string().min(10),
});
export type CueCardMapping = z.infer<typeof CueCardMappingSchema>;

// Sentence Bank (19 Categories, 600+ Frames)
export const SentenceBankCategorySchema = z.enum([
  "introducing_opinion",
  "expressing_agreement",
  "expressing_disagreement",
  "explaining_reasons",
  "giving_examples",
  "expressing_consequences",
  "comparing",
  "contrasting",
  "conceding",
  "suggesting_solutions",
  "expressing_uncertainty",
  "describing_changes",
  "describing_processes",
  "describing_experiences",
  "expressing_preferences",
  "describing_feelings",
  "making_predictions",
  "paraphrasing",
  "concluding",
]);
export type SentenceBankCategory = z.infer<typeof SentenceBankCategorySchema>;

export const SentenceBankItemSchema = z.object({
  id: z.string().min(4),
  category: SentenceBankCategorySchema,
  categoryLabelVi: z.string().min(3),
  register: z.enum(["academic_writing", "spoken_natural", "both"]),
  patternEn: z.string().min(6),
  meaningVi: z.string().min(4),
  grammarFormula: z.string().min(4),
  fixedParts: z.array(z.string().min(2)).min(1),
  variableSlots: z.array(z.string().min(2)).min(1),
  exampleEn: z.string().min(10),
  exampleVi: z.string().min(10),
  suitableContextVi: z.string().min(8),
  commonMistakeVi: z.string().min(8),
  simplerAlternativeEn: z.string().min(6),
  simplerAlternativeVi: z.string().min(6),
  naturalVariantEn: z.string().min(6),
  naturalVariantVi: z.string().min(6),
});
export type SentenceBankItem = z.infer<typeof SentenceBankItemSchema>;

// Emergency Kits
export const EmergencyKitsSchema = z.object({
  speakingKit: z.array(
    z.object({
      id: z.string().min(3),
      situationKey: z.enum([
        "thinking_time",
        "clarification",
        "missing_word",
        "no_experience",
        "no_strong_opinion",
        "self_correction",
      ]),
      titleVi: z.string().min(4),
      examinerRuleVi: z.string().min(10),
      whenNotToOveruseVi: z.string().min(10),
      phrases: z.array(
        z.object({
          en: z.string().min(4),
          vi: z.string().min(4),
          contextVi: z.string().min(5),
          exampleEn: z.string().min(10),
          exampleVi: z.string().min(10),
        }),
      ).min(5),
    }),
  ).length(6),
  writingKit: z.object({
    tacticalGuides: z.array(
      z.object({
        id: z.string().min(3),
        titleVi: z.string().min(5),
        summaryVi: z.string().min(10),
        stepsVi: z.array(z.string().min(6)).min(3),
        quickExampleEn: z.string().min(10),
        quickExampleVi: z.string().min(10),
      }),
    ).min(10),
    timeStrategies: z.array(
      z.object({
        id: z.string().min(3),
        task: z.enum(["writing_task_1", "writing_task_2"]),
        titleVi: z.string().min(5),
        totalMinutes: z.number().int().positive(),
        minWords: z.number().int().positive(),
        phases: z.array(
          z.object({
            minuteRange: z.string().min(3),
            focusVi: z.string().min(6),
            priorityChecklistVi: z.string().min(6),
          }),
        ).min(3),
        lowTimeTriageVi: z.string().min(15),
      }),
    ).min(4),
  }),
});
export type EmergencyKits = z.infer<typeof EmergencyKitsSchema>;

// Memory Mode & 6-Stage Drills (10 Drill Types, 1,500+ Items)
export const PlaybookDrillTypeSchema = z.enum([
  "slot_cloze",
  "paragraph_order",
  "section_function",
  "vi_to_frame_en",
  "keyword_to_sentence",
  "prompt_to_outline",
  "cue_to_story",
  "keyword_retell",
  "slot_substitution",
  "paraphrase_reframe",
]);
export type PlaybookDrillType = z.infer<typeof PlaybookDrillTypeSchema>;

export const PlaybookDrillSchema = z.object({
  id: z.string().min(4),
  drillType: PlaybookDrillTypeSchema,
  stage: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  skill: PlaybookSkillSchema,
  groupKey: z.string().min(2),
  topic: z.string().min(2),
  promptVi: z.string().min(8),
  stimulusEn: z.string().min(5),
  stimulusVi: z.string().min(5),
  options: z.array(z.string().min(2)).optional(),
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  explanationVi: z.string().min(10),
});
export type PlaybookDrill = z.infer<typeof PlaybookDrillSchema>;

// Stage 6 Unseen Transfer Pack
export const UnseenTransferPackSchema = z.object({
  task1Prompts: z.array(
    z.object({
      id: z.string().min(4),
      groupKey: Task1GroupKeySchema,
      promptEn: z.string().min(20),
      promptVi: z.string().min(20),
      visualSpec: Task1VisualSpecSchema,
      expectedOverviewFocusVi: z.string().min(10),
    }),
  ).min(12),
  task2Prompts: z.array(
    z.object({
      id: z.string().min(4),
      groupKey: Task2GroupKeySchema,
      promptEn: z.string().min(20),
      promptVi: z.string().min(20),
      requiredPartsVi: z.array(z.string().min(5)).min(1),
      wrongTemplateWarningVi: z.string().min(10),
    }),
  ).min(12),
  speakingPrompts: z.array(
    z.object({
      id: z.string().min(4),
      part: z.enum(["part_1", "part_2", "part_3"]),
      groupKey: z.string().min(2),
      promptEn: z.string().min(10),
      promptVi: z.string().min(10),
      bulletPointsEn: z.array(z.string().min(3)).optional(),
      adaptationFocusVi: z.string().min(10),
    }),
  ).min(12),
});
export type UnseenTransferPack = z.infer<typeof UnseenTransferPackSchema>;

export const ReusedMappingsSchema = z.object({
  writingTask1: z.array(
    z.object({
      sourceId: z.string(),
      groupKey: Task1GroupKeySchema,
      isDynamic: z.boolean(),
      title: z.string(),
      topic: z.string(),
      difficulty: z.string(),
    }),
  ),
  writingTask2: z.array(
    z.object({
      sourceId: z.string(),
      groupKey: Task2GroupKeySchema,
      title: z.string(),
      topic: z.string(),
      difficulty: z.string(),
    }),
  ),
  speakingPart1: z.array(
    z.object({
      sourceGroupId: z.string(),
      questionId: z.string(),
      groupKey: SpeakingPart1GroupKeySchema,
      topic: z.string(),
      questionEn: z.string(),
    }),
  ),
  speakingPart2: z.array(
    z.object({
      sourceId: z.string(),
      category: z.string(),
      groupKey: SpeakingPart2GroupKeySchema,
      recommendedStoryId: z.string(),
      title: z.string(),
    }),
  ),
  speakingPart3: z.array(
    z.object({
      sourceId: z.string(),
      groupKey: SpeakingPart3GroupKeySchema,
      topic: z.string(),
      questionEn: z.string(),
    }),
  ),
});
export type ReusedMappings = z.infer<typeof ReusedMappingsSchema>;

export const PlaybookMasterIndexSchema = z.object({
  version: z.number().int().positive(),
  generatedAt: z.string(),
  methodologyNoticeVi: z.string().min(20),
  counts: z.object({
    writingTask1Groups: z.number().int(),
    writingTask2Groups: z.number().int(),
    writingTemplatesTotal: z.number().int(),
    speakingTemplatesTotal: z.number().int(),
    totalTemplates: z.number().int(),
    task1SamplesReused: z.number().int(),
    task1SamplesNew: z.number().int(),
    task1SamplesTotal: z.number().int(),
    task2SamplesReused: z.number().int(),
    task2SamplesNew: z.number().int(),
    task2SamplesTotal: z.number().int(),
    writingTopicsCount: z.number().int(),
    ideaBankArguments: z.number().int(),
    sentenceBankEntries: z.number().int(),
    speakingPart1Reused: z.number().int(),
    speakingPart1New: z.number().int(),
    speakingPart1Total: z.number().int(),
    personalStoriesCount: z.number().int(),
    cueCardMappingsCount: z.number().int(),
    speakingPart3Reused: z.number().int(),
    speakingPart3New: z.number().int(),
    speakingPart3Total: z.number().int(),
    playbookDrillsCount: z.number().int(),
    unseenTransferPromptsCount: z.number().int(),
    reusedTotal: z.number().int(),
    translationEnrichedCount: z.number().int(),
    improvedCount: z.number().int(),
    brandNewCount: z.number().int(),
  }),
  templateSummaries: z.array(
    z.object({
      id: z.string(),
      skill: PlaybookSkillSchema,
      groupKey: z.string(),
      groupTitleVi: z.string(),
      level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      levelLabelVi: z.string(),
      isRecommendedDefault: z.boolean(),
      file: z.string(),
    }),
  ),
  topics: z.array(
    z.object({
      topicKey: z.string(),
      topicTitleVi: z.string(),
      topicTitleEn: z.string(),
      count: z.number().int(),
    }),
  ),
  drillBatches: z.array(z.string()),
  ideaBatches: z.array(z.string()),
  sentenceBatches: z.array(z.string()),
  storyBatches: z.array(z.string()),
  cueBatches: z.array(z.string()),
});
export type PlaybookMasterIndex = z.infer<typeof PlaybookMasterIndexSchema>;

// User Playbook Runtime Types
export const PlaybookLearningStatusSchema = z.enum([
  "unseen",
  "learning",
  "remembered_frame",
  "practiced_application",
  "can_adapt",
  "needs_review",
]);
export type PlaybookLearningStatus = z.infer<typeof PlaybookLearningStatusSchema>;

export const PlaybookTemplateRoleSchema = z.enum(["none", "default", "fallback"]);
export type PlaybookTemplateRole = z.infer<typeof PlaybookTemplateRoleSchema>;

export interface PlaybookErrorRemediationItem {
  id: string;
  source: "rule_based" | "needs_semantic_review";
  severity: "high" | "medium" | "low";
  category: string;
  userSentence: string;
  intendedMeaningVi: string;
  specificErrorVi: string;
  fixedSentenceEn: string;
  fixedSentenceVi: string;
  reasonVi: string;
  betterFrameEn: string;
  betterFrameVi: string;
  crossTopicExampleEn: string;
  crossTopicExampleVi: string;
}

export interface PlaybookCheckReport {
  taskType: "writing_task_1" | "writing_task_2" | "speaking_part_1" | "speaking_part_2" | "speaking_part_3";
  selectedGroupKey?: string;
  detectedGroupKey?: string;
  wordCount: number;
  unfinishedSlots: string[];
  ruleBasedErrors: PlaybookErrorRemediationItem[];
  warningsVi: string[];
  strengthsVi: string[];
  suggestedBetterOutlineVi: string[];
  semanticCheckDisclaimerVi: string;
}
