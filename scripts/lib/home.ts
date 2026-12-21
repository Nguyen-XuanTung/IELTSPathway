/**
 * Mỗi kỹ năng vài chục mẩu ngắn, mỗi ngày hiện một mẩu: một câu để nghe, một nhận định để đối chiếu,
 * một câu sai để sửa, một đề để nói, một từ để nhớ. Gói vào một file nhỏ cho trang chủ và đầu trang kỹ năng.
 */
import fs from "node:fs";
import { diffWords } from "../../shared/domain/answers.js";
import type { Daily } from "../../shared/schemas/daily.js";
import type { Listening, Passage } from "../../shared/schemas/practice.js";
import { readJson, type Write } from "./io.js";

const OUT = "public/data";
const read = <T>(f: string) => readJson<T>(`${OUT}/${f}`);
const pickEven = <T>(list: T[], n: number): T[] => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]!));
/** Câu sai và câu đúng gộp thành một dòng có dấu bút đỏ: chữ giữ nguyên, chữ gạch bỏ, chữ viết thêm. */
const marks = (no: string, ok: string): Daily["fix"][number]["ok"] => diffWords(no, ok).tokens.flatMap((t): Daily["fix"][number]["ok"] =>
  t.state === "typo" ? [[t.typed!, "out"], [t.text, "in"]] : [[t.text, t.state === "missing" ? "in" : t.state === "extra" ? "out" : "same"]]);
const files = (dir: string, re: RegExp) => fs.readdirSync(`${OUT}/${dir}`).filter((f) => re.test(f)).map((f) => `${dir}/${f}`);

/** Rút chuỗi độ lớn xuống n cột, mỗi cột lấy giá trị lớn nhất trong khoảng của nó. */
export const shrink = (s: string, n: number): string =>
  s.length <= n ? s : Array.from({ length: n }, (_, i) => [...s.slice(Math.floor((i * s.length) / n), Math.max(Math.floor((i * s.length) / n) + 1, Math.floor(((i + 1) * s.length) / n)))].sort().at(-1)).join("");

export function buildDaily(write: Write, peaks: Record<string, string>, problems: string[]): void {
  const listen: Daily["listen"] = files("listening", /^ls-/).map((f) => read<Listening>(f)).flatMap((p) => {
    if (!p.audio) return [];
    const good = p.lines.filter((l) => l.t && l.en.split(" ").length >= 8 && l.en.split(" ").length <= 16 && !/\b[A-Z], [A-Z]\b/.test(l.en));
    return pickEven(good, 4).map((l) => ({ id: p.id, title: p.title, part: p.section, src: p.audio!.src, t: l.t!, en: l.en, vi: l.vi, wave: shrink((peaks[`l/${p.id}`] ?? "").slice(Math.floor(l.t![0] * 8), Math.ceil(l.t![1] * 8)), 44) }));
  });

  const reading: Daily["read"] = files("reading", /^rd-\d/).map((f) => read<Passage>(f)).flatMap((p) => {
    const g = p.groups.find((x) => x.type === "tfng");
    const q = g?.qs.find((x) => x.quote && x.quote.length < 190 && x.prompt.length < 120 && /^(TRUE|FALSE)$/.test(x.accepted[0] ?? ""));
    if (!q) return [];
    const text = p.paras.find((x) => x.text.includes(q.quote!))?.text ?? "";
    const at = text.indexOf(q.quote!);
    const before = text.slice(0, at).trimEnd();
    const prev = before.slice(Math.max(before.lastIndexOf(". ", before.length - 2) + 2, 0));
    const lead = at > 0 && prev.length < 170 ? `${prev} ` : "";
    return [{ id: p.id, title: p.title, lead, mark: q.quote!, say: q.prompt, key: q.accepted[0] as "TRUE" | "FALSE", why: q.why }];
  });

  const fix: Daily["fix"] = read<{ group: string; items: { no: string; ok: string; why: string; vi: string }[] }[]>("writing/mistakes.json").flatMap((g) =>
    pickEven(g.items.filter((x) => x.no.length <= 92 && x.ok.length <= 100), 8).map((x) => ({ no: x.no, ok: marks(x.no, x.ok), why: x.why, vi: x.vi })),
  );

  const cards = read<{ p2: { id: string; title: string }[] }>("speaking/index.json").p2;
  const speak: Daily["speak"] = pickEven(cards, 40).map((c) => {
    const x = read<{ prompt: string; bullets: string[]; photo?: string; alt?: string }>(`speaking/${c.id}.json`);
    return { id: c.id, title: c.title, en: x.prompt, bullets: x.bullets, ...(x.photo ? { photo: x.photo, alt: x.alt ?? "" } : {}) };
  });

  type W = { id: string; w: string; pos: string; uk: string; us: string; vi: string; ex: { en: string; vi: string }[]; photo?: { src: string; alt: string; credit: { author: string; license: string; url: string } } };
  const word: Daily["word"] = read<{ topic: string }[]>("vocab/index.json").flatMap(({ topic }) =>
    read<W[]>(`vocab/${topic}.json`).filter((w) => w.photo).map((w) => ({ id: w.id, topic, w: w.w, uk: w.uk, us: w.us, vi: w.vi, en: w.ex[0]!.en, exVi: w.ex[0]!.vi, photo: w.photo!.src, alt: w.photo!.alt, credit: w.photo!.credit })),
  );

  const daily: Daily = { listen, read: pickEven(reading, 40), fix, speak, word: pickEven(word, 60) };
  for (const [k, v] of Object.entries(daily)) if (!v.length) problems.push(`trang chủ thiếu mẩu: ${k}`);
  write("daily.json", daily);
}
