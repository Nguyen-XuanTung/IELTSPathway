import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { stripVietnameseDiacritics } from "../../shared/utils/vietnameseSearch.js";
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
import type {
  ContentArrayCollections,
  ContentCollectionKey,
  ContentSearchHit,
  ContentStore,
  GrammarSummary,
  ReadingPassageSummary,
  WritingTask1Summary,
  WritingTask2Summary,
} from "./contentStore.js";

export interface ContentIndexItem {
  id: string;
  skill: string;
  topic: string;
  difficulty: string;
  title: string;
  body: string;
}

export interface ContentBank {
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
  diagnostic: DiagnosticPack | null;
  unseenReadiness: UnseenReadinessPack | null;
}

function readJsonFilesInDir<T>(dirPath: string, exclude: string[] = ["tests.json", "skill-drills.json"]): T[] {
  if (!fs.existsSync(dirPath)) return [];
  const files = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith(".json") && !exclude.includes(f))
    .sort();
  const items: T[] = [];
  for (const file of files) {
    const full = path.join(dirPath, file);
    const raw = fs.readFileSync(full, "utf-8");
    const parsed = JSON.parse(raw) as T | T[];
    if (Array.isArray(parsed)) {
      items.push(...parsed);
    } else if (parsed && typeof parsed === "object") {
      items.push(parsed);
    }
  }
  return items;
}

function readSingleJsonArray<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8")) as T[];
  return Array.isArray(parsed) ? parsed : [];
}

export function loadContentBank(rootDir?: string): ContentBank {
  const base = path.resolve(rootDir ?? "content");

  const grammar = readJsonFilesInDir<GrammarLesson>(path.join(base, "grammar"));
  const vocabulary = readJsonFilesInDir<VocabEntry>(path.join(base, "vocabulary"));
  const writingTask1 = readJsonFilesInDir<WritingTask1Item>(path.join(base, "writing-task1"));
  const writingTask2 = readJsonFilesInDir<WritingTask2Item>(path.join(base, "writing-task2"));
  const wt2IdeaMaps = readJsonFilesInDir<WritingTask2IdeaMap>(
    path.join(base, "writing-task2", "idea-maps"),
  );
  const writingLab = readJsonFilesInDir<SentenceLabExercise>(path.join(base, "writing-lab"));
  const readingPassages = readJsonFilesInDir<ReadingPassage>(path.join(base, "reading"));
  const readingTests = readSingleJsonArray<ReadingFullTest>(path.join(base, "reading", "tests.json"));
  const readingSkillDrills = readSingleJsonArray<ReadingSkillDrill>(
    path.join(base, "reading", "skill-drills.json"),
  );

  const speakingPart1 = readJsonFilesInDir<SpeakingPart1Group>(path.join(base, "speaking", "part1"));
  const speakingPart2 = readJsonFilesInDir<SpeakingPart2Card>(path.join(base, "speaking", "part2"));
  const speakingPart3 = readJsonFilesInDir<SpeakingPart3Question>(path.join(base, "speaking", "part3"));
  const speakingVisuals = readJsonFilesInDir<VisualSpeakingScenario>(
    path.join(base, "speaking", "visual"),
  );
  const pronunciation = readJsonFilesInDir<PronunciationLesson>(
    path.join(base, "speaking", "pronunciation"),
  );

  const visualsDir = path.join(base, "visuals");
  const pronunciationVisuals = readSingleJsonArray<PronunciationVisualSpec>(
    path.join(visualsDir, "pronunciation-visuals.json"),
  );
  const grammarVisuals = readSingleJsonArray<GrammarVisualSpec>(
    path.join(visualsDir, "grammar-visuals.json"),
  );
  const topicVisuals = readSingleJsonArray<TopicVisualSpec>(
    path.join(visualsDir, "topic-visuals.json"),
  );
  const vocabVisuals = fs.existsSync(visualsDir)
    ? fs
        .readdirSync(visualsDir)
        .filter((f) => f.startsWith("vocab-visuals") && f.endsWith(".json"))
        .sort()
        .flatMap((f) => readSingleJsonArray<VocabVisualSpec>(path.join(visualsDir, f)))
    : [];

  const topics = readJsonFilesInDir<TopicChapter>(path.join(base, "topics"));
  const exercises = readJsonFilesInDir<MicroExercise>(path.join(base, "exercises"));

  const diagPath = path.join(base, "diagnostic", "diagnostic-v1.json");
  const diagnostic: DiagnosticPack | null = fs.existsSync(diagPath)
    ? (JSON.parse(fs.readFileSync(diagPath, "utf-8")) as DiagnosticPack)
    : null;

  const unseenPath = path.join(base, "assessment", "unseen-readiness.json");
  const unseenReadiness: UnseenReadinessPack | null = fs.existsSync(unseenPath)
    ? (JSON.parse(fs.readFileSync(unseenPath, "utf-8")) as UnseenReadinessPack)
    : null;

  return {
    grammar,
    vocabulary,
    writingTask1,
    writingTask2,
    wt2IdeaMaps,
    writingLab,
    readingPassages,
    readingTests,
    readingSkillDrills,
    speakingPart1,
    speakingPart2,
    speakingPart3,
    speakingVisuals,
    pronunciation,
    pronunciationVisuals,
    grammarVisuals,
    vocabVisuals,
    topicVisuals,
    topics,
    exercises,
    diagnostic,
    unseenReadiness,
  };
}

export class ContentRepository implements ContentStore {
  private bank: ContentBank;
  private ftsDb: DatabaseSync | null = null;
  private maps: {
    grammar: Map<string, GrammarLesson>;
    vocabulary: Map<string, VocabEntry>;
    writingTask1: Map<string, WritingTask1Item>;
    writingTask2: Map<string, WritingTask2Item>;
    wt2IdeaMapsByTask: Map<string, WritingTask2IdeaMap>;
    readingPassages: Map<string, ReadingPassage>;
    readingTests: Map<string, ReadingFullTest>;
    speakingPart1: Map<string, SpeakingPart1Group>;
    speakingPart2: Map<string, SpeakingPart2Card>;
    speakingPart3: Map<string, SpeakingPart3Question>;
    pronunciation: Map<string, PronunciationLesson>;
    topics: Map<string, TopicChapter>;
    exercises: Map<string, MicroExercise>;
  };

  constructor(rootDir?: string) {
    this.bank = loadContentBank(rootDir);
    this.maps = {
      grammar: new Map(this.bank.grammar.map((x) => [x.id, x])),
      vocabulary: new Map(this.bank.vocabulary.map((x) => [x.id, x])),
      writingTask1: new Map(this.bank.writingTask1.map((x) => [x.id, x])),
      writingTask2: new Map(this.bank.writingTask2.map((x) => [x.id, x])),
      wt2IdeaMapsByTask: new Map(this.bank.wt2IdeaMaps.map((x) => [x.task2Id, x])),
      readingPassages: new Map(this.bank.readingPassages.map((x) => [x.id, x])),
      readingTests: new Map(this.bank.readingTests.map((x) => [x.id, x])),
      speakingPart1: new Map(this.bank.speakingPart1.map((x) => [x.id, x])),
      speakingPart2: new Map(this.bank.speakingPart2.map((x) => [x.id, x])),
      speakingPart3: new Map(this.bank.speakingPart3.map((x) => [x.id, x])),
      pronunciation: new Map(this.bank.pronunciation.map((x) => [x.id, x])),
      topics: new Map(this.bank.topics.map((x) => [x.id, x])),
      exercises: new Map(this.bank.exercises.map((x) => [x.id, x])),
    };
  }

  setFtsDb(db: DatabaseSync): void {
    this.ftsDb = db;
  }

  getBank(): ContentBank {
    return this.bank;
  }

  getCollection<K extends ContentCollectionKey>(key: K): ContentArrayCollections[K] {
    return this.bank[key];
  }

  getDiagnostic(): DiagnosticPack | null {
    return this.bank.diagnostic;
  }

  getUnseenReadiness(): UnseenReadinessPack | null {
    return this.bank.unseenReadiness;
  }

  getIdeaMapByTask2Id(task2Id: string): WritingTask2IdeaMap | null {
    return this.maps.wt2IdeaMapsByTask.get(task2Id) ?? null;
  }

  getGrammarSummaries(): GrammarSummary[] {
    return this.bank.grammar.map((g) => ({
      id: g.id,
      title: g.title,
      category: g.category,
      topic: g.topic,
      difficulty: g.difficulty,
      estimatedMinutes: g.estimatedMinutes,
      objectives: g.objectives,
    }));
  }

  getWritingTask1Summaries(): WritingTask1Summary[] {
    return this.bank.writingTask1.map((i) => ({
      id: i.id,
      title: i.title,
      chartType: i.chartType,
      topic: i.topic,
      difficulty: i.difficulty,
      promptEn: i.promptEn,
      provenance: i.provenance,
    }));
  }

  getWritingTask2Summaries(): WritingTask2Summary[] {
    return this.bank.writingTask2.map((i) => ({
      id: i.id,
      title: i.title,
      questionType: i.questionType,
      topic: i.topic,
      difficulty: i.difficulty,
      promptEn: i.promptEn,
      provenance: i.provenance,
    }));
  }

  getReadingPassageSummaries(): ReadingPassageSummary[] {
    return this.bank.readingPassages.map((p) => ({
      id: p.id,
      title: p.title,
      subtitle: p.subtitle,
      topic: p.topic,
      difficulty: p.difficulty,
      questionCount: p.questions.length,
      questionTypes: [...new Set(p.questions.map((q) => q.type))],
      recommendedMinutes: p.recommendedMinutes,
      provenance: p.provenance,
    }));
  }

  queryVocabulary(opts: {
    topic?: string;
    register?: string;
    difficulty?: string;
    q?: string;
    page: number;
    limit: number;
  }): { total: number; items: VocabEntry[] } {
    let items = this.bank.vocabulary;
    if (opts.topic && opts.topic !== "all") items = items.filter((i) => i.topic === opts.topic);
    if (opts.register && opts.register !== "all") {
      items = items.filter((i) => i.register === opts.register);
    }
    if (opts.difficulty && opts.difficulty !== "all") {
      items = items.filter((i) => i.difficulty === opts.difficulty);
    }
    const q = opts.q?.trim().toLowerCase();
    if (q) {
      items = items.filter(
        (i) =>
          i.word.toLowerCase().includes(q) ||
          i.viMeaning.toLowerCase().includes(q) ||
          i.collocations.some((col) => col.toLowerCase().includes(q)),
      );
    }
    const offset = (opts.page - 1) * opts.limit;
    return {
      total: items.length,
      items: items.slice(offset, offset + opts.limit),
    };
  }

  queryExercises(opts: {
    targetSkill?: string;
    difficulty?: string;
    topic?: string;
    errorCategory?: string;
    page: number;
    limit: number;
  }): { total: number; items: MicroExercise[] } {
    let items = this.bank.exercises;
    if (opts.targetSkill && opts.targetSkill !== "all") {
      items = items.filter((i) => i.targetSkill === opts.targetSkill);
    }
    if (opts.difficulty && opts.difficulty !== "all") {
      items = items.filter((i) => i.difficulty === opts.difficulty);
    }
    if (opts.topic && opts.topic !== "all") {
      items = items.filter((i) => i.topic === opts.topic);
    }
    if (opts.errorCategory && opts.errorCategory !== "all") {
      items = items.filter((i) => i.errorCategory === opts.errorCategory);
    }
    const offset = (opts.page - 1) * opts.limit;
    return {
      total: items.length,
      items: items.slice(offset, offset + opts.limit),
    };
  }

  querySpeakingVisuals(opts: {
    theme?: string;
    page: number;
    limit: number;
  }): { total: number; items: VisualSpeakingScenario[] } {
    let items = this.bank.speakingVisuals;
    if (opts.theme && opts.theme !== "all") {
      items = items.filter((i) => i.theme === opts.theme);
    }
    const offset = (opts.page - 1) * opts.limit;
    return {
      total: items.length,
      items: items.slice(offset, offset + opts.limit),
    };
  }

  getVocabVisualByVocabId(vocabId: string): VocabVisualSpec | null {
    return this.bank.vocabVisuals.find((v) => v.vocabId === vocabId) ?? null;
  }

  getByIds<K extends ContentCollectionKey>(
    collection: K,
    ids: string[],
  ): ContentArrayCollections[K] {
    const idSet = new Set(ids);
    const col = this.bank[collection] as Array<{ id?: string }>;
    return col.filter((item) => typeof item.id === "string" && idSet.has(item.id)) as unknown as ContentArrayCollections[K];
  }

  getFirstItems<K extends ContentCollectionKey>(
    collection: K,
    opts: {
      topic?: string;
      difficulty?: string;
      subType?: string;
      extraKey?: string;
      limit: number;
    },
  ): ContentArrayCollections[K] {
    const col = this.bank[collection] as Array<Record<string, unknown>>;
    const out: Record<string, unknown>[] = [];
    for (const item of col) {
      if (opts.topic && opts.topic !== "all" && item.topic !== opts.topic) continue;
      if (opts.difficulty && opts.difficulty !== "all" && item.difficulty !== opts.difficulty) continue;
      if (opts.subType && opts.subType !== "all") {
        const sub = item.register ?? item.targetSkill ?? item.theme ?? item.chartType ?? item.questionType ?? item.category;
        if (sub !== opts.subType) continue;
      }
      if (opts.extraKey && opts.extraKey !== "all") {
        const extra = item.errorCategory ?? item.task2Id ?? item.vocabId ?? item.grammarLessonId ?? item.lessonId ?? item.topicId;
        if (extra !== opts.extraKey) continue;
      }
      out.push(item);
      if (out.length >= opts.limit) break;
    }
    return out as unknown as ContentArrayCollections[K];
  }

  getById(skill: string, id: string): unknown {
    switch (skill) {
      case "grammar":
        return this.maps.grammar.get(id) ?? null;
      case "vocabulary":
        return this.maps.vocabulary.get(id) ?? null;
      case "writing_task_1":
        return this.maps.writingTask1.get(id) ?? null;
      case "writing_task_2":
        return this.maps.writingTask2.get(id) ?? null;
      case "reading":
        return this.maps.readingPassages.get(id) ?? null;
      case "reading_test":
        return this.maps.readingTests.get(id) ?? null;
      case "speaking_part_1":
        return this.maps.speakingPart1.get(id) ?? null;
      case "speaking_part_2":
        return this.maps.speakingPart2.get(id) ?? null;
      case "speaking_part_3":
        return this.maps.speakingPart3.get(id) ?? null;
      case "pronunciation":
        return this.maps.pronunciation.get(id) ?? null;
      case "topics":
        return this.maps.topics.get(id) ?? null;
      case "exercises":
        return this.maps.exercises.get(id) ?? null;
      default:
        return null;
    }
  }

  getCounts(): Record<string, number> {
    return {
      grammar: this.bank.grammar.length,
      vocabulary: this.bank.vocabulary.length,
      writingTask1: this.bank.writingTask1.length,
      writingTask2: this.bank.writingTask2.length,
      wt2IdeaMaps: this.bank.wt2IdeaMaps.length,
      writingLab: this.bank.writingLab.length,
      readingPassages: this.bank.readingPassages.length,
      readingTests: this.bank.readingTests.length,
      readingSkillDrills: this.bank.readingSkillDrills.length,
      speakingPart1: this.bank.speakingPart1.length,
      speakingPart2: this.bank.speakingPart2.length,
      speakingPart3: this.bank.speakingPart3.length,
      speakingVisuals: this.bank.speakingVisuals.length,
      pronunciation: this.bank.pronunciation.length,
      pronunciationVisuals: this.bank.pronunciationVisuals.length,
      grammarVisuals: this.bank.grammarVisuals.length,
      vocabVisuals: this.bank.vocabVisuals.length,
      topicVisuals: this.bank.topicVisuals.length,
      topics: this.bank.topics.length,
      exercises: this.bank.exercises.length,
    };
  }

  buildSearchEntries(): ContentIndexItem[] {
    const entries: ContentIndexItem[] = [];

    for (const g of this.bank.grammar) {
      entries.push({
        id: g.id,
        skill: g.skill,
        topic: g.topic,
        difficulty: g.difficulty,
        title: g.title,
        body: `${g.category} ${g.explanationVi} ${g.usageContextVi}`,
      });
    }
    for (const v of this.bank.vocabulary) {
      entries.push({
        id: v.id,
        skill: v.skill,
        topic: v.topic,
        difficulty: v.difficulty,
        title: `${v.word} (${v.partOfSpeech}) - ${v.viMeaning}`,
        body: `${v.word} ${v.viMeaning} ${v.collocations.join(" ")} ${v.exampleEn}`,
      });
    }
    for (const w1 of this.bank.writingTask1) {
      entries.push({
        id: w1.id,
        skill: w1.skill,
        topic: w1.topic,
        difficulty: w1.difficulty,
        title: w1.title,
        body: `${w1.chartType} ${w1.promptEn} ${w1.explanationVi}`,
      });
    }
    for (const w2 of this.bank.writingTask2) {
      entries.push({
        id: w2.id,
        skill: w2.skill,
        topic: w2.topic,
        difficulty: w2.difficulty,
        title: w2.title,
        body: `${w2.questionType} ${w2.promptEn} ${w2.explanationVi}`,
      });
    }
    for (const r of this.bank.readingPassages) {
      entries.push({
        id: r.id,
        skill: r.skill,
        topic: r.topic,
        difficulty: r.difficulty,
        title: r.title,
        body: `${r.subtitle} ${r.paragraphs.map((p) => p.text).join(" ").slice(0, 600)}`,
      });
    }
    for (const s1 of this.bank.speakingPart1) {
      entries.push({
        id: s1.id,
        skill: s1.skill,
        topic: s1.topic,
        difficulty: s1.difficulty,
        title: s1.title,
        body: s1.questions.map((q) => q.questionEn).join(" "),
      });
    }
    for (const s2 of this.bank.speakingPart2) {
      entries.push({
        id: s2.id,
        skill: s2.skill,
        topic: s2.topic,
        difficulty: s2.difficulty,
        title: s2.title,
        body: `${s2.category} ${s2.cuePromptEn}`,
      });
    }
    for (const s3 of this.bank.speakingPart3) {
      entries.push({
        id: s3.id,
        skill: s3.skill,
        topic: s3.topic,
        difficulty: s3.difficulty,
        title: s3.title,
        body: `${s3.questionEn} ${s3.followUpEn}`,
      });
    }
    for (const p of this.bank.pronunciation) {
      entries.push({
        id: p.id,
        skill: p.skill,
        topic: p.topic,
        difficulty: p.difficulty,
        title: p.title,
        body: `${p.focusType} ${p.explanationVi}`,
      });
    }
    for (const t of this.bank.topics) {
      entries.push({
        id: t.id,
        skill: t.skill,
        topic: t.topic,
        difficulty: t.difficulty,
        title: t.title,
        body: `${t.backgroundVi} ${t.keyCollocations.join(" ")}`,
      });
    }

    return entries;
  }

  rebuildFtsIndex(db: DatabaseSync): number {
    const entries = this.buildSearchEntries();

    this.ftsDb = db;
    db.exec("BEGIN IMMEDIATE;");
    try {
      db.exec("DELETE FROM content_fts;");
      const stmt = db.prepare(
        "INSERT INTO content_fts (id, skill, topic, difficulty, title, body) VALUES (?, ?, ?, ?, ?, ?)",
      );
      for (const e of entries) {
        const asciiBody = `${e.body} ${stripVietnameseDiacritics(e.title)} ${stripVietnameseDiacritics(e.body)}`;
        stmt.run(e.id, e.skill, e.topic, e.difficulty, e.title, asciiBody);
      }
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }

    return entries.length;
  }

  search(query: string, skillFilter?: string, limit = 30): ContentSearchHit[] {
    if (this.ftsDb) {
      return this.searchFts(this.ftsDb, query, skillFilter, limit);
    }
    const q = stripVietnameseDiacritics(query.trim());
    if (!q) return [];
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2 && t !== "or");
    const hits: ContentSearchHit[] = [];
    const check = (id: string, skill: string, topic: string, difficulty: string, title: string, text: string) => {
      if (skillFilter && skillFilter !== "all" && skill !== skillFilter) return;
      const hay = stripVietnameseDiacritics(`${title} ${text}`);
      if (hay.includes(q) || (tokens.length > 0 && tokens.some((t) => hay.includes(t)))) {
        hits.push({ id, skill, topic, difficulty, title, snippet: text.slice(0, 120) });
      }
    };
    for (const g of this.bank.grammar) check(g.id, g.skill, g.topic, g.difficulty, g.title, g.explanationVi);
    for (const v of this.bank.vocabulary) check(v.id, v.skill, v.topic, v.difficulty, `${v.word} - ${v.viMeaning}`, v.exampleEn);
    for (const w1 of this.bank.writingTask1) check(w1.id, w1.skill, w1.topic, w1.difficulty, w1.title, `${w1.chartType} ${w1.promptEn} ${w1.explanationVi}`);
    for (const w2 of this.bank.writingTask2) check(w2.id, w2.skill, w2.topic, w2.difficulty, w2.title, `${w2.questionType} ${w2.promptEn} ${w2.explanationVi}`);
    for (const r of this.bank.readingPassages) check(r.id, r.skill, r.topic, r.difficulty, r.title, r.subtitle);
    for (const t of this.bank.topics) check(t.id, t.skill, t.topic, t.difficulty, t.title, t.backgroundVi);
    return hits.slice(0, limit);
  }

  searchFts(db: DatabaseSync, query: string, skillFilter?: string, limit = 30): ContentSearchHit[] {
    const rawTerms = query
      .trim()
      .replace(/["'*^(){}[\]:]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    const cleaned = rawTerms
      .map((term) => (term.toUpperCase() === "OR" ? "OR" : `${stripVietnameseDiacritics(term)}*`))
      .join(" ")
      .replace(/^(OR\s+)+|(\s+OR)+$/g, "");

    if (!cleaned) return [];

    if (skillFilter && skillFilter !== "all") {
      return db
        .prepare(
          `SELECT id, skill, topic, difficulty, title, snippet(content_fts, 5, '[', ']', '...', 18) AS snippet
           FROM content_fts
           WHERE content_fts MATCH ? AND skill = ?
           ORDER BY bm25(content_fts)
           LIMIT ?`,
        )
        .all(cleaned, skillFilter, limit) as unknown as ContentSearchHit[];
    }

    return db
      .prepare(
        `SELECT id, skill, topic, difficulty, title, snippet(content_fts, 5, '[', ']', '...', 18) AS snippet
         FROM content_fts
         WHERE content_fts MATCH ?
         ORDER BY bm25(content_fts)
         LIMIT ?`,
      )
      .all(cleaned, limit) as unknown as ContentSearchHit[];
  }
}
