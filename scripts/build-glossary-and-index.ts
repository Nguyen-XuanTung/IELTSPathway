import fs from "node:fs";
import path from "node:path";
import type {
  GlossaryEntry,
  ReadingPassageTranslation,
  TranslationPackIndex,
} from "../shared/schemas/bilingual.js";

const CONTENT_ROOT = path.resolve("content");
const TRANSLATIONS_ROOT = path.join(CONTENT_ROOT, "translations");

function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

function readJsonArray<T>(filePath: string): T[] {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T[];
}

function normalizeTermKey(term: string): string {
  return term
    .toLowerCase()
    .replace(/^[^a-z0-9'-]+|[^a-z0-9'-]+$/gi, "")
    .trim();
}

function buildGlossary(): Record<string, GlossaryEntry> {
  const glossary: Record<string, GlossaryEntry> = {};
  const vocabDir = path.join(CONTENT_ROOT, "vocabulary");
  const vocabFiles = fs
    .readdirSync(vocabDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  for (const file of vocabFiles) {
    const entries = readJsonArray<{
      id: string;
      word: string;
      partOfSpeech?: string;
      ipa?: string;
      viMeaning: string;
      commonErrorVi?: string;
      exampleEn?: string;
      exampleVi?: string;
      wordFamily?: string[];
    }>(path.join(vocabDir, file));

    for (const entry of entries) {
      const key = normalizeTermKey(entry.word);
      if (!key || glossary[key]) continue;
      glossary[key] = {
        lemma: entry.word,
        pos: entry.partOfSpeech,
        ipa: entry.ipa,
        viMeaning: entry.viMeaning,
        explanationVi: entry.commonErrorVi,
        exampleEn: entry.exampleEn,
        exampleVi: entry.exampleVi,
        vocabId: entry.id,
      };
    }
  }

  // Merge item-specific keyPhrases from translated reading passages as contextual annotations if missing from 2,500 vocab
  const readingTransDir = path.join(TRANSLATIONS_ROOT, "reading");
  if (fs.existsSync(readingTransDir)) {
    for (const file of fs.readdirSync(readingTransDir).filter((f) => f.endsWith(".json"))) {
      const raw = JSON.parse(
        fs.readFileSync(path.join(readingTransDir, file), "utf-8"),
      ) as ReadingPassageTranslation[];
      if (!Array.isArray(raw)) continue;
      for (const passage of raw) {
        for (const kp of passage.keyPhrases ?? []) {
          const kKey = normalizeTermKey(kp.lemma || kp.term);
          if (!kKey || glossary[kKey]) continue;
          glossary[kKey] = {
            lemma: kp.lemma || kp.term,
            pos: kp.pos,
            ipa: kp.ipa,
            viMeaning: kp.viMeaning,
            explanationVi: kp.explanationVi,
            exampleEn: kp.exampleEn,
            exampleVi: kp.exampleVi,
            vocabId: kp.vocabId,
          };
        }
      }
    }
  }

  return glossary;
}

function indexTranslationPacks(glossaryCount: number): TranslationPackIndex {
  const items: Record<string, string> = {};
  const stats = {
    readingPassages: 0,
    readingDrills: 0,
    writingTask1: 0,
    writingTask2: 0,
    speakingPart1: 0,
    speakingPart2: 0,
    speakingPart3: 0,
    grammar: 0,
    pronunciation: 0,
    glossaryTerms: glossaryCount,
  };

  const scanArrayDir = (
    subdir: string,
    statKey: keyof typeof stats | null,
    fileFilter?: (name: string) => boolean,
  ) => {
    const dir = path.join(TRANSLATIONS_ROOT, subdir);
    if (!fs.existsSync(dir)) return;
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".json") && (!fileFilter || fileFilter(f)))
      .sort();
    for (const file of files) {
      const rel = `${subdir}/${file}`;
      const data = JSON.parse(fs.readFileSync(path.join(dir, file), "utf-8")) as Array<{
        id?: string;
      }>;
      if (!Array.isArray(data)) continue;
      for (const item of data) {
        if (item?.id) {
          items[item.id] = rel;
          if (statKey) stats[statKey]++;
        }
      }
    }
  };

  scanArrayDir("reading", "readingPassages", (f) => f.startsWith("batch-"));
  scanArrayDir("drills", "readingDrills");
  scanArrayDir("writing-task1", "writingTask1");
  scanArrayDir("writing-task2", "writingTask2");
  scanArrayDir("speaking", "speakingPart1", (f) => f.startsWith("part1-"));
  scanArrayDir("speaking", "speakingPart2", (f) => f.startsWith("part2-"));
  scanArrayDir("speaking", "speakingPart3", (f) => f.startsWith("part3-"));
  scanArrayDir("grammar", "grammar");
  scanArrayDir("pronunciation", "pronunciation");

  const diagPath = path.join(TRANSLATIONS_ROOT, "diagnostic", "diagnostic-v1.json");
  if (fs.existsSync(diagPath)) {
    items["diagnostic-v1"] = "diagnostic/diagnostic-v1.json";
    items["diag-read-01"] = "diagnostic/diagnostic-v1.json";
  }

  const unseenPath = path.join(TRANSLATIONS_ROOT, "assessment", "unseen-readiness.json");
  if (fs.existsSync(unseenPath)) {
    items["unseen-readiness-v1"] = "assessment/unseen-readiness.json";
    const parsed = JSON.parse(fs.readFileSync(unseenPath, "utf-8")) as {
      passages?: Array<{ id: string }>;
    };
    for (const p of parsed.passages ?? []) {
      items[p.id] = "assessment/unseen-readiness.json";
    }
  }

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    items,
    stats,
  };
}

function main() {
  ensureDir(TRANSLATIONS_ROOT);
  const glossary = buildGlossary();
  const glossaryPath = path.join(TRANSLATIONS_ROOT, "glossary.json");
  fs.writeFileSync(glossaryPath, JSON.stringify(glossary, null, 2), "utf-8");

  const index = indexTranslationPacks(Object.keys(glossary).length);
  const indexPath = path.join(TRANSLATIONS_ROOT, "index.json");
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2), "utf-8");

  console.log("Built glossary and translation index:", index.stats);
}

main();
