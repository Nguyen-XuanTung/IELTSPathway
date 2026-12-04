import fs from "node:fs";
import path from "node:path";
import { scanObjectForSlop } from "../shared/domain/antiSlop.js";
import { BAND_BOOSTER_STRATEGIES } from "../shared/domain/bandImprovement.js";
import {
  DiagnosticTranslationSchema,
  GlossaryEntrySchema,
  GrammarTranslationSchema,
  PronunciationTranslationSchema,
  ReadingDrillTranslationSchema,
  ReadingPassageTranslationSchema,
  SpeakingPart1TranslationSchema,
  SpeakingPart2TranslationSchema,
  SpeakingPart3TranslationSchema,
  TranslationPackIndexSchema,
  UnseenReadinessTranslationSchema,
  WritingTask1TranslationSchema,
  WritingTask2TranslationSchema,
  splitEnglishSentences,
} from "../shared/schemas/bilingual.js";

const CONTENT_ROOT = path.resolve("content");
const TRANSLATIONS_ROOT = path.join(CONTENT_ROOT, "translations");

const VIET_DIACRITIC_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const ONLY_INDEX = process.argv.indexOf("--only");
const ONLY_TARGET = ONLY_INDEX >= 0 ? (process.argv[ONLY_INDEX + 1] ?? "").replace(/\\/g, "/") : "";
const matchesOnly = (relPath: string): boolean => !ONLY_TARGET || ONLY_TARGET === relPath;

const errors: string[] = [];

function checkTextQuality(en: string, vi: string, ctx: string): void {
  const cleanEn = en.trim();
  const cleanVi = vi.trim();
  if (!cleanVi) {
    errors.push(`${ctx}: empty Vietnamese translation`);
    return;
  }
  if (cleanVi.toLowerCase() === cleanEn.toLowerCase() && /[a-z]{3,}/i.test(cleanEn)) {
    errors.push(`${ctx}: Vietnamese text is identical to English source`);
    return;
  }
  const viWords = cleanVi.split(/\s+/).filter(Boolean);
  if (viWords.length >= 4 && !VIET_DIACRITIC_REGEX.test(cleanVi)) {
    errors.push(`${ctx}: multi-word Vietnamese field has no Vietnamese diacritics ("${cleanVi.slice(0, 60)}")`);
  }
  // Check explicit percentages and 4-digit years are preserved
  const pctMatches = cleanEn.match(/\b\d+(?:\.\d+)?%/g) ?? [];
  for (const pct of pctMatches) {
    const num = pct.slice(0, -1);
    if (!cleanVi.includes(pct) && !cleanVi.includes(`${num} phần trăm`) && !cleanVi.includes(`${num} %`)) {
      errors.push(`${ctx}: percentage "${pct}" missing in Vietnamese translation`);
    }
  }
  const yearMatches = cleanEn.match(/\b(?:19|20)\d{2}\b/g) ?? [];
  for (const yr of yearMatches) {
    if (!cleanVi.includes(yr)) {
      errors.push(`${ctx}: year "${yr}" missing in Vietnamese translation`);
    }
  }
}

function readJson<T>(filePath: string): T {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required file: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function checkSlop(data: unknown, label: string): void {
  const violations = scanObjectForSlop(data, label);
  for (const v of violations) {
    errors.push(`Anti-slop (${v.rule}) at ${v.path}: ${v.excerpt}`);
  }
}

function validateBandBooster(): void {
  for (const s of BAND_BOOSTER_STRATEGIES) {
    if (!s.beforeVi?.trim() || !s.afterVi?.trim()) {
      errors.push(`BandBooster ${s.id}: missing beforeVi or afterVi`);
    } else {
      checkSlop({ beforeVi: s.beforeVi, afterVi: s.afterVi }, `BandBooster:${s.id}`);
    }
  }
}

function validateReadingPassages(): number {
  const srcFiles = fs.readdirSync(path.join(CONTENT_ROOT, "reading")).filter((f) => f.startsWith("batch-")).sort();
  let count = 0;
  for (const file of srcFiles) {
    const rel = `reading/${file}`;
    if (!matchesOnly(rel)) continue;
    const srcItems = readJson<Array<{
      id: string;
      title: string;
      paragraphs: Array<{ label: string; text: string }>;
      questions: Array<{ id: string; type: string; prompt: string; options?: string[] }>;
    }>>(path.join(CONTENT_ROOT, "reading", file));
    const transPath = path.join(TRANSLATIONS_ROOT, "reading", file);
    if (!fs.existsSync(transPath)) {
      errors.push(`Missing reading translation file: reading/${file}`);
      continue;
    }
    const transItems = readJson<unknown[]>(transPath);
    checkSlop(transItems, `reading/${file}`);
    const byId = new Map<string, ReturnType<typeof ReadingPassageTranslationSchema.parse>>();
    for (const raw of transItems) {
      const parsed = ReadingPassageTranslationSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push(`reading/${file}: schema error: ${parsed.error.issues[0]?.message}`);
        continue;
      }
      byId.set(parsed.data.id, parsed.data);
    }

    for (const src of srcItems) {
      count++;
      const tr = byId.get(src.id);
      if (!tr) {
        errors.push(`reading/${file}: missing translation for passage ${src.id}`);
        continue;
      }
      checkTextQuality(src.title, tr.titleVi, `${src.id}.titleVi`);
      const paraMap = new Map(tr.paragraphs.map((p) => [p.label, p]));
      for (const sp of src.paragraphs) {
        const tp = paraMap.get(sp.label);
        if (!tp) {
          errors.push(`${src.id}: missing paragraph ${sp.label}`);
          continue;
        }
        checkTextQuality(sp.text, tp.vi, `${src.id}.${sp.label}.vi`);
        const expectedSents = splitEnglishSentences(sp.text);
        if (tp.sentences.length !== expectedSents.length) {
          errors.push(
            `${src.id}.${sp.label}: sentence count mismatch (${tp.sentences.length} vs ${expectedSents.length})`,
          );
        } else {
          expectedSents.forEach((enSent, i) => {
            const pair = tp.sentences[i];
            if (!pair) {
              errors.push(`${src.id}.${sp.label}[${i}]: missing sentence pair`);
              return;
            }
            checkTextQuality(enSent, pair.vi, `${src.id}.${sp.label}[${i}]`);
          });
        }
      }
      const qMap = new Map(tr.questions.map((q) => [q.id, q]));
      for (const sq of src.questions) {
        const tq = qMap.get(sq.id);
        if (!tq) {
          errors.push(`${src.id}: missing question translation ${sq.id}`);
          continue;
        }
        checkTextQuality(sq.prompt, tq.promptVi, `${src.id}.${sq.id}.promptVi`);
        for (const opt of sq.options ?? []) {
          if (!tq.optionsVi?.[opt]) {
            errors.push(`${src.id}.${sq.id}: missing option translation for "${opt.slice(0, 30)}"`);
          }
        }
      }
    }
  }
  return count;
}

function validateReadingDrills(): number {
  if (!matchesOnly("drills/skill-drills.json")) return 0;
  const srcItems = readJson<Array<{ id: string; items: Array<{ id: string; miniTextEn: string }> }>>(
    path.join(CONTENT_ROOT, "reading", "skill-drills.json"),
  );
  const transPath = path.join(TRANSLATIONS_ROOT, "drills", "skill-drills.json");
  if (!fs.existsSync(transPath)) {
    errors.push("Missing reading drills translation file: drills/skill-drills.json");
    return 0;
  }
  const transItems = readJson<unknown[]>(transPath);
  checkSlop(transItems, "drills/skill-drills.json");
  const byId = new Map(
    transItems.map((raw) => {
      const parsed = ReadingDrillTranslationSchema.parse(raw);
      return [parsed.id, parsed];
    }),
  );
  let count = 0;
  for (const drill of srcItems) {
    count++;
    const tr = byId.get(drill.id);
    if (!tr) {
      errors.push(`drills/skill-drills.json: missing ${drill.id}`);
      continue;
    }
    const itemMap = new Map(tr.items.map((it) => [it.id, it]));
    for (const item of drill.items) {
      const ti = itemMap.get(item.id);
      if (!ti) {
        errors.push(`${drill.id}: missing item ${item.id}`);
        continue;
      }
      checkTextQuality(item.miniTextEn, ti.miniTextVi, `${drill.id}.${item.id}.miniTextVi`);
      const sents = splitEnglishSentences(item.miniTextEn);
      if (ti.sentences.length !== sents.length) {
        errors.push(`${drill.id}.${item.id}: sentence count mismatch (${ti.sentences.length} vs ${sents.length})`);
      }
    }
  }
  return count;
}

function validateWritingTask1(): number {
  const files = fs.readdirSync(path.join(CONTENT_ROOT, "writing-task1")).filter((f) => f.endsWith(".json")).sort();
  let count = 0;
  for (const file of files) {
    const rel = `writing-task1/${file}`;
    if (!matchesOnly(rel)) continue;
    const srcItems = readJson<Array<{
      id: string;
      promptEn: string;
      modelBand75En: string;
      visualSpec?: {
        title: string;
        xCategories?: string[];
        series?: Array<{ name: string }>;
      };
    }>>(path.join(CONTENT_ROOT, "writing-task1", file));
    const transPath = path.join(TRANSLATIONS_ROOT, "writing-task1", file);
    if (!fs.existsSync(transPath)) {
      errors.push(`Missing writing-task1 translation file: writing-task1/${file}`);
      continue;
    }
    const transItems = readJson<unknown[]>(transPath);
    checkSlop(transItems, `writing-task1/${file}`);
    const byId = new Map<string, ReturnType<typeof WritingTask1TranslationSchema.parse>>();
    for (const raw of transItems) {
      const p = WritingTask1TranslationSchema.safeParse(raw);
      if (!p.success) {
        errors.push(`writing-task1/${file}: schema error: ${p.error.issues[0]?.message}`);
        continue;
      }
      byId.set(p.data.id, p.data);
    }
    for (const src of srcItems) {
      count++;
      const tr = byId.get(src.id);
      if (!tr) {
        errors.push(`writing-task1/${file}: missing ${src.id}`);
        continue;
      }
      checkTextQuality(src.promptEn, tr.promptVi, `${src.id}.promptVi`);
      const sents = splitEnglishSentences(src.modelBand75En.replace(/\n+/g, " "));
      if (tr.modelSentences.length !== sents.length) {
        errors.push(`${src.id}: modelSentences mismatch (${tr.modelSentences.length} vs ${sents.length})`);
      }
      if (src.visualSpec) {
        if (!tr.visual?.titleVi?.trim()) {
          errors.push(`${src.id}: missing visual.titleVi`);
        }
        for (const ser of src.visualSpec.series ?? []) {
          if (!tr.visual?.seriesVi?.[ser.name]) {
            errors.push(`${src.id}: missing visual.seriesVi for "${ser.name}"`);
          }
        }
      }
    }
  }
  return count;
}

function validateWritingTask2(): number {
  const files = fs.readdirSync(path.join(CONTENT_ROOT, "writing-task2")).filter((f) => f.startsWith("batch-") && f.endsWith(".json")).sort();
  let count = 0;
  for (const file of files) {
    const rel = `writing-task2/${file}`;
    if (!matchesOnly(rel)) continue;
    const srcItems = readJson<Array<{ id: string; promptEn: string; modelBand75En: string }>>(
      path.join(CONTENT_ROOT, "writing-task2", file),
    );
    const transPath = path.join(TRANSLATIONS_ROOT, "writing-task2", file);
    if (!fs.existsSync(transPath)) {
      errors.push(`Missing writing-task2 translation file: writing-task2/${file}`);
      continue;
    }
    const transItems = readJson<unknown[]>(transPath);
    checkSlop(transItems, `writing-task2/${file}`);
    const byId = new Map<string, ReturnType<typeof WritingTask2TranslationSchema.parse>>();
    for (const raw of transItems) {
      const p = WritingTask2TranslationSchema.safeParse(raw);
      if (!p.success) {
        errors.push(`writing-task2/${file}: schema error: ${p.error.issues[0]?.message}`);
        continue;
      }
      byId.set(p.data.id, p.data);
    }
    for (const src of srcItems) {
      count++;
      const tr = byId.get(src.id);
      if (!tr) {
        errors.push(`writing-task2/${file}: missing ${src.id}`);
        continue;
      }
      checkTextQuality(src.promptEn, tr.promptVi, `${src.id}.promptVi`);
      const sents = splitEnglishSentences(src.modelBand75En.replace(/\n+/g, " "));
      if (tr.modelSentences.length !== sents.length) {
        errors.push(`${src.id}: modelSentences mismatch (${tr.modelSentences.length} vs ${sents.length})`);
      }
    }
  }
  return count;
}

function validateSpeaking(): { p1: number; p2: number; p3: number; pron: number } {
  let p1 = 0;
  let p2 = 0;
  let p3 = 0;
  let pron = 0;

  for (const file of fs.readdirSync(path.join(CONTENT_ROOT, "speaking", "part1")).filter((f) => f.endsWith(".json")).sort()) {
    const rel = `speaking/part1-${file}`;
    if (!matchesOnly(rel)) continue;
    const src = readJson<Array<{ id: string; questions: Array<{ id: string; questionEn: string; naturalModelEn: string }> }>>(
      path.join(CONTENT_ROOT, "speaking", "part1", file),
    );
    const transPath = path.join(TRANSLATIONS_ROOT, "speaking", `part1-${file}`);
    if (!fs.existsSync(transPath)) {
      errors.push(`Missing speaking translation file: speaking/part1-${file}`);
      continue;
    }
    const trItems = readJson<unknown[]>(transPath);
    checkSlop(trItems, `speaking/part1-${file}`);
    const byId = new Map(trItems.map((r) => { const d = SpeakingPart1TranslationSchema.parse(r); return [d.id, d]; }));
    for (const g of src) {
      p1++;
      const tr = byId.get(g.id);
      if (!tr) { errors.push(`speaking/part1-${file}: missing ${g.id}`); continue; }
      const qm = new Map(tr.questions.map((q) => [q.id, q]));
      for (const q of g.questions) {
        const tq = qm.get(q.id);
        if (!tq) { errors.push(`${g.id}: missing question ${q.id}`); continue; }
        checkTextQuality(q.questionEn, tq.questionVi, `${q.id}.questionVi`);
        checkTextQuality(q.naturalModelEn, tq.sampleAnswerVi, `${q.id}.sampleAnswerVi`);
      }
    }
  }

  for (const file of fs.readdirSync(path.join(CONTENT_ROOT, "speaking", "part2")).filter((f) => f.endsWith(".json")).sort()) {
    const rel = `speaking/part2-${file}`;
    if (!matchesOnly(rel)) continue;
    const src = readJson<Array<{ id: string; cuePromptEn: string; bulletPointsEn: string[]; naturalModelEn: string }>>(
      path.join(CONTENT_ROOT, "speaking", "part2", file),
    );
    const transPath = path.join(TRANSLATIONS_ROOT, "speaking", `part2-${file}`);
    if (!fs.existsSync(transPath)) {
      errors.push(`Missing speaking translation file: speaking/part2-${file}`);
      continue;
    }
    const trItems = readJson<unknown[]>(transPath);
    checkSlop(trItems, `speaking/part2-${file}`);
    const byId = new Map(trItems.map((r) => { const d = SpeakingPart2TranslationSchema.parse(r); return [d.id, d]; }));
    for (const c of src) {
      p2++;
      const tr = byId.get(c.id);
      if (!tr) { errors.push(`speaking/part2-${file}: missing ${c.id}`); continue; }
      checkTextQuality(c.cuePromptEn, tr.topicVi, `${c.id}.topicVi`);
      if (tr.bulletsVi.length !== c.bulletPointsEn.length) {
        errors.push(`${c.id}: bulletsVi length mismatch`);
      }
      checkTextQuality(c.naturalModelEn, tr.sampleAnswerVi, `${c.id}.sampleAnswerVi`);
    }
  }

  for (const file of fs.readdirSync(path.join(CONTENT_ROOT, "speaking", "part3")).filter((f) => f.endsWith(".json")).sort()) {
    const rel = `speaking/part3-${file}`;
    if (!matchesOnly(rel)) continue;
    const src = readJson<Array<{ id: string; questionEn: string; naturalModelEn: string }>>(
      path.join(CONTENT_ROOT, "speaking", "part3", file),
    );
    const transPath = path.join(TRANSLATIONS_ROOT, "speaking", `part3-${file}`);
    if (!fs.existsSync(transPath)) {
      errors.push(`Missing speaking translation file: speaking/part3-${file}`);
      continue;
    }
    const trItems = readJson<unknown[]>(transPath);
    checkSlop(trItems, `speaking/part3-${file}`);
    const byId = new Map(trItems.map((r) => { const d = SpeakingPart3TranslationSchema.parse(r); return [d.id, d]; }));
    for (const q of src) {
      p3++;
      const tr = byId.get(q.id);
      if (!tr) { errors.push(`speaking/part3-${file}: missing ${q.id}`); continue; }
      checkTextQuality(q.questionEn, tr.questionVi, `${q.id}.questionVi`);
      checkTextQuality(q.naturalModelEn, tr.sampleAnswerVi, `${q.id}.sampleAnswerVi`);
    }
  }

  for (const file of fs.readdirSync(path.join(CONTENT_ROOT, "speaking", "pronunciation")).filter((f) => f.endsWith(".json")).sort()) {
    const rel = `pronunciation/${file}`;
    if (!matchesOnly(rel)) continue;
    const src = readJson<Array<{ id: string; drills: Array<{ id: string; sentenceEn: string }> }>>(
      path.join(CONTENT_ROOT, "speaking", "pronunciation", file),
    );
    const transPath = path.join(TRANSLATIONS_ROOT, "pronunciation", file);
    if (!fs.existsSync(transPath)) {
      errors.push(`Missing pronunciation translation file: pronunciation/${file}`);
      continue;
    }
    const trItems = readJson<unknown[]>(transPath);
    checkSlop(trItems, `pronunciation/${file}`);
    const byId = new Map(trItems.map((r) => { const d = PronunciationTranslationSchema.parse(r); return [d.id, d]; }));
    for (const l of src) {
      pron++;
      const tr = byId.get(l.id);
      if (!tr) { errors.push(`pronunciation/${file}: missing ${l.id}`); continue; }
      if (tr.drillSentences.length !== l.drills.length) {
        errors.push(`${l.id}: drillSentences count mismatch`);
      }
    }
  }

  return { p1, p2, p3, pron };
}

function validateGrammar(): number {
  let count = 0;
  for (const file of fs.readdirSync(path.join(CONTENT_ROOT, "grammar")).filter((f) => f.endsWith(".json")).sort()) {
    const rel = `grammar/${file}`;
    if (!matchesOnly(rel)) continue;
    const src = readJson<Array<{
      id: string;
      examples: Array<{ correct: string }>;
      guidedExercises: Array<{ id: string }>;
      errorFixes: Array<{ id: string }>;
    }>>(path.join(CONTENT_ROOT, "grammar", file));
    const transPath = path.join(TRANSLATIONS_ROOT, "grammar", file);
    if (!fs.existsSync(transPath)) {
      errors.push(`Missing grammar translation file: grammar/${file}`);
      continue;
    }
    const trItems = readJson<unknown[]>(transPath);
    checkSlop(trItems, `grammar/${file}`);
    const byId = new Map(trItems.map((r) => { const d = GrammarTranslationSchema.parse(r); return [d.id, d]; }));
    for (const g of src) {
      count++;
      const tr = byId.get(g.id);
      if (!tr) { errors.push(`grammar/${file}: missing ${g.id}`); continue; }
      if (tr.examples.length !== g.examples.length) {
        errors.push(`${g.id}: examples count mismatch`);
      }
      if (tr.guidedExercises.length !== g.guidedExercises.length) {
        errors.push(`${g.id}: guidedExercises count mismatch`);
      }
      if (tr.errorFixes.length !== g.errorFixes.length) {
        errors.push(`${g.id}: errorFixes count mismatch`);
      }
    }
  }
  return count;
}

function validateDiagnosticAndUnseen(): void {
  if (matchesOnly("diagnostic/diagnostic-v1.json")) {
    const diagSrc = readJson<{
      id: string;
      readingPassage: { id: string; paragraphs: Array<{ label: string; text: string }>; questions: Array<{ id: string; prompt: string }> };
      objectiveItems: Array<{ id: string; stimulusEn: string; options: string[] }>;
      wt1OverviewPrompt: { promptEn: string };
    }>(path.join(CONTENT_ROOT, "diagnostic", "diagnostic-v1.json"));
    const diagTransPath = path.join(TRANSLATIONS_ROOT, "diagnostic", "diagnostic-v1.json");
    if (!fs.existsSync(diagTransPath)) {
      errors.push("Missing diagnostic translation: diagnostic/diagnostic-v1.json");
    } else {
      const parsed = DiagnosticTranslationSchema.safeParse(readJson(diagTransPath));
      if (!parsed.success) {
        errors.push(`diagnostic-v1.json schema error: ${parsed.error.issues[0]?.message}`);
      } else {
        checkSlop(parsed.data, "diagnostic-v1");
        if (parsed.data.readingPassage.paragraphs.length !== diagSrc.readingPassage.paragraphs.length) {
          errors.push("diagnostic-v1: paragraph count mismatch");
        }
        if (parsed.data.objectiveItems.length !== diagSrc.objectiveItems.length) {
          errors.push("diagnostic-v1: objectiveItems count mismatch");
        }
      }
    }
  }

  if (matchesOnly("assessment/unseen-readiness.json")) {
    const unseenSrc = readJson<{
      readingTest: {
        passages: Array<{
          id: string;
          paragraphs: Array<{ label: string; text: string }>;
          questions: Array<{ id: string; acceptedAnswers: string[] }>;
        }>;
      };
    }>(path.join(CONTENT_ROOT, "assessment", "unseen-readiness.json"));
    const unseenTransPath = path.join(TRANSLATIONS_ROOT, "assessment", "unseen-readiness.json");
    if (!fs.existsSync(unseenTransPath)) {
      errors.push("Missing unseen translation: assessment/unseen-readiness.json");
    } else {
      const parsed = UnseenReadinessTranslationSchema.safeParse(readJson(unseenTransPath));
      if (!parsed.success) {
        errors.push(`unseen-readiness.json schema error: ${parsed.error.issues[0]?.message}`);
      } else {
        checkSlop(parsed.data, "unseen-readiness");
        for (let i = 0; i < unseenSrc.readingTest.passages.length; i++) {
          const sp = unseenSrc.readingTest.passages[i];
          const tp = parsed.data.passages[i];
          if (!sp || !tp || tp.id !== sp.id) {
            errors.push(`unseen-readiness: passage index ${i} mismatch`);
            continue;
          }
          if (tp.questions.some((q) => Boolean(q.notGivenDetailVi))) {
            errors.push(`unseen-readiness.${sp.id}: must not expose notGivenDetailVi pre-submit`);
          }
        }
      }
    }
  }
}

function validateGlossaryAndIndex(): number {
  const glossaryPath = path.join(TRANSLATIONS_ROOT, "glossary.json");
  const indexPath = path.join(TRANSLATIONS_ROOT, "index.json");
  if (!fs.existsSync(glossaryPath)) {
    errors.push("Missing translations/glossary.json");
    return 0;
  }
  if (!fs.existsSync(indexPath)) {
    errors.push("Missing translations/index.json");
    return 0;
  }
  const glossary = readJson<Record<string, unknown>>(glossaryPath);
  const keys = Object.keys(glossary);
  for (const k of keys) {
    const p = GlossaryEntrySchema.safeParse(glossary[k]);
    if (!p.success) {
      errors.push(`glossary[${k}]: schema error: ${p.error.issues[0]?.message}`);
    }
  }
  const idxParsed = TranslationPackIndexSchema.safeParse(readJson(indexPath));
  if (!idxParsed.success) {
    errors.push(`index.json schema error: ${idxParsed.error.issues[0]?.message}`);
  }
  return keys.length;
}

function main() {
  if (!ONLY_TARGET) {
    validateBandBooster();
  }
  const readingPassages = validateReadingPassages();
  const readingDrills = validateReadingDrills();
  const wt1 = validateWritingTask1();
  const wt2 = validateWritingTask2();
  const sp = validateSpeaking();
  const grammar = validateGrammar();
  validateDiagnosticAndUnseen();
  const glossaryTerms = ONLY_TARGET ? 0 : validateGlossaryAndIndex();

  console.log("Translation validation summary:", {
    readingPassages,
    readingDrills,
    writingTask1: wt1,
    writingTask2: wt2,
    speakingPart1: sp.p1,
    speakingPart2: sp.p2,
    speakingPart3: sp.p3,
    grammar,
    pronunciation: sp.pron,
    glossaryTerms,
    errorCount: errors.length,
  });

  if (errors.length > 0) {
    console.error("First 30 errors:");
    for (const err of errors.slice(0, 30)) {
      console.error(" -", err);
    }
    process.exit(1);
  }
}

main();
