import type {
  DiagnosticPack,
  GrammarLesson,
  MicroExercise,
  PronunciationLesson,
  ReadingFullTest,
  ReadingPassage,
  SpeakingPart1Group,
  SpeakingPart2Card,
  SpeakingPart3Question,
  TopicChapter,
  UnseenReadinessPack,
  VocabEntry,
  WritingTask1Item,
  WritingTask2Item,
} from "../../shared/schemas/content.js";
import type {
  GrammarVisualSpec,
  PronunciationVisualSpec,
  ReadingSkillDrill,
  SentenceLabExercise,
  TopicVisualSpec,
  VisualSpeakingScenario,
  VocabVisualSpec,
  WritingTask2IdeaMap,
} from "../../shared/schemas/visuals.js";

export interface ContentArrayCollections {
  grammar: GrammarLesson[];
  vocabulary: VocabEntry[];
  writingTask1: WritingTask1Item[];
  writingTask2: WritingTask2Item[];
  wt2IdeaMaps: WritingTask2IdeaMap[];
  writingLab: SentenceLabExercise[];
  readingPassages: ReadingPassage[];
  readingTests: ReadingFullTest[];
  readingSkillDrills: ReadingSkillDrill[];
  speakingPart1: SpeakingPart1Group[];
  speakingPart2: SpeakingPart2Card[];
  speakingPart3: SpeakingPart3Question[];
  speakingVisuals: VisualSpeakingScenario[];
  pronunciation: PronunciationLesson[];
  pronunciationVisuals: PronunciationVisualSpec[];
  grammarVisuals: GrammarVisualSpec[];
  vocabVisuals: VocabVisualSpec[];
  topicVisuals: TopicVisualSpec[];
  topics: TopicChapter[];
  exercises: MicroExercise[];
}

export type ContentCollectionKey = keyof ContentArrayCollections;

export interface ContentSearchHit {
  id: string;
  skill: string;
  topic: string;
  difficulty: string;
  title: string;
  snippet: string;
}

export interface GrammarSummary {
  id: string;
  title: string;
  category: string;
  topic: string;
  difficulty: string;
  estimatedMinutes: number;
  objectives: string[];
}

export interface WritingTask1Summary {
  id: string;
  title: string;
  chartType: string;
  topic: string;
  difficulty: string;
  promptEn: string;
  provenance?: unknown;
}

export interface WritingTask2Summary {
  id: string;
  title: string;
  questionType: string;
  topic: string;
  difficulty: string;
  promptEn: string;
  provenance?: unknown;
}

export interface ReadingPassageSummary {
  id: string;
  title: string;
  subtitle: string;
  topic: string;
  difficulty: string;
  questionCount: number;
  questionTypes: string[];
  recommendedMinutes: number;
  provenance?: unknown;
}

export interface ContentStore {
  getCounts(): Record<string, number> | Promise<Record<string, number>>;
  getCollection<K extends ContentCollectionKey>(
    key: K,
  ): ContentArrayCollections[K] | Promise<ContentArrayCollections[K]>;
  getDiagnostic(): DiagnosticPack | null | Promise<DiagnosticPack | null>;
  getUnseenReadiness(): UnseenReadinessPack | null | Promise<UnseenReadinessPack | null>;
  getById(skill: string, id: string): unknown | Promise<unknown>;
  getIdeaMapByTask2Id(
    task2Id: string,
  ): WritingTask2IdeaMap | null | Promise<WritingTask2IdeaMap | null>;
  search(
    query: string,
    skillFilter?: string,
    limit?: number,
  ): ContentSearchHit[] | Promise<ContentSearchHit[]>;

  getGrammarSummaries(): GrammarSummary[] | Promise<GrammarSummary[]>;
  getWritingTask1Summaries(): WritingTask1Summary[] | Promise<WritingTask1Summary[]>;
  getWritingTask2Summaries(): WritingTask2Summary[] | Promise<WritingTask2Summary[]>;
  getReadingPassageSummaries(): ReadingPassageSummary[] | Promise<ReadingPassageSummary[]>;

  queryVocabulary(opts: {
    topic?: string;
    register?: string;
    difficulty?: string;
    q?: string;
    page: number;
    limit: number;
  }): { total: number; items: VocabEntry[] } | Promise<{ total: number; items: VocabEntry[] }>;

  queryExercises(opts: {
    targetSkill?: string;
    difficulty?: string;
    topic?: string;
    errorCategory?: string;
    page: number;
    limit: number;
  }): { total: number; items: MicroExercise[] } | Promise<{ total: number; items: MicroExercise[] }>;

  querySpeakingVisuals(opts: {
    theme?: string;
    page: number;
    limit: number;
  }):
    | { total: number; items: VisualSpeakingScenario[] }
    | Promise<{ total: number; items: VisualSpeakingScenario[] }>;

  getVocabVisualByVocabId(
    vocabId: string,
  ): VocabVisualSpec | null | Promise<VocabVisualSpec | null>;

  getByIds<K extends ContentCollectionKey>(
    collection: K,
    ids: string[],
  ): ContentArrayCollections[K] | Promise<ContentArrayCollections[K]>;

  getFirstItems<K extends ContentCollectionKey>(
    collection: K,
    opts: {
      topic?: string;
      difficulty?: string;
      subType?: string;
      extraKey?: string;
      limit: number;
    },
  ): ContentArrayCollections[K] | Promise<ContentArrayCollections[K]>;
}

export const SKILL_TO_COLLECTION: Record<string, ContentCollectionKey> = {
  grammar: "grammar",
  vocabulary: "vocabulary",
  writing_task_1: "writingTask1",
  writing_task_2: "writingTask2",
  reading: "readingPassages",
  reading_test: "readingTests",
  speaking_part_1: "speakingPart1",
  speaking_part_2: "speakingPart2",
  speaking_part_3: "speakingPart3",
  pronunciation: "pronunciation",
  topics: "topics",
  exercises: "exercises",
};
