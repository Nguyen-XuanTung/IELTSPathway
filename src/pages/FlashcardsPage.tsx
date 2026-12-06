import { useCallback, useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { apiGet, apiPost } from "../lib/api";
import type { VocabEntry } from "@shared/schemas/content";
import type { FsrsCardState } from "@shared/schemas/user";
import type { VocabVisualSpec } from "@shared/schemas/visuals";
import {
  countCoveredDimensions,
  isWordTrulyMastered,
  type BacklogThrottleResult,
  type VocabDimensionProgress,
  type VocabMemoryDimension,
} from "@shared/domain/fsrs";
import { AlertBanner, Button, Card, EmptyState, Tabs } from "../components/ui/Primitives";
import { LazyVisualImage } from "../components/visuals/LazyVisualImage";
import { speakEnglishText } from "../lib/speech";

interface DueItem {
  card: FsrsCardState;
  vocab: VocabEntry;
  dimensions?: VocabDimensionProgress;
}

const ACTIVE_DIMENSION_OPTIONS: { id: VocabMemoryDimension; label: string; hintVi: string }[] = [
  { id: "active_recall", label: "Nhớ chủ động (Nghĩa -> Từ)", hintVi: "Nhìn nghĩa tiếng Việt và tự gõ lại đúng từ tiếng Anh." },
  { id: "spelling", label: "Chính tả chính xác", hintVi: "Tự viết đúng từng ký tự từ vựng (không nhìn gợi ý)." },
  { id: "collocation", label: "Cụm collocation tự nhiên", hintVi: "Gõ lại hoặc nhớ đúng cụm đi kèm chuẩn bản ngữ." },
  { id: "context", label: "Điền vào ngữ cảnh", hintVi: "Điền từ vào chỗ trống của câu học thuật." },
  { id: "sentence_production", label: "Đặt câu tự viết", hintVi: "Viết một câu hoàn chỉnh >= 5 từ sử dụng từ vựng này." },
];

export function FlashcardsPage() {
  const [mode, setMode] = useState<"passive" | "active">("passive");
  const [activeDim, setActiveDim] = useState<VocabMemoryDimension>("active_recall");
  const [queue, setQueue] = useState<DueItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [recallInput, setRecallInput] = useState("");
  const [stats, setStats] = useState({
    total: 0,
    due: 0,
    masteredPassive: 0,
    masteredActive: 0,
    trulyMastered: 0,
  });
  const [throttle, setThrottle] = useState<BacklogThrottleResult | null>(null);
  const [cardVisual, setCardVisual] = useState<VocabVisualSpec | null>(null);

  const loadQueue = useCallback(async (selectedMode: "passive" | "active") => {
    const res = await apiGet<{
      items: DueItem[];
      stats: { total: number; due: number; masteredPassive: number; masteredActive: number; trulyMastered: number };
      throttle?: BacklogThrottleResult;
    }>(`/api/vocabulary/due?mode=${selectedMode}`);
    setQueue(res.items);
    setStats(res.stats);
    setThrottle(res.throttle ?? null);
    setIdx(0);
    setRevealed(false);
    setRecallInput("");
  }, []);

  useEffect(() => {
    loadQueue(mode);
  }, [loadQueue, mode]);

  const current = queue[idx];

  useEffect(() => {
    if (!current) {
      setCardVisual(null);
      return;
    }
    apiGet<{ item: VocabVisualSpec | null }>(
      `/api/content/visuals/vocab?vocabId=${encodeURIComponent(current.vocab.id)}`,
    )
      .then((res) => setCardVisual(res.item ?? null))
      .catch(() => setCardVisual(null));
  }, [current]);

  async function rateCard(rating: 1 | 2 | 3 | 4) {
    if (!current) return;
    const chosenDim: VocabMemoryDimension = mode === "passive" ? "recognition" : activeDim;
    const res = await apiPost<{ stats: typeof stats }>("/api/vocabulary/review", {
      vocabId: current.vocab.id,
      mode,
      rating,
      dimension: chosenDim,
      productionText: activeDim === "sentence_production" ? recallInput : undefined,
    });
    setStats(res.stats);
    setRevealed(false);
    setRecallInput("");
    setIdx((prev) => prev + 1);
  }

  const coveredDims = current?.dimensions ? countCoveredDimensions(current.dimensions) : 0;
  const currentTrulyMastered =
    current && current.dimensions ? isWordTrulyMastered(current.card, current.dimensions) : false;

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Flashcards ôn tập FSRS 7 chiều</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Thụ động: {stats.masteredPassive} | Chủ động: {stats.masteredActive} | Thành thạo bền vững đa ngày: {stats.trulyMastered ?? 0}.
          </p>
        </div>

        <Tabs
          tabs={[
            { id: "passive", label: "Nhận biết thụ động" },
            { id: "active", label: "Active Recall (đa chiều)" },
          ]}
          active={mode}
          onChange={(m) => setMode(m as "passive" | "active")}
        />
      </div>

      {throttle?.throttled && (
        <AlertBanner tone="warn" title="Tự động giảm nạp từ mới để chống quá tải">
          {throttle.messageVi}
        </AlertBanner>
      )}

      {!current ? (
        <EmptyState
          title="Đã ôn xong lượt thẻ hiện tại"
          description="Hệ thống FSRS đã cập nhật lịch ôn tập tiếp theo dựa trên trí nhớ đa ngày và vận dụng thực tế."
          action={<Button onClick={() => loadQueue(mode)}>Tải lượt thẻ tiếp theo</Button>}
        />
      ) : (
        <Card className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] font-mono-num">
            <span>
              Thẻ {idx + 1} / {queue.length} | State: {current.card.state} | Chiều đã đạt: {coveredDims}/7
            </span>
            <span>
              Reps: {current.card.reps}{" "}
              {currentTrulyMastered
                ? "(Đã thành thạo đa chiều)"
                : "(Cần >= 3 lượt cách ngày + đặt câu tự viết để thành thạo)"}
            </span>
          </div>

          {mode === "passive" ? (
            <div className="space-y-3 text-center py-4">
              {current.vocab.id.startsWith("ctx-") && (
                <div className="text-xs font-medium text-[var(--accent-primary)]">
                  Cụm từ theo ngữ cảnh gốc (English Discovery)
                </div>
              )}
              <div className="text-sm font-editorial text-[var(--ink-secondary)]">
                Ngữ cảnh gốc: {current.vocab.exampleEn}
              </div>
              <div className="flex items-center justify-center gap-2">
                <h2 className="text-3xl font-bold">{current.vocab.word}</h2>
                <button
                  type="button"
                  onClick={() => speakEnglishText(current.vocab.exampleEn || current.vocab.word)}
                  aria-label="Nghe phát âm"
                  className="p-1.5 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
              <div className="font-mono-num text-sm text-[var(--ink-muted)]">
                {current.vocab.ipa} ({current.vocab.partOfSpeech})
              </div>
            </div>
          ) : (
            <div className="space-y-3 py-2">
              <div className="flex flex-wrap gap-1.5">
                {ACTIVE_DIMENSION_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActiveDim(opt.id)}
                    className={`px-2 py-1 text-xs rounded border cursor-pointer ${
                      activeDim === opt.id
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="text-xs text-[var(--ink-muted)]">
                {ACTIVE_DIMENSION_OPTIONS.find((x) => x.id === activeDim)?.hintVi}
              </div>
              <div className="text-sm text-[var(--ink-muted)]">Nghĩa tiếng Việt cần diễn đạt:</div>
              <h2 className="text-xl font-bold">{current.vocab.viMeaning}</h2>
              <div className="text-xs text-[var(--ink-secondary)]">
                Ngữ cảnh: {current.vocab.exercise.gapSentence}
              </div>
              <input
                type="text"
                value={recallInput}
                onChange={(e) => setRecallInput(e.target.value)}
                placeholder={
                  activeDim === "sentence_production"
                    ? "Tự viết 1 câu tiếng Anh >= 5 từ dùng từ hoặc collocation này..."
                    : "Tự gõ lại từ, chính tả hoặc cụm từ tiếng Anh..."
                }
                className="w-full px-3 py-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              />
            </div>
          )}

          {!revealed ? (
            <div className="flex justify-center">
              <Button onClick={() => setRevealed(true)}>Lật đáp án và giải thích</Button>
            </div>
          ) : (
            <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
              <div className="space-y-1.5 text-sm">
                <div>
                  <strong>Từ khóa:</strong> {current.vocab.word} {current.vocab.ipa}
                </div>
                <div>
                  <strong>Nghĩa:</strong> {current.vocab.viMeaning}
                </div>
                <div>
                  <strong>Collocations:</strong> {current.vocab.collocations.join(" | ")}
                </div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  <strong>Lỗi thường gặp:</strong> {current.vocab.commonErrorVi}
                </div>
                {cardVisual && (
                  <div className="pt-2 space-y-1">
                    <LazyVisualImage src={cardVisual.svgAssetPath} alt={cardVisual.altText} />
                    <div className="text-xs text-[var(--ink-secondary)]">
                      <strong>Mẹo ghi nhớ:</strong> {cardVisual.memoryHookVi}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2 pt-2">
                <Button variant="danger" size="sm" onClick={() => rateCard(1)}>
                  Quên (1)
                </Button>
                <Button variant="secondary" size="sm" onClick={() => rateCard(2)}>
                  Khó (2)
                </Button>
                <Button size="sm" onClick={() => rateCard(3)}>
                  Nhớ tốt (3)
                </Button>
                <Button variant="secondary" size="sm" onClick={() => rateCard(4)}>
                  Rất dễ (4)
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
