import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookmarkCheck, BookmarkPlus, Search, Volume2 } from "lucide-react";
import type { ContextualPhraseEntry } from "@shared/schemas/discovery";
import { normalizeSearchText } from "@shared/utils/vietnameseSearch";
import { saveContextPhraseToFsrs } from "../../lib/discovery";
import { speakEnglishText } from "../../lib/speech";
import { Button, Card } from "../ui/Primitives";

const CATEGORY_LABELS: Record<string, string> = {
  all: "Tất cả 12 nhóm",
  phrasal_verbs: "Phrasal verbs",
  collocations: "Collocations",
  lexical_chunks: "Cụm từ cố định (Chunks)",
  common_expressions: "Diễn đạt thông dụng",
  conversational_patterns: "Mẫu hội thoại",
  academic_phrases: "Cụm học thuật",
  cause_and_effect: "Nguyên nhân & hệ quả",
  comparison_structures: "So sánh",
  storytelling_expressions: "Kể chuyện",
  expressions_of_uncertainty: "Diễn đạt sự chưa chắc chắn",
  descriptions_of_feelings: "Miêu tả cảm xúc",
  everyday_requests: "Đề nghị hàng ngày",
};

export function VocabularyInContextView({ phrases }: { phrases: ContextualPhraseEntry[] }) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [feedbackMap, setFeedbackMap] = useState<Record<string, "known" | "practice">>({});

  const filtered = useMemo(() => {
    const qNorm = normalizeSearchText(query);
    return phrases.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (!qNorm) return true;
      const hay = normalizeSearchText(
        `${p.headwordOrChunkEn} ${p.originalSentenceEn} ${p.meaningInContextVi} ${p.collocations.join(" ")}`,
      );
      return hay.includes(qNorm);
    });
  }, [phrases, category, query]);

  const pageSize = 18;
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  async function saveToFsrs(p: ContextualPhraseEntry) {
    await saveContextPhraseToFsrs({
      phraseEn: p.headwordOrChunkEn,
      originalSentenceEn: p.originalSentenceEn,
      simpleEn: p.simpleEnDefinition,
      meaningVi: p.meaningInContextVi,
      collocations: p.collocations,
      sourceItemKey: `phrase:${p.id}`,
    });
    setSavedIds((prev) => new Set([...prev, p.id]));
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm cụm từ theo nghĩa Việt, ngữ cảnh hoặc từ gốc (ví dụ: catch, run out of)..."
              className="w-full min-h-[40px] pl-8 pr-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
          </div>
          <select
            aria-label="Lọc nhóm cụm từ"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] px-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
          >
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div className="text-xs text-[var(--ink-muted)]">
          Đang hiển thị {filtered.length} cụm từ theo ngữ cảnh. Khi lưu FSRS, hệ thống giữ nguyên câu gốc để bạn nhớ tình huống trước khi lật nghĩa.
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {pageItems.map((p) => {
          const isSaved = savedIds.has(p.id);
          const status = feedbackMap[p.id];
          return (
            <Card key={p.id} className="space-y-2 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <strong className="text-base text-[var(--accent-primary)]">
                      {p.headwordOrChunkEn}
                    </strong>
                    <button
                      type="button"
                      aria-label={`Nghe ${p.headwordOrChunkEn}`}
                      onClick={() => speakEnglishText(p.originalSentenceEn)}
                      className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {CATEGORY_LABELS[p.category] ?? p.category} | {p.pronunciationTipEn}
                  </div>
                </div>

                <Button
                  size="sm"
                  variant={isSaved ? "primary" : "secondary"}
                  onClick={() => saveToFsrs(p)}
                >
                  {isSaved ? (
                    <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isSaved ? "Đã lưu FSRS" : "Lưu vào FSRS"}</span>
                </Button>
              </div>

              <div className="p-2.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1 text-xs">
                <div className="font-editorial text-sm text-[var(--ink-primary)]">
                  "{p.originalSentenceEn}"
                </div>
                <div>
                  <strong>Giải thích tiếng Anh dễ hiểu:</strong> {p.simpleEnDefinition}
                </div>
                <div>
                  <strong>Nghĩa trong ngữ cảnh này:</strong> {p.meaningInContextVi}
                </div>
              </div>

              <div className="text-xs space-y-1 text-[var(--ink-secondary)]">
                <div>
                  <strong>Collocations:</strong> {p.collocations.join(" | ")}
                </div>
                <div>
                  <strong>Ngữ cảnh khác:</strong> {p.secondExampleEn} ({p.secondExampleVi})
                </div>
                <div className="text-[var(--semantic-warn)]">
                  <strong>Tránh nhầm:</strong> {p.commonMistakeVi}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFeedbackMap((m) => ({ ...m, [p.id]: "known" }))}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      status === "known"
                        ? "bg-[var(--semantic-ok)] text-white border-[var(--semantic-ok)]"
                        : "border-[var(--border-subtle)]"
                    }`}
                  >
                    Tôi đã biết cụm này
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedbackMap((m) => ({ ...m, [p.id]: "practice" }))}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      status === "practice"
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)]"
                    }`}
                  >
                    Cần luyện thêm
                  </button>
                </div>
                {p.playbookLink && (
                  <Link to="/playbook" className="text-[var(--accent-primary)] underline">
                    Dùng trong Playbook
                  </Link>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2 text-xs">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Trang trước
          </Button>
          <span>
            Trang {page} / {totalPages}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Trang tiếp
          </Button>
        </div>
      )}
    </div>
  );
}
