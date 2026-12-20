/**
 * Học liệu cũ hay khẳng định "bài này đạt Band 7.5", "từ vựng Band 7+". Không ai chấm những bài đó,
 * nên các khẳng định ấy được gỡ khỏi lời giải thích. Trường `band` (độ khó ước lượng) vẫn giữ.
 */
const N = String.raw`band\s*\d(?:[.,]\d)?\+?(?:\s*(?:-|–|đến|tới|hoặc|lên)\s*(?:band\s*)?\d(?:[.,]\d)?\+?)?(?:\s+trở lên)?`;
const RULES: [RegExp, string][] = [
  [new RegExp(String.raw`Bài(?: mẫu| viết| luận)?(?: này)? (?:đạt|ở)(?: chuẩn| mức| tầm)* ${N}(?: nhờ| vì| với)`, "gi"), "Điểm mạnh của bài là"],
  [new RegExp(String.raw`(?:Với )?(?:người học|thí sinh(?: Việt Nam)?|học viên|người Việt)(?: ở)?(?: mức| tầm)? ${N}`, "gi"), "nhiều người học"],
  [new RegExp(String.raw`Để (?:câu viết |bài Task 2 |bài viết )?(?:đạt|nâng lên|vươn lên)(?: mức| chuẩn)? ${N}, (?:bạn )?`, "gi"), "Muốn viết tốt hơn, bạn "],
  [new RegExp(String.raw`Ở(?: mức)? ${N}, (?:bạn )?`, "gi"), "Khi đã vững, bạn "],
  [new RegExp(String.raw`Ý ${N}`, "g"), "Ý còn yếu"],
  [new RegExp(String.raw`Lỗi phổ biến ở ${N}`, "g"), "Lỗi phổ biến"],
  [new RegExp(String.raw`\s*\((?:mức |chuẩn )?${N}\)`, "gi"), ""],
  [new RegExp(String.raw`(?:,)?(?:\s+(?:chuẩn|cấp|ở|cho|tầm|mức|đạt|tới|trình độ|từ|lên|của|mục tiêu|học thuật ở|đúng))*\s+${N}`, "gi"), ""],
  [new RegExp(String.raw`^${N}\s*`, "gi"), ""],
];
const upper = (s: string) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase()).replace(/([.!?]\s+)nhiều người học/g, "$1Nhiều người học").replace(/cả nhiều người học/g, "cả người học");

export function noBand(s: string): string {
  if (!/band\s*\d/i.test(s)) return s;
  let out = s;
  for (const [re, to] of RULES) out = out.replace(re, to);
  return upper(out.replace(/\s+([,.;:])/g, "$1").replace(/ {2,}/g, " ").trim());
}

export function deepNoBand<T>(x: T, key = ""): T {
  if (typeof x === "string") return (key === "band" ? x : noBand(x)) as T;
  if (Array.isArray(x)) return x.map((y) => deepNoBand(y as unknown, key)) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, deepNoBand(v as unknown, k)])) as T;
  return x;
}
