import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { apiGet, apiPost } from "../lib/api";
import type { VocabEntry } from "@shared/schemas/content";
import type { VocabVisualSpec } from "@shared/schemas/visuals";
import { Button, Card, DifficultyTag, Tabs } from "../components/ui/Primitives";
import { LazyVisualImage } from "../components/visuals/LazyVisualImage";
import { speakEnglishText } from "../lib/speech";
import { normalizeAnswer } from "@shared/utils/text";

const VOCAB_6_STAGES = [
  "1. Nhận mặt & IPA",
  "2. Hiểu nghĩa gốc",
  "3. Collocation tự nhiên",
  "4. Điền ngữ cảnh",
  "5. Đặt câu vận dụng",
  "6. Ôn ngắt quãng >= 3 lần",
];

export function VocabularyAcademyPage() {
  const [items, setItems] = useState<VocabEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [register, setRegister] = useState("all");
  const [selected, setSelected] = useState<VocabEntry | null>(null);
  const [labMode, setLabMode] = useState<"browse" | "lab">("browse");
  const [gapInput, setGapInput] = useState("");
  const [transInput, setTransInput] = useState("");
  const [sentenceInput, setSentenceInput] = useState("");
  const [labFeedback, setLabFeedback] = useState("");
  const [vocabVisual, setVocabVisual] = useState<VocabVisualSpec | null>(null);
  const [stageReached, setStageReached] = useState(3);

  useEffect(() => {
    if (!selected) {
      setVocabVisual(null);
      return;
    }
    apiGet<{ item: VocabVisualSpec | null }>(`/api/content/visuals/vocab?vocabId=${encodeURIComponent(selected.id)}`)
      .then((res) => setVocabVisual(res.item ?? null))
      .catch(() => setVocabVisual(null));
  }, [selected]);

  useEffect(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "24",
      register,
      q: query,
    });
    apiGet<{ total: number; items: VocabEntry[] }>(`/api/content/vocabulary?${params.toString()}`).then(
      (res) => {
        setItems(res.items);
        setTotal(res.total);
        setSelected((prev) => prev ?? res.items[0] ?? null);
      },
    );
  }, [page, register, query]);

  async function submitLabPractice(v: VocabEntry) {
    const gapOk = normalizeAnswer(gapInput) === normalizeAnswer(v.exercise.answer);
    const transOk =
      normalizeAnswer(transInput) === normalizeAnswer(v.exercise.expectedEnglish) ||
      transInput.toLowerCase().includes(v.word.toLowerCase());

    const rating = gapOk && transOk && sentenceInput.trim().length > 15 ? 3 : 1;
    setStageReached(rating === 3 ? 6 : 4);
    await apiPost("/api/vocabulary/review", {
      vocabId: v.id,
      mode: "active",
      rating,
    });

    setLabFeedback(
      gapOk
        ? `Điền từ chính xác. Bản dịch tham khảo: "${v.exercise.expectedEnglish}". Đã cập nhật thẻ vận dụng chủ động (FSRS).`
        : `Đáp án điền từ đúng là "${v.exercise.answer}". Bản dịch tham khảo: "${v.exercise.expectedEnglish}". Đã xếp lịch ôn lại sớm.`,
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Vocabulary Academy & Lab</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {total} mục từ và collocation trọng tâm (IPA, ngữ cảnh, từ cùng họ, lỗi thường gặp và luyện dùng chủ động).
          </p>
        </div>

        <Tabs
          tabs={[
            { id: "browse", label: "Tra cứu & học từ" },
            { id: "lab", label: "Vocabulary Lab" },
          ]}
          active={labMode}
          onChange={(m) => setLabMode(m as "browse" | "lab")}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setPage(1);
            setQuery(e.target.value);
          }}
          placeholder="Tìm từ tiếng Anh, nghĩa tiếng Việt hoặc collocation..."
          className="px-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] w-72"
        />
        <select
          aria-label="Lọc theo văn phong"
          value={register}
          onChange={(e) => {
            setPage(1);
            setRegister(e.target.value);
          }}
          className="px-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        >
          <option value="all">Mọi ngữ cảnh</option>
          <option value="academic_writing">Academic Writing</option>
          <option value="speaking_natural">Speaking tự nhiên</option>
          <option value="both">Cả Writing & Speaking</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-2">
          {items.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setSelected(v);
                setGapInput("");
                setTransInput("");
                setSentenceInput("");
                setLabFeedback("");
              }}
              className={`w-full text-left p-3 rounded border cursor-pointer transition-colors ${
                selected?.id === v.id
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-base">{v.word}</span>
                <span className="font-mono-num text-xs text-[var(--ink-muted)]">{v.ipa}</span>
              </div>
              <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                ({v.partOfSpeech}) {v.viMeaning}
              </div>
            </button>
          ))}

          <div className="flex items-center justify-between pt-2 text-xs">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Trang trước
            </Button>
            <span className="font-mono-num">
              Trang {page} / {Math.max(1, Math.ceil(total / 24))}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page * 24 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Trang sau
            </Button>
          </div>
        </div>

        <div className="lg:col-span-7">
          {selected && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold">{selected.word}</h2>
                    <span className="font-mono-num text-sm text-[var(--ink-muted)]">{selected.ipa}</span>
                    <button
                      type="button"
                      onClick={() => speakEnglishText(selected.word)}
                      aria-label={`Nghe phát âm ${selected.word}`}
                      className="p-1.5 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm text-[var(--ink-secondary)]">
                    {selected.partOfSpeech} | {selected.viMeaning} | Ngữ cảnh:{" "}
                    <strong>
                      {selected.register === "academic_writing"
                        ? "Writing học thuật"
                        : selected.register === "speaking_natural"
                          ? "Speaking tự nhiên"
                          : "Dùng linh hoạt cả Writing & Speaking"}
                    </strong>
                  </div>
                </div>
                <DifficultyTag band={selected.difficulty} />
              </div>

              <div className="space-y-2 text-sm">
                <div>
                  <strong>Ví dụ tự nhiên:</strong>{" "}
                  <span className="font-editorial">{selected.exampleEn}</span>
                </div>
                <div className="text-[var(--ink-secondary)]">{selected.exampleVi}</div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
                  <div className="font-semibold">Collocations thường dùng:</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-xs">
                    {selected.collocations.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
                  <div className="font-semibold">Từ cùng họ & Paraphrase:</div>
                  <div className="text-xs">Word family: {selected.wordFamily.join(", ") || "Không có"}</div>
                  <div className="text-xs">Paraphrase: {selected.paraphraseOptions.join(", ")}</div>
                </div>
              </div>

              {selected.nearSynonyms.length > 0 && (
                <div className="space-y-1 text-sm">
                  <div className="font-semibold">Phân biệt từ gần nghĩa:</div>
                  {selected.nearSynonyms.map((ns) => (
                    <div key={ns.word} className="text-xs text-[var(--ink-secondary)]">
                      <strong>{ns.word}:</strong> {ns.nuanceVi}
                    </div>
                  ))}
                </div>
              )}

              <div className="p-2.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-1.5">
                <div className="text-xs font-semibold text-[var(--accent-primary)]">
                  Lộ trình 6 chặng ghi nhớ từ vựng (chỉ tính Thành thạo sau khi ôn FSRS tối thiểu 3 lượt đúng):
                </div>
                <div className="flex flex-wrap gap-1">
                  {VOCAB_6_STAGES.map((label, sIdx) => (
                    <span
                      key={label}
                      className={`text-[11px] px-2 py-0.5 rounded border ${
                        sIdx + 1 <= stageReached
                          ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                          : "bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--border-subtle)]"
                      }`}
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </div>

              {vocabVisual && (
                <div className="space-y-1.5">
                  <LazyVisualImage src={vocabVisual.svgAssetPath} alt={vocabVisual.altText} />
                  <div className="text-xs text-[var(--ink-secondary)]">
                    <strong>Mẹo nhớ bằng hình ảnh:</strong> {vocabVisual.memoryHookVi}
                  </div>
                </div>
              )}

              <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs">
                <strong>Lỗi hay gặp:</strong> {selected.commonErrorVi}
              </div>

              {labMode === "lab" && (
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3 text-sm">
                  <div className="font-semibold">Thực hành vận dụng chủ động</div>
                  <div>
                    <div className="text-xs mb-1">1. Điền từ vào chỗ trống: {selected.exercise.gapSentence}</div>
                    <input
                      type="text"
                      value={gapInput}
                      onChange={(e) => setGapInput(e.target.value)}
                      placeholder="Nhập từ đúng..."
                      className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                    />
                  </div>
                  <div>
                    <div className="text-xs mb-1">2. Dịch Việt sang Anh: {selected.exercise.translationPromptVi}</div>
                    <input
                      type="text"
                      value={transInput}
                      onChange={(e) => setTransInput(e.target.value)}
                      placeholder="Viết câu tiếng Anh..."
                      className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                    />
                  </div>
                  <div>
                    <div className="text-xs mb-1">
                      3. Tự đặt một câu cho Speaking hoặc Writing dùng "{selected.collocations[0] ?? selected.word}":
                    </div>
                    <input
                      type="text"
                      value={sentenceInput}
                      onChange={(e) => setSentenceInput(e.target.value)}
                      placeholder="Câu tự đặt của bạn..."
                      className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                    />
                  </div>
                  <Button size="sm" onClick={() => submitLabPractice(selected)}>
                    Kiểm tra và lưu lịch ôn FSRS
                  </Button>
                  {labFeedback && <div className="text-xs text-[var(--accent-primary)]">{labFeedback}</div>}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
