import type { ReviewCard } from "@shared/domain/cards";
import type { FsrsCardState } from "@shared/schemas/user";
import type { Attempt } from "./attempts";
import { wordCardId } from "./cards";
import { loadData } from "./data";
import type { StoredRecord } from "./store";
import type { Mistake } from "@/features/Hints";

/**
 * Chuyển bản sao lưu của phiên bản 1 (xuất từ trang Cài đặt cũ) sang dạng lưu mới.
 * Bản gốc của mọi bảng được giữ nguyên dưới loại "legacy", nên không mất thứ gì chưa chuyển được.
 */
type Row = Record<string, unknown>;
export interface OldBackup {
  schemaVersion: 1 | 2;
  exportedAt: string;
  tables: Record<string, Row[] | undefined>;
}
interface VocabWord {
  id: string;
  w: string;
  vi: string;
  us: string;
  err: string;
  ex: { en: string; vi: string }[];
}

export function isOldBackup(x: unknown): x is OldBackup {
  const b = x as OldBackup;
  return !!b && (b.schemaVersion === 1 || b.schemaVersion === 2) && !!b.tables && typeof b.tables === "object" && Array.isArray(b.tables.fsrs_cards);
}

const s = (x: unknown) => (typeof x === "string" ? x : "");
const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
const time = (x: unknown, fallback: number) => {
  const t = Date.parse(s(x));
  return Number.isFinite(t) ? t : fallback;
};

export async function convertOldBackup(b: OldBackup, load: typeof loadData = loadData): Promise<{ records: StoredRecord[]; counts: { cards: number; essays: number; mistakes: number; attempts: number } }> {
  const now = time(b.exportedAt, Date.now());
  const records: StoredRecord[] = [];
  const counts = { cards: 0, essays: 0, mistakes: 0, attempts: 0 };
  for (const [table, rows] of Object.entries(b.tables)) if (rows?.length) records.push({ key: `legacy:${table}`, value: rows, at: now });

  /* Mỗi từ cũ có hai thẻ (nhận ra và dùng được). Gộp về một thẻ, lấy bên nhớ kém hơn để không nhận vơ là đã thuộc. */
  const topicOf = await load<Record<string, string>>("vocab/ids.json");
  const weakest = new Map<string, Row>();
  for (const r of b.tables.fsrs_cards ?? []) {
    const id = s(r.vocab_id);
    const old = weakest.get(id);
    if (topicOf[id] && (!old || n(r.stability) < n(old.stability))) weakest.set(id, r);
  }
  const topics = [...new Set([...weakest.keys()].map((id) => topicOf[id]!))];
  const words = new Map<string, VocabWord>();
  for (const list of await Promise.all(topics.map((t) => load<VocabWord[]>(`vocab/${t}.json`)))) for (const w of list) words.set(w.id, w);
  for (const [id, r] of weakest) {
    const w = words.get(id);
    if (!w || n(r.reps) === 0) continue;
    const key = wordCardId(w.w);
    const due = new Date(time(r.due_at, now)).toISOString();
    const memory: FsrsCardState = {
      cardKey: key, vocabId: key, mode: "active", stability: n(r.stability), difficulty: n(r.difficulty) || 5, elapsedDays: n(r.elapsed_days), scheduledDays: n(r.scheduled_days),
      reps: n(r.reps), lapses: n(r.lapses), state: (["new", "learning", "review", "relearning"].includes(s(r.state)) ? s(r.state) : "review") as FsrsCardState["state"], lastReviewAt: s(r.last_review_at) || null, dueAt: due,
    };
    const card: ReviewCard = { type: "item", en: w.w, vi: w.vi, ...(w.us ? { ipa: w.us } : {}), ...(w.err ? { note: w.err } : {}), examples: w.ex, link: `/vocabulary/chu-de/${topicOf[id]}/${id}`, memory, log: [], addedAt: s(r.last_review_at) || b.exportedAt };
    records.push({ key: `card:${key}`, value: card, at: time(r.last_review_at, now) });
    counts.cards++;
  }

  for (const d of b.tables.writing_drafts ?? []) {
    const text = s(d.current_text) || s(d.first_draft);
    if (!text.trim() || !s(d.task_id)) continue;
    records.push({ key: `draft:essay/${s(d.task_id)}`, value: { text, secs: n(d.elapsed_seconds) }, at: time(d.updated_at, now) });
    counts.essays++;
  }
  for (const e of b.tables.error_notebook ?? []) {
    if (!s(e.original_text)) continue;
    const value: Mistake = { wrong: s(e.original_text), right: s(e.correction), why: s(e.explanation_vi), sentence: s(e.context), from: "Sổ lỗi bản cũ", at: s(e.discovered_at) || b.exportedAt };
    records.push({ key: `mistake:old-${s(e.id)}`, value, at: time(e.discovered_at, now) });
    counts.mistakes++;
  }
  for (const a of b.tables.reading_attempts ?? []) {
    const ref = s(a.passage_or_test_id);
    if (!n(a.submitted) || !ref || typeof a.raw_score !== "number") continue;
    const test = ref.startsWith("rt-");
    const at = s(a.updated_at) || b.exportedAt;
    const value: Attempt = { skill: "reading", ref, title: test ? `Đề đọc ${Number(ref.slice(3))}` : `Bài đọc ${ref.slice(3)}`, to: test ? `/tests/reading/${ref}` : `/reading/${ref}`, mode: test ? "test" : "practice", right: a.raw_score, total: n(a.total_questions), secs: n(a.elapsed_seconds), at };
    records.push({ key: `attempt:${ref}/${at}`, value, at: time(at, now) });
    counts.attempts++;
  }
  return { records, counts };
}
