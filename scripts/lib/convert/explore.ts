/** Truyện, khoa học, tình huống giả định, video: kho đọc và nghe bổ trợ. */
import { findTarget } from "../../../shared/domain/morph.js";
import { readBatches, type Write } from "../io.js";
import type { SearchItem } from "../library.js";
import { shuffled } from "./reading.js";

type Any = Record<string, unknown>;
export interface Story {
  id: string;
  kind: "story" | "serial" | "world" | "whatif";
  title: string;
  hook: string;
  level: string;
  words: number;
  paras: { en: string; vi: string }[];
  terms: { en: string; vi: string; note?: string }[];
  next?: { id: string; title: string };
  /** Cùng câu chuyện, viết ở mức khác. */
  versions?: { level: string; paras: { en: string; vi: string }[] }[];
}

/** Ước lượng mức theo từ ngoài nhóm thông dụng và độ dài câu, vì nhãn cũ không khớp độ khó thật. */
export function levelOf(text: string, rank: (w: string) => number): { level: string; rare: number; sent: number } {
  const all = text.match(/[A-Za-z']+/g) ?? [];
  // Tên riêng không tính là từ khó.
  const words = all.filter((w) => !(/^[A-Z]/.test(w) && rank(w.toLowerCase()) === 9999)).map((w) => w.toLowerCase().replace(/'s$/, ""));
  const rare = words.filter((w) => w.length > 2 && rank(w) > 2000).length / Math.max(1, words.length);
  const sent = words.length / Math.max(1, (text.match(/[.!?](?=\s|$)/g) ?? []).length);
  const score = rare * 100 + sent * 0.9;
  return { level: score < 20 ? "A2" : score < 34 ? "B1" : score < 48 ? "B2" : "C1", rare, sent };
}

const paras = (list: Any[]) => list.map((p) => ({ en: (p.originalEn as string).replace(/\s+/g, " ").trim(), vi: (p.viMeaning as string) ?? "" }));
const terms = (list: Any[]) => {
  const seen = new Set<string>();
  return list.flatMap((p) => (p.vocabNotes as Any[]) ?? []).map((v) => ({ en: v.termEn as string, vi: v.meaningInContextVi as string, ...(v.commonMistakeVi ? { note: v.commonMistakeVi as string } : {}) })).filter((t) => t.en && !seen.has(t.en) && seen.add(t.en));
};

const PROMO = new Set(["vid-016", "vid-017", "vid-018", "vid-019", "vid-020", "vid-021", "vid-022", "vid-143", "vid-164", "vid-185", "vid-205", "vid-225", "vid-245", "vid-115", "vid-280"]);

export function convertExplore(write: Write, rank: (w: string) => number, problems: string[]): { search: SearchItem[]; stories: Story[] } {
  const out: Story[] = [];
  const add = (s: Omit<Story, "level" | "words">) => {
    const text = s.paras.map((p) => p.en).join(" ");
    for (const t of s.terms) if (!findTarget(text, t.en)) t.note = t.note ?? "";
    if (s.paras.some((p) => !p.vi)) problems.push(`${s.id}: thiếu bản dịch đoạn`);
    out.push({ ...s, level: levelOf(text, rank).level, words: text.split(/\s+/).length });
  };
  for (const s of readBatches<Any>("content/discovery/stories")) {
    const eds = (s.editions as Any[]).map((x) => ({ p: paras(x.paragraphs as Any[]), raw: x }));
    const e = eds[0]!.raw;
    add({ ...(eds.length > 1 ? { versions: eds.map((x) => ({ level: levelOf(x.p.map((y) => y.en).join(" "), rank).level, paras: x.p })) } : {}),
      id: s.id as string, kind: "story", title: s.title as string, hook: s.summaryVi as string, paras: paras(e.paragraphs as Any[]), terms: terms(e.paragraphs as Any[]) });
  }
  const serials: Any[] = [];
  for (const x of readBatches<Any>("content/discovery/serials")) {
    if (!x.seriesId || !Array.isArray(x.chapters)) continue;
    const ch = x.chapters as Any[];
    serials.push({ id: x.seriesId, title: x.title, premise: x.premiseVi, chapters: ch.map((c) => ({ id: c.id, title: c.title })) });
    ch.forEach((c, i) => add({
      id: c.id as string, kind: "serial", title: `${x.title as string}: ${c.title as string}`, hook: (c.previousRecapVi as string) || (x.premiseVi as string), paras: paras(c.paragraphs as Any[]), terms: terms(c.paragraphs as Any[]),
      ...(ch[i + 1] ? { next: { id: ch[i + 1]!.id as string, title: ch[i + 1]!.title as string } } : {}),
    }));
  }
  for (const [dir, kind] of [["world", "world"], ["what-if", "whatif"]] as const)
    for (const s of readBatches<Any>(`content/discovery/${dir}`)) add({ id: s.id as string, kind, title: s.title as string, hook: s.questionHookVi as string, paras: paras(s.sections as Any[]), terms: terms(s.sections as Any[]) });

  for (const s of out) write(`explore/${s.id}.json`, s);
  write("explore/index.json", { items: out.map(({ id, kind, title, hook, level, words }) => ({ id, kind, title, hook: hook.length > 130 ? `${hook.slice(0, 127).replace(/\s+\S*$/, "")}…` : hook, level, words })), serials });
  const videos = readBatches<Any>("content/discovery/videos").filter((v) => !PROMO.has(v.id as string));
  const channels = [...new Set(videos.map((v) => v.channel as string))];
  write("explore/videos.json", shuffled(videos, "v").map((v) => ({ id: v.videoId, title: v.title, channel: v.channel, about: v.summaryVi })).sort((a, b) => channels.indexOf(a.channel as string) - channels.indexOf(b.channel as string)));
  return { stories: out, search: out.map((s) => ({ t: s.title, s: s.hook.slice(0, 90), k: s.kind === "story" || s.kind === "serial" ? "Truyện" : "Khám phá", to: `/explore/${s.id}` })) };
}

