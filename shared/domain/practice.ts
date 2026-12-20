import type { Question, QuestionGroup } from "../schemas/practice.js";
import { countIeltsWords } from "../utils/text.js";
import { convertAcademicReadingRawToBand } from "./ieltsScoring.js";
import { distance } from "./answers.js";
import { QTYPES } from "./qtypes.js";

export type Mark = "right" | "wrong" | "blank" | "limit" | "spelling";

const SHORT: Record<string, string> = { T: "TRUE", F: "FALSE", NG: "NOT GIVEN", Y: "YES", N: "NO" };

/** Bỏ khác biệt không tính điểm: hoa thường, gạch nối, dấu câu ở cuối, khoảng trắng. */
export function clean(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").replace(/[-–]/g, " ").replace(/[.,;:!?"“”]+(?=\s|$)/g, "").replace(/(\d),(?=\d{3})/g, "$1").replace(/\s+/g, " ").trim();
}

/** Chấm một câu. Sai chính tả vẫn là sai như trong thi thật, nhưng được nói rõ để người học biết mình đã nghe hoặc đọc ra. */
export function markAnswer(group: Pick<QuestionGroup, "type" | "limit">, q: Pick<Question, "accepted">, given: string | undefined): Mark {
  const raw = given?.trim() ?? "";
  if (!raw) return "blank";
  if (QTYPES[group.type].kind === "choice") {
    const v = raw.toUpperCase();
    const full = group.type === "tfng" || group.type === "ynng" ? (SHORT[v] ?? v) : v;
    return q.accepted.some((a) => a.toUpperCase() === full) ? "right" : "wrong";
  }
  const v = clean(raw);
  if (!v) return "blank";
  const bare = (s: string) => s.replace(/^(?:the|an|a) /, "").replace(/^[$£€]/, "");
  if (q.accepted.some((a) => bare(clean(a)) === bare(v))) {
    // Thêm mạo từ làm vượt giới hạn từ thì vẫn mất điểm như thi thật.
    return group.limit && countIeltsWords(raw) > Math.max(group.limit, ...q.accepted.map((a) => countIeltsWords(a))) ? "limit" : "right";
  }
  if (group.limit && countIeltsWords(raw) > group.limit) return "limit";
  if (v.length > 4 && !/\d/.test(v) && q.accepted.some((a) => distance(clean(a), v) <= (v.length > 8 ? 2 : 1))) return "spelling";
  return "wrong";
}

export interface Score {
  right: number;
  answered: number;
  total: number;
}

export function scoreGroups(groups: QuestionGroup[], answers: Record<string, string>): Score {
  const s: Score = { right: 0, answered: 0, total: 0 };
  for (const g of groups)
    for (const q of g.qs) {
      const m = markAnswer(g, q, answers[q.id]);
      s.total++;
      if (m !== "blank") s.answered++;
      if (m === "right") s.right++;
    }
  return s;
}

/** Mốc Listening trên ielts.org: 16 câu là 5.0, 23 là 6.0, 30 là 7.0, 35 là 8.0. Các mức lẻ được nội suy. */
const LISTENING: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4]];

/**
 * Ước lượng band chỉ khi đó là đề đủ 40 câu và người học thật sự đã làm bài.
 * Nộp trắng, bỏ dở hoặc đúng quá ít thì trả về null, không bịa ra con số.
 */
export function estimateBand(skill: "reading" | "listening", s: Score): number | null {
  if (s.total !== 40 || s.answered < 30 || s.right < 10) return null;
  if (skill === "reading") return convertAcademicReadingRawToBand(s.right);
  return LISTENING.find(([n]) => s.right >= n)?.[1] ?? null;
}
