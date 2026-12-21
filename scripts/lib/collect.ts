import fs from "node:fs";
import { parseUnits, parseWords, readDir } from "./learn-parser.js";
import { unitPlans, wordPlan, type AudioPlan } from "./audio-plan.js";
import { listeningPlan, loadListening } from "./listening.js";

export const loadUnits = () => readDir("content/learn/units").flatMap(parseUnits);
export const loadWords = () => readDir("content/learn/words").flatMap(parseWords);

export function collectPlans(): AudioPlan[] {
  return [...loadUnits().flatMap(unitPlans), ...loadWords().map(wordPlan), ...loadListening().map(listeningPlan)];
}

export interface DictWord {
  w: string;
  pos: string;
  vi: string;
}

/** Nghĩa ngắn cho khoảng 2.800 từ thông dụng nhất (danh sách NGSL). */
export function loadCommon(): DictWord[] {
  return readDir("content/learn/dict")
    .filter((f) => f.includes("common-"))
    .flatMap((f) => fs.readFileSync(f, "utf8").split(/\r?\n/).filter(Boolean))
    .map((l) => {
      const [w, pos, vi] = l.split("|");
      return { w: w!, pos: pos!, vi: vi! };
    });
}

interface OldGlossary {
  lemma: string;
  pos: string;
  ipa?: string;
  viMeaning: string;
  exampleEn?: string;
  exampleVi?: string;
  vocabId?: string;
}
export const loadGlossary = (): Record<string, OldGlossary> =>
  JSON.parse(fs.readFileSync("content/translations/glossary.json", "utf8"));

const OLD_POS: Record<string, string> = { noun: "n", verb: "v", adjective: "adj", adverb: "adv" };

/** Mọi từ đơn cần phiên âm: từ thông dụng, từ có bài riêng và từ trong bộ tra cũ. */
export function loadDictWords(): DictWord[] {
  const seen = new Map<string, DictWord>();
  for (const w of loadWords()) seen.set(w.w.toLowerCase(), { w: w.w, pos: w.pos, vi: w.vi });
  for (const d of loadCommon()) if (!seen.has(d.w)) seen.set(d.w, d);
  for (const [k, g] of Object.entries(loadGlossary())) {
    if (/^[a-z][a-z-]*$/.test(k) && !seen.has(k)) seen.set(k, { w: k, pos: OLD_POS[g.pos] ?? g.pos, vi: g.viMeaning });
  }
  return [...seen.values()];
}
