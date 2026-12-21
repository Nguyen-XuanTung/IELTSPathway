/**
 * Đóng gói học liệu thành các file nhỏ trong public/data để giao diện chỉ tải phần đang học.
 * Chạy tự động trước "npm run dev" và "npm run build". Không sửa file trong content/.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { findTarget, lemmaCandidates } from "../shared/domain/morph.js";
import type { AudioRef, Cue } from "../shared/schemas/learn.js";
import { planHash, unitPlans, wordPlan, type AudioPlan } from "./lib/audio-plan.js";
import { loadCommon, loadDictWords, loadGlossary, loadUnits, loadWords } from "./lib/collect.js";
import { buildLibrary } from "./lib/library.js";
import { convertListening } from "./lib/listening.js";
import { createWriter, readJson } from "./lib/io.js";
import { buildDaily, shrink } from "./lib/home.js";
import { buildExamples } from "./lib/examples.js";
import { pronFor } from "./lib/pron.js";

const OUT = "public/data";
fs.rmSync(OUT, { recursive: true, force: true });
const { write, sizes } = createWriter(OUT);
const problems: string[] = [];

/* ------------------------------ Âm thanh ------------------------------- */
const timings = fs.existsSync("content/learn/audio.json")
  ? readJson<Record<string, { hash: string; dur: number; cues: Cue[] }>>("content/learn/audio.json")
  : {};

/** Độ lớn âm thanh, tám mẫu mỗi giây, từ scripts/audio/peaks.py. */
const peaks = fs.existsSync("content/learn/peaks.json") ? readJson<Record<string, string>>("content/learn/peaks.json") : {};

/** Gắn mốc giây vào từng câu. File lệch với lời hiện tại thì bỏ, để không phát nhầm câu. */
export function attach(plan: AudioPlan): AudioRef | undefined {
  const t = timings[plan.id];
  const file = `public/audio/${plan.id}.mp3`;
  if (!t || t.hash !== planHash(plan) || !fs.existsSync(file)) {
    problems.push(`thiếu âm thanh: ${plan.id}`);
    return undefined;
  }
  plan.segments.forEach((s, i) => s.set(t.cues[i]!));
  return { src: `/audio/${plan.id}.mp3?v=${t.hash.slice(0, 6)}`, dur: t.dur, ...(peaks[plan.id] ? { wave: shrink(peaks[plan.id]!, 150) } : {}) };
}

/* ------------------------------- Bài học ------------------------------- */
const photos = fs.existsSync("content/learn/photos.json")
  ? readJson<Record<string, { alt: string; author: string; license: string; url: string }>>("content/learn/photos.json")
  : {};
const photoOf = (id: string) => {
  const p = photos[id];
  return p && fs.existsSync(`public/photos/${id}.webp`)
    ? { photo: `/photos/${id}.webp`, alt: p.alt, credit: { author: p.author, license: p.license, url: p.url } }
    : {};
};

const units = loadUnits().map((u) => {
  const [scene, extra] = unitPlans(u);
  const sceneAudio = attach(scene!);
  const extraAudio = attach(extra!);
  const { voices, ...rest } = u;
  void voices;
  return { ...rest, dur: Math.round(sceneAudio?.dur ?? 0), ...(sceneAudio ? { sceneAudio } : {}), ...(extraAudio ? { extraAudio } : {}), ...photoOf(u.id) };
});
for (const u of units) write(`units/${u.id}.json`, u);
write(
  "units/index.json",
  units.map(({ id, title, en, theme, level, goal, kind, dur, ...u }) => ({
    id, title, en, theme, level, goal, kind, dur, ...("photo" in u ? { photo: u.photo, alt: u.alt } : {}),
  })),
);

/* ------------------------------- Từ vựng ------------------------------- */
const ipa = readJson<Record<string, [string, string]>>("content/learn/dict/ipa.json");
const rank = new Map(
  fs.readFileSync("content/learn/dict/ngsl-rank.txt", "utf8").split(/\r?\n/).filter(Boolean).map((w, i) => [w, i + 1] as const),
);
const US: Record<string, string> = { realise: "realize", organise: "organize", recognise: "recognize", apologise: "apologize", behaviour: "behavior", neighbour: "neighbor", colour: "color", favourite: "favorite", centre: "center", practise: "practice", travelling: "travel" };

const words = loadWords().map((w) => {
  const audio = attach(wordPlan(w));
  const p = ipa[w.w.toLowerCase()];
  if (!p) problems.push(`thiếu phiên âm: ${w.w}`);
  const r = rank.get(w.w) ?? rank.get(US[w.w] ?? "");
  return { ...w, us: p?.[0] ?? "", uk: p?.[1] ?? "", ...pronFor(w.w, w.pos), ...(r ? { rank: r } : {}), ...(audio ? { audio } : {}) };
});
const dup = words.map((w) => w.id).filter((id, i, a) => a.indexOf(id) !== i);
if (dup.length) throw new Error(`Từ bị soạn hai lần: ${dup.join(", ")}`);
for (const w of words) write(`words/${w.id}.json`, w);
write("words/index.json", words.map(({ id, w, pos, vi, level, topic }) => ({ id, w, pos, vi, level, topic })));

/* --------------------------- Kho luyện IELTS --------------------------- */
const rankOf = (w: string): number => {
  for (const c of lemmaCandidates(w)) {
    const r = rank.get(c);
    if (r) return r;
  }
  return 9999;
};
const listening = convertListening(write, attach, problems);
const library = buildLibrary({ write, problems, ipa, rankOf });

buildDaily(write, peaks, problems);
const ex = buildExamples(write, problems);
console.log(`Ví dụ từ kho câu: ${ex.words} từ, ${ex.withSix} từ đủ 6 câu, ${ex.none} từ chưa có câu nào, bỏ ${ex.wrongPos} chỗ sai từ loại`);
if (ex.untagged) console.log(`  ${ex.untagged} câu chưa gắn từ loại nên chưa lọc được, xem đầu scripts/lib/examples.ts`);

/* ------------------------------- Từ điển ------------------------------- */
interface Pair {
  en: string;
  vi: string;
}
const pool: Pair[] = [
  ...units.flatMap((u) => [...u.phrases.flatMap((p) => p.examples), ...u.drills]),
  ...words.flatMap((w) => w.examples),
  ...fs.readdirSync("content/discovery/phrases").flatMap((f) =>
    readJson<{ secondExampleEn: string; secondExampleVi: string }[]>(`content/discovery/phrases/${f}`).map((p) => ({ en: p.secondExampleEn, vi: p.secondExampleVi })),
  ),
  ...fs.readdirSync("content/discovery/shadowing").flatMap((f) =>
    readJson<{ textEn: string; viMeaning: string }[]>(`content/discovery/shadowing/${f}`).map((p) => ({ en: p.textEn, vi: p.viMeaning })),
  ),
].filter((p) => p.en && p.vi && !/[“”]/.test(p.en));
const bag = pool.map((p) => ({ p, n: p.en.split(/\s+/).length, set: p.en.toLowerCase() }));

/** Câu thật trong ứng dụng có chứa từ này, câu ngắn trước. */
function examplesOf(word: string, max: number): [string, string][] {
  const stem = word.slice(0, Math.max(3, word.length - 2)).toLowerCase();
  const hits = bag.filter((b) => b.n >= 4 && b.n <= 14 && b.set.includes(stem) && findTarget(b.p.en, word));
  hits.sort((a, b) => Math.abs(a.n - 7) - Math.abs(b.n - 7));
  return hits.slice(0, max).map((b) => [b.p.en, b.p.vi]);
}

export interface DictEntry {
  p: string;
  v: string;
  u?: string;
  k?: string;
  x?: [string, string][];
  /** Đường dẫn tới trang từ đầy đủ. */
  l?: string;
  r?: number;
}
const FUNCTION_POS = new Set(["art", "conj", "prep", "det", "pron", "modal"]);
const dict: Record<string, Record<string, DictEntry>> = {};
const core = new Map(words.map((w) => [w.w.toLowerCase(), w]));
const glossary = loadGlossary();
for (const d of loadDictWords()) {
  const key = d.w.toLowerCase();
  const p = ipa[key];
  const g = glossary[key];
  const full = core.get(key);
  const x: [string, string][] = full
    ? full.examples.slice(0, 2).map((e) => [e.en, e.vi])
    : g?.exampleEn && g.exampleVi
      ? [[g.exampleEn, g.exampleVi]]
      : examplesOf(key, FUNCTION_POS.has(d.pos) ? 1 : 3);
  const r = rank.get(key);
  const old = g?.ipa?.replace(/[/.]/g, "");
  (dict[key[0]!] ??= {})[key] = {
    p: d.pos, v: d.vi,
    ...(p ? { u: p[0], k: p[1] } : old ? { k: old } : {}),
    ...(x.length ? { x } : {}),
    ...(full ? { l: `/vocabulary/${full.id}` } : library.vocabLink.get(key) ? { l: library.vocabLink.get(key)! } : {}),
    ...(r ? { r } : {}),
  };
}
for (const [letter, entries] of Object.entries(dict)) write(`dict/${letter}.json`, entries);

/* Lộ trình 2.800 từ thông dụng, chia theo nhóm 200 từ. */
const common = loadCommon();
const inCore = (w: string) => core.get(w) ?? [...core.values()].find((c) => US[c.w] === w);
const byRank = [...rank.entries()].map(([w]) => {
  const hit = common.find((c) => c.w === w) ?? (glossary[w] ? { w, pos: OLD(glossary[w].pos), vi: glossary[w].viMeaning } : null);
  const full = inCore(w);
  return { w, pos: hit?.pos ?? "", vi: hit?.vi ?? "", u: ipa[w]?.[0] ?? "", ...(full ? { id: full.id } : {}) };
});
function OLD(pos: string): string {
  return ({ noun: "n", verb: "v", adjective: "adj", adverb: "adv" } as Record<string, string>)[pos] ?? pos;
}
for (let i = 0; i < byRank.length; i += 200) write(`words/common-${i / 200 + 1}.json`, byRank.slice(i, i + 200));

const search = [
  ...units.map((u) => ({ t: u.title, s: u.en, k: "Nghe tình huống", to: `/explore/tinh-huong/${u.id}` })),
  ...words.map((w) => ({ t: w.w, s: w.vi, k: "Từ vựng", to: `/vocabulary/${w.id}` })),
  ...listening.search,
  ...library.search,
];
write("search.json", search);

/* Danh sách file cho phần "Học khi mất mạng", kèm dung lượng để hiện trước khi tải. */
const PACKS: Record<string, RegExp> = {
  core: /^(daily|dict|words|grammar|drills|topics|search|version)/, listening: /^(listening|units)\//, reading: /^reading\//, writing: /^(writing|express|ideas)\//,
  speaking: /^speaking\//, vocab: /^(vocab|phrases)\//, explore: /^explore\//,
};
const audioFiles = (dir: string): [string, number][] => (fs.existsSync(`public/audio/${dir}`) ? fs.readdirSync(`public/audio/${dir}`).filter((f) => f.endsWith(".mp3")).flatMap((f): [string, number][] => {
  const t = timings[`${dir}/${f.slice(0, -4)}`];
  return t ? [[`/audio/${dir}/${f}?v=${t.hash.slice(0, 6)}`, fs.statSync(`public/audio/${dir}/${f}`).size]] : [];
}) : []);
write("offline.json", Object.fromEntries(Object.entries(PACKS).map(([id, re]) => [id, [
  ...[...sizes.entries()].filter(([f]) => re.test(f)).map(([f, n]): [string, number] => [`/data/${f}`, n]),
  ...(id === "listening" ? [...audioFiles("l"), ...audioFiles("u")] : id === "core" ? audioFiles("w") : []),
]])));

const total = [...sizes.values()].reduce((a, b) => a + b, 0);
const biggest = [...sizes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, n]) => `${f} ${Math.round(n / 1024)}KB`);
console.log(`public/data: ${sizes.size} file, ${(total / 1048576).toFixed(1)} MB. Lớn nhất: ${biggest.join(", ")}`);
if (problems.length) {
  const missingAudio = problems.filter((p) => p.startsWith("thiếu âm thanh"));
  console.warn(`${missingAudio.length} file âm thanh thiếu hoặc đã cũ (npm run audio:plan)`);
  problems.filter((p) => !p.startsWith("thiếu âm thanh")).slice(0, process.argv.includes("--all") ? 9999 : 30).forEach((p) => console.warn(`- ${p}`));
}
if (process.argv.includes("--strict") && problems.length) process.exit(1);
const digest = createHash("sha1");
for (const f of sizes.keys()) digest.update(f).update(fs.readFileSync(path.join(OUT, f)));
fs.writeFileSync(path.join(OUT, "version.json"), JSON.stringify({ units: units.length, words: words.length, hash: digest.digest("hex").slice(0, 10) }));
