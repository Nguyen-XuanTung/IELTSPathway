import { useState } from "react";
import { Link } from "react-router-dom";
import type { RetellDiscussItem } from "@shared/schemas/discovery";
import { Button, Card } from "../ui/Primitives";

export function RetellDiscussView({ items }: { items: RetellDiscussItem[] }) {
  const [formatFilter, setFormatFilter] = useState("all");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showSample, setShowSample] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [userDraft, setUserDraft] = useState("");

  const filtered =
    formatFilter === "all" ? items : items.filter((it) => it.format === formatFilter);
  const current = filtered[selectedIdx] ?? filtered[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {[
          { id: "all", label: "Tất cả 10 dạng" },
          { id: "retell_30s", label: "Kể lại 30 giây" },
          { id: "retell_1m", label: "Kể lại 1 phút" },
          { id: "summary_3_sentences", label: "Tóm tắt 3 câu" },
          { id: "explain_to_beginner", label: "Giải thích dễ hiểu" },
          { id: "opinion", label: "Nêu quan điểm" },
          { id: "explain_cause", label: "Giải thích nguyên nhân" },
          { id: "predict_outcome", label: "Dự đoán kết quả" },
          { id: "pros_cons", label: "Ưu và nhược điểm" },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFormatFilter(f.id);
              setSelectedIdx(0);
              setShowSample(false);
            }}
            className={`min-h-[34px] px-2.5 py-1 rounded border cursor-pointer ${
              formatFilter === f.id
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {current ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span>
              Bài {selectedIdx + 1} / {filtered.length} | {current.titleVi} | Cấp: {current.level}
            </span>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                disabled={selectedIdx === 0}
                onClick={() => {
                  setSelectedIdx((i) => Math.max(0, i - 1));
                  setShowSample(false);
                  setUserDraft("");
                }}
              >
                Bài trước
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={selectedIdx >= filtered.length - 1}
                onClick={() => {
                  setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
                  setShowSample(false);
                  setUserDraft("");
                }}
              >
                Bài tiếp
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">{current.promptEn}</h2>
            <p className="text-sm text-[var(--ink-secondary)]">{current.promptVi}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1.5">
              <div className="font-semibold text-[var(--accent-primary)]">Từ khóa & Câu mở đầu khi bí</div>
              <div>
                <strong>Từ khóa:</strong> {current.keywordsEn.join(" | ")}
              </div>
              <div>
                <strong>Khi bí mở lời:</strong> "{current.starterWhenStuckEn}"
              </div>
              <div>
                <strong>Cụm gợi ý:</strong> {current.usefulPhrasesEn.join(" | ")}
              </div>
            </div>
            <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1">
              <div className="font-semibold text-[var(--accent-primary)]">Dàn ý nhanh</div>
              <ol className="m-0 pl-4 space-y-1">
                {current.simpleOutlineEn.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="retell-draft-box" className="block text-xs font-medium text-[var(--ink-secondary)]">
              Viết nháp hoặc tập nói theo ý của riêng bạn (không cần học thuộc mẫu):
            </label>
            <textarea
              id="retell-draft-box"
              rows={3}
              value={userDraft}
              onChange={(e) => setUserDraft(e.target.value)}
              placeholder="Tự diễn đạt bằng tiếng Anh của bạn dựa trên từ khóa và dàn ý..."
              className="w-full p-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setShowSample((v) => !v)}>
              {showSample ? "Ẩn bài nói tham khảo" : "Chủ động xem bài tham khảo"}
            </Button>
            {showSample && (
              <Button size="sm" variant="ghost" onClick={() => setShowTranslation((v) => !v)}>
                {showTranslation ? "Ẩn bản dịch mẫu" : "Xem bản dịch mẫu"}
              </Button>
            )}
            <Link
              to="/speaking/studio"
              className="min-h-[34px] inline-flex items-center px-3 py-1 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
            >
              Mở Speaking Studio để thu âm
            </Link>
            <Link
              to="/playbook/speaking"
              className="min-h-[34px] inline-flex items-center px-3 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs"
            >
              Khung Speaking Playbook
            </Link>
          </div>

          {showSample && (
            <div className="p-3 rounded bg-[var(--bg-subtle)] text-sm space-y-1.5">
              <div>{current.sampleResponseEn}</div>
              {showTranslation && (
                <div className="text-xs text-[var(--ink-secondary)] border-t border-[var(--border-subtle)] pt-1.5">
                  {current.sampleResponseVi}
                </div>
              )}
            </div>
          )}
        </Card>
      ) : (
        <Card className="p-4 text-sm">Chưa có bài luyện phù hợp bộ lọc này.</Card>
      )}
    </div>
  );
}
