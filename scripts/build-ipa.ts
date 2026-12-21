/**
 * Sinh content/learn/dict/ipa.json từ từ điển phát âm misaki (Apache-2.0, hexgrad/misaki).
 * Dùng: tsx scripts/build-ipa.ts us_gold.json gb_gold.json
 * Chỉ cần chạy lại khi thêm từ mới; kết quả được commit để không phụ thuộc mạng.
 */
import fs from "node:fs";
import { loadDictWords } from "./lib/collect.js";

type Gold = Record<string, string | Record<string, string | null>>;
const VOWELS = "aeiouæɑɒɔəɛɜɪʊʌ";
const ONSETS = new Set(
  "p b t d k ɡ f v θ ð s z ʃ ʒ h m n l r w j tʃ dʒ pl pr pj bl br bj tr tw tj dr dw dj kl kr kw kj ɡl ɡr ɡw fl fr fj vj θr θw sp st sk sm sn sl sw sf ʃr hj mj nj spl spr spj str stj skr skw skj lj".split(" "),
);

export function toIpa(raw: string, uk: boolean): string {
  let s = raw
    .replace(/ʤ/g, "dʒ").replace(/ʧ/g, "tʃ").replace(/ɹ/g, "r").replace(/T/g, "t").replace(/ɾ/g, "t").replace(/g/g, "ɡ")
    .replace(/ᵊ/g, "ə").replace(/ᵻ/g, "ɪ").replace(/ɐ/g, "ə")
    .replace(/A/g, "eɪ").replace(/I/g, "aɪ").replace(/W/g, "aʊ").replace(/Y/g, "ɔɪ").replace(/O/g, "oʊ").replace(/Q/g, "əʊ")
    // Âm /eə/ kiểu Anh (chair, parent) được ghi là ɛː, phải đổi trước khi bỏ dấu dài.
    .replace(/ɛː/g, uk ? "ɛə" : "ɛ").replace(/ː/g, "");
  if (uk) s = s.replace(/ɛə/g, "eə").replace(/a(?![ɪʊ])/g, "æ").replace(/ɛ/g, "e");
  else s = s.replace(/ɛ/g, "e").replace(/ɜr/g, "ɝ");
  // Dấu dài theo quy ước từ điển học tập.
  s = s.replace(/ɑ/g, "ɑː").replace(/ɔ(?!ɪ)/g, "ɔː").replace(/ɜ/g, "ɜː").replace(/ɝ/g, "ɝː").replace(/u/g, "uː")
    .replace(/i(?!ə)/g, "iː").replace(/iː$/, (m, at: number) => (/[ˈˌ][^aeiouæɑɒɔəɛɜɪʊʌ]*$/.test(s.slice(0, at)) ? m : "i"));
  // misaki đặt dấu nhấn ngay trước nguyên âm; từ điển đặt ở đầu âm tiết.
  const out: string[] = [];
  for (const ch of s) {
    if (ch !== "ˈ" && ch !== "ˌ") {
      out.push(ch);
      continue;
    }
    let k = out.length;
    while (k > 0 && !VOWELS.includes(out[k - 1]!) && out[k - 1] !== "ː") k--;
    while (k < out.length && !ONSETS.has(out.slice(k).join(""))) k++;
    out.splice(k, 0, ch);
  }
  s = out.join("");
  const syllables = s.match(/eɪ|aɪ|aʊ|ɔɪ|oʊ|əʊ|ɪə|eə|ʊə|[aeiouæɑɒɔəɛɜɝɪʊʌ]ː?/g)?.length ?? 0;
  return syllables <= 1 ? s.replace(/[ˈˌ]/g, "") : s;
}

/** Những từ từ điển nguồn ghi theo cách ít gặp, đã đối chiếu từ điển học tập. */
const FIX: Record<string, [string, string]> = {
  embarrass: ["ɪmˈberəs", "ɪmˈbærəs"],
  embarrassed: ["ɪmˈberəst", "ɪmˈbærəst"],
  student: ["ˈstuːdənt", "ˈstjuːdənt"],
  worried: ["ˈwɝːid", "ˈwʌrid"],
  lineage: ["ˈlɪniɪdʒ", "ˈlɪniɪdʒ"],
  hobbyist: ["ˈhɑːbiɪst", "ˈhɒbiɪst"],
  recent: ["ˈriːsənt", "ˈriːsənt"],
  northern: ["ˈnɔːrðərn", "ˈnɔːðən"],
  southern: ["ˈsʌðərn", "ˈsʌðən"],
  schedule: ["ˈskedʒuːl", "ˈʃedjuːl"],
};

const POS_KEY: Record<string, string[]> = { v: ["VERB", "VBP", "VB"], n: ["NOUN"], adj: ["ADJ"], adv: ["ADV"] };
function pick(gold: Gold, word: string, pos: string): string | null {
  const hit = gold[word] ?? gold[word[0]!.toUpperCase() + word.slice(1)];
  if (!hit) return null;
  if (typeof hit === "string") return hit;
  for (const key of POS_KEY[pos] ?? []) if (hit[key]) return hit[key]!;
  return hit.DEFAULT ?? null;
}

const [usFile, gbFile] = process.argv.slice(2);
if (usFile && gbFile) {
  const us = JSON.parse(fs.readFileSync(usFile, "utf8")) as Gold;
  const gb = JSON.parse(fs.readFileSync(gbFile, "utf8")) as Gold;
  const out: Record<string, [string, string]> = {};
  const missing: string[] = [];
  for (const { w, pos } of loadDictWords()) {
    if (FIX[w.toLowerCase()]) {
      out[w.toLowerCase()] = FIX[w.toLowerCase()]!;
      continue;
    }
    const parts = w.toLowerCase().split(/[\s-]+/);
    const u = parts.map((p) => pick(us, p, pos));
    const g = parts.map((p) => pick(gb, p, pos) ?? pick(us, p, pos));
    if (u.some((x) => !x)) {
      missing.push(w);
      continue;
    }
    out[w.toLowerCase()] = [u.map((x) => toIpa(x!, false)).join(" "), g.map((x) => toIpa(x!, true)).join(" ")];
  }
  const body = Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`);
  fs.writeFileSync("content/learn/dict/ipa.json", `{\n${body.join(",\n")}\n}\n`);
  console.log(`${body.length} từ có phiên âm, thiếu ${missing.length}: ${missing.slice(0, 80).join(", ")}`);

  // Từ đọc khác theo từ loại (record, graduate): heteronyms.txt chọn tay cách đọc và nhãn, misaki cho phiên âm.
  const het: Record<string, [label: string, us: string, uk: string][]> = {};
  const byPos = (g: Gold, w: string) => (typeof g[w] === "object" ? (g[w] as Record<string, string | null>) : {});
  for (const line of fs.readFileSync("content/learn/dict/heteronyms.txt", "utf8").split(/\r?\n/)) {
    const m = /^([a-z]+)\s*\|\s*(.+)$/.exec(line.trim());
    if (!m) continue;
    const w = m[1]!;
    het[w] = m[2]!.split(";").map((part) => {
      const [key = "", label = ""] = part.split("=").map((x) => x.trim());
      const u = byPos(us, w)[key] ?? byPos(gb, w)[key];
      if (!u) throw new Error(`${w}: misaki không có cách đọc ${key}`);
      return [label, toIpa(u, false), toIpa(byPos(gb, w)[key] ?? u, true)];
    });
  }
  fs.writeFileSync("content/learn/dict/ipa-pos.json", `${JSON.stringify(het, null, 1)}\n`);
  console.log(`${Object.keys(het).length} từ đọc khác theo từ loại`);
}
