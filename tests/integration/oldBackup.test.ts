import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { exportUserBackup, openAppDatabase } from "../../server/db/sqlite.js";
import type { ReviewCard } from "@shared/domain/cards";
import { convertOldBackup, isOldBackup } from "@/lib/oldData";
import { importRecords, list, read } from "@/lib/store";

const load = <T>(file: string): Promise<T> => Promise.resolve(JSON.parse(fs.readFileSync(`public/data/${file}`, "utf8")) as T);

/* Dùng chính phần xuất sao lưu của máy chủ bản 1, để chắc file người học đang giữ thật sự đọc được. */
describe("bản sao lưu của phiên bản 1", () => {
  it("giữ lịch ôn, bài viết, sổ lỗi, kết quả đọc, và không nhận vơ từ chưa học", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ielts-cu-"));
    const db = await openAppDatabase(path.join(dir, "t.db"));
    try {
      const card = "INSERT INTO fsrs_cards (card_key, vocab_id, mode, stability, difficulty, reps, lapses, state, last_review_at, due_at) VALUES (?,?,?,?,?,?,?,?,?,?)";
      await db.execute(card, ["voc-0001:passive", "voc-0001", "passive", 30, 4, 6, 0, "review", "2026-11-01T00:00:00.000Z", "2026-12-01T00:00:00.000Z"]);
      await db.execute(card, ["voc-0001:active", "voc-0001", "active", 3, 6, 2, 1, "review", "2026-11-02T00:00:00.000Z", "2026-11-05T00:00:00.000Z"]);
      await db.execute(card, ["voc-0002:passive", "voc-0002", "passive", 0, 5, 0, 0, "new", null, "2026-11-05T00:00:00.000Z"]);
      await db.execute("INSERT INTO writing_drafts (id, task_id, task_type, mode, first_draft, current_text, word_count, elapsed_seconds, updated_at) VALUES (?,?,?,?,?,?,?,?,?)", ["d1", "wt2-001", "writing_task_2", "study", "cũ", "Homework helps children.", 3, 600, "2026-11-03T00:00:00.000Z"]);
      await db.execute("INSERT INTO error_notebook (id, original_text, category, correction, explanation_vi, context, skill, discovered_at, next_review_at) VALUES (?,?,?,?,?,?,?,?,?)", ["e1", "I am agree", "grammar", "I agree", "agree là động từ", "I am agree with this.", "writing", "2026-11-03T00:00:00.000Z", "2026-11-04T00:00:00.000Z"]);
      await db.execute("INSERT INTO reading_attempts (id, passage_or_test_id, kind, mode, raw_score, total_questions, elapsed_seconds, submitted, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", ["r1", "rd-001", "passage", "study", 9, 13, 900, 1, "2026-11-03T00:00:00.000Z", "2026-11-03T00:00:00.000Z"]);
      await db.execute("INSERT INTO reading_attempts (id, passage_or_test_id, kind, mode, raw_score, total_questions, elapsed_seconds, submitted, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", ["r2", "rd-002", "passage", "study", null, 13, 20, 0, "2026-11-03T00:00:00.000Z", "2026-11-03T00:00:00.000Z"]);
      const file: unknown = JSON.parse(JSON.stringify(await exportUserBackup(db)));

      expect(isOldBackup(file)).toBe(true);
      if (!isOldBackup(file)) return;
      const { records, counts } = await convertOldBackup(file, load);
      expect(counts).toEqual({ cards: 1, essays: 1, mistakes: 1, attempts: 1 });
      await importRecords(records);

      // Hai thẻ cũ của một từ gộp lại, lấy bên nhớ kém hơn.
      const cards = list<ReviewCard>("card");
      expect(cards).toHaveLength(1);
      expect(cards[0]!.value.memory).toMatchObject({ stability: 3, reps: 2, lapses: 1, dueAt: "2026-11-05T00:00:00.000Z" });
      expect(read("draft", "essay/wt2-001")).toEqual({ text: "Homework helps children.", secs: 600 });
      expect(read("mistake", "old-e1")).toMatchObject({ wrong: "I am agree", right: "I agree" });
      expect(list("attempt")).toHaveLength(1);
      // Mọi bảng gốc vẫn được giữ nguyên vẹn để sau này cần thì lấy lại.
      expect(read<unknown[]>("legacy", "fsrs_cards")).toHaveLength(3);

      // Nhập lại lần nữa không tạo bản ghi thừa.
      const again = await importRecords((await convertOldBackup(file, load)).records);
      expect(again).toMatchObject({ added: 0, updated: 0 });
    } finally {
      await db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
