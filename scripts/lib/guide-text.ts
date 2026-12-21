/**
 * Đọc các trang hướng dẫn soạn tay (Speaking "Từ một câu thành câu trả lời",
 * Writing "Lập luận cho thuyết phục"). Cú pháp chung:
 *
 *   # ghi chú, bỏ qua
 *   ## id | Tiêu đề phần | Lời dẫn
 *   @ đầu mục | ... (các ô cách nhau bằng " | ")
 *   x, v, +, -, !, =, ?, p   một dòng thuộc mục đang mở, ý nghĩa do trang tự quy định
 *
 * Mỗi trang kiểm tra số ô của từng loại dòng bằng `shape`, sai là báo lỗi build.
 */
import fs from "node:fs";
import type { GuideSection } from "../../shared/schemas/learn.js";

const KINDS = new Set(["x", "v", "+", "-", "!", "=", "?", "p"]);

export function readGuide(file: string, problems: string[], shape: Record<string, Record<string, number>> = {}): GuideSection[] {
  const out: GuideSection[] = [];
  const name = file.split("/").pop();
  const cells = (s: string) => s.split(" | ").map((c) => c.trim());
  fs.readFileSync(file, "utf8").split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const at = `${name}:${i + 1}`;
    if (!line || (line.startsWith("#") && !line.startsWith("## "))) return;
    if (line.startsWith("## ")) {
      const [id = "", title = "", note = ""] = cells(line.slice(3));
      out.push({ id, title, note, items: [] });
      return;
    }
    const sec = out.at(-1);
    if (!sec) { problems.push(`${at} dòng nằm ngoài mọi phần`); return; }
    if (line.startsWith("@ ")) { sec.items.push({ head: cells(line.slice(2)), lines: [] }); return; }
    const k = line.slice(0, line.indexOf(" "));
    const item = sec.items.at(-1);
    if (!KINDS.has(k) || !item) { problems.push(`${at} không hiểu dòng: ${line.slice(0, 50)}`); return; }
    const parts = cells(line.slice(k.length + 1));
    const want = shape[sec.id]?.[k];
    if (want !== undefined && parts.length !== want) problems.push(`${at} dòng "${k}" cần ${want} ô, có ${parts.length}`);
    if (parts.some((p) => !p)) problems.push(`${at} có ô trống`);
    item.lines.push({ k, parts });
  });
  return out;
}
