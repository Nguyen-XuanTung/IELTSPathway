import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
  Lock,
  Sparkles,
} from "lucide-react";
import { analyzeSentenceForBeginners } from "../../../shared/domain/beginnerSupport";
import type { ExaminerErrorItem } from "../../../shared/schemas/ai";
import type {
  BilingualMode,
  SentencePair,
  VocabAnnotation,
} from "../../../shared/schemas/bilingual";
import {
  lookupTermInGlossary,
  saveVocabCard,
  useGlossary,
  type TermLookupResult,
} from "../../lib/translations";

const MODE_OPTIONS: Array<{ value: BilingualMode; label: string; hint: string }> = [
  { value: "bilingual", label: "Song ngữ", hint: "Luôn hiện tiếng Anh kèm nghĩa tiếng Việt" },
  { value: "on_demand", label: "Khi cần", hint: "Mặc định ẩn, bấm Xem nghĩa khi gặp chỗ khó" },
  { value: "independent", label: "Tự học", hint: "Ẩn khi làm bài, tự mở nghĩa sau khi nộp" },
  { value: "exam", label: "Chế độ thi", hint: "Khóa dịch nghĩa đến khi hoàn thành bài" },
];

export function BilingualModeBar({
  mode,
  onModeChange,
  beginnerSupport,
  onBeginnerSupportChange,
  lockExamMode = false,
  className = "",
}: {
  mode: BilingualMode;
  onModeChange: (next: BilingualMode) => void;
  beginnerSupport: boolean;
  onBeginnerSupportChange: (enabled: boolean) => void;
  lockExamMode?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 ${className}`}
      aria-label="Tùy chỉnh hỗ trợ song ngữ"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] mr-1">
          {lockExamMode ? (
            <Lock className="w-3.5 h-3.5" />
          ) : (
            <BookOpen className="w-3.5 h-3.5" />
          )}
          Hiển thị:
        </span>
        {lockExamMode ? (
          <span className="text-xs font-medium text-[var(--semantic-warn)]">
            Đang khóa chế độ thi: ẩn dịch nghĩa cho tới khi nộp bài
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Chế độ song ngữ">
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.hint}
                  aria-pressed={active}
                  onClick={() => onModeChange(opt.value)}
                  className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--accent-primary)] text-white"
                      : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--border-subtle)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!lockExamMode && (
        <button
          type="button"
          aria-pressed={beginnerSupport}
          onClick={() => onBeginnerSupportChange(!beginnerSupport)}
          className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
            beginnerSupport
              ? "bg-[var(--semantic-info-bg)] text-[var(--semantic-info)] border border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--border-subtle)] hover:text-[var(--ink-primary)]"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Hỗ trợ nền tảng
        </button>
      )}
    </div>
  );
}

interface Segment {
  text: string;
  highlighted: boolean;
}

function splitTextByHighlights(text: string, highlights: string[]): Segment[] {
  const valid = highlights.map((h) => h.trim()).filter((h) => h.length > 0);
  if (valid.length === 0) return [{ text, highlighted: false }];

  const escaped = valid
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .sort((a, b) => b.length - a.length);
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");

  const out: Segment[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(regex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      out.push({ text: text.slice(lastIndex, idx), highlighted: false });
    }
    out.push({ text: match[0], highlighted: true });
    lastIndex = idx + match[0].length;
  }
  if (lastIndex < text.length) {
    out.push({ text: text.slice(lastIndex), highlighted: false });
  }
  return out.length > 0 ? out : [{ text, highlighted: false }];
}

export function InteractiveEnglishText({
  text,
  annotations,
  highlights = [],
  contextLabel = "Bài học IELTS",
  disabled = false,
  className = "",
}: {
  text: string;
  annotations?: VocabAnnotation[];
  highlights?: string[];
  contextLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  const glossary = useGlossary();
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [lookup, setLookup] = useState<TermLookupResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedWord, setSavedWord] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const segments = useMemo(() => splitTextByHighlights(text, highlights), [text, highlights]);

  const handleWordClick = (word: string) => {
    if (disabled) return;
    const clean = word.trim();
    if (!clean) return;
    if (selectedWord === clean) {
      setSelectedWord(null);
      setLookup(null);
      return;
    }
    const found = lookupTermInGlossary(clean, glossary, annotations);
    setSelectedWord(clean);
    setLookup(found);
    setSaveError(null);
    setSavedWord(null);
  };

  const handleSave = async () => {
    if (!selectedWord) return;
    setSaving(true);
    setSaveError(null);
    try {
      await saveVocabCard({
        vocabId: lookup?.vocabId,
        term: lookup?.lemma ?? selectedWord,
        viMeaning: lookup?.viMeaning,
        explanationVi: lookup?.explanationVi,
        context: contextLabel,
      });
      setSavedWord(selectedWord);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Không thể lưu từ lúc này.");
    } finally {
      setSaving(false);
    }
  };

  if (disabled) {
    return (
      <span className={className}>
        {segments.map((seg, i) =>
          seg.highlighted ? (
            <mark key={i} className="bg-amber-200/80 dark:bg-amber-700/60 px-0.5 rounded">
              {seg.text}
            </mark>
          ) : (
            <React.Fragment key={i}>{seg.text}</React.Fragment>
          ),
        )}
      </span>
    );
  }

  return (
    <div className="space-y-2">
      <div className={className}>
        {segments.map((seg, sIdx) => {
          const tokens = seg.text.split(/([A-Za-z][A-Za-z'-]*)/);
          const content = tokens.map((tok, tIdx) => {
            if (/^[A-Za-z][A-Za-z'-]*$/.test(tok) && tok.length >= 2) {
              const isSelected = selectedWord === tok;
              return (
                <button
                  key={`${sIdx}-${tIdx}`}
                  type="button"
                  onClick={() => handleWordClick(tok)}
                  className={`inline p-0 m-0 bg-transparent border-0 font-inherit text-inherit cursor-pointer rounded-sm transition-colors hover:bg-[var(--semantic-info-bg)] hover:underline decoration-dotted underline-offset-2 ${
                    isSelected ? "bg-[var(--semantic-info-bg)] font-semibold" : ""
                  }`}
                >
                  {tok}
                </button>
              );
            }
            return <React.Fragment key={`${sIdx}-${tIdx}`}>{tok}</React.Fragment>;
          });

          return seg.highlighted ? (
            <mark key={sIdx} className="bg-amber-200/80 dark:bg-amber-700/60 px-0.5 rounded">
              {content}
            </mark>
          ) : (
            <React.Fragment key={sIdx}>{content}</React.Fragment>
          );
        })}
      </div>

      {selectedWord && (
        <div
          className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm shadow-sm space-y-2"
          role="region"
          aria-label={`Tra nghĩa từ ${selectedWord}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--ink-primary)]">
                {lookup?.lemma ?? selectedWord}
              </span>
              {lookup?.pos && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                  {lookup.pos}
                </span>
              )}
              {lookup?.ipa && (
                <span className="font-mono text-xs text-[var(--ink-muted)]">{lookup.ipa}</span>
              )}
              {lookup?.source === "context" && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--semantic-info-bg)] text-[var(--semantic-info)]">
                  Nghĩa theo bài
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedWord(null)}
              className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Đóng
            </button>
          </div>

          {lookup ? (
            <div className="space-y-1">
              <p className="font-medium text-[var(--ink-primary)]">{lookup.viMeaning}</p>
              {lookup.grammarRoleVi && (
                <p className="text-xs text-[var(--ink-secondary)]">
                  Vai trò ngữ pháp: {lookup.grammarRoleVi}
                </p>
              )}
              {lookup.explanationVi && (
                <p className="text-xs text-[var(--ink-secondary)]">{lookup.explanationVi}</p>
              )}
              {lookup.exampleEn && (
                <p className="text-xs text-[var(--ink-secondary)] italic pt-1 border-t border-[var(--border-subtle)]">
                  Ví dụ: {lookup.exampleEn}
                  {lookup.exampleVi ? ` -> ${lookup.exampleVi}` : ""}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-secondary)]">
              Từ này chưa có mục từ điển riêng. Hãy mở Xem nghĩa của cả câu để nắm nghĩa theo ngữ cảnh, hoặc lưu từ vào danh sách ôn tập.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={saving || savedWord === selectedWord}
              onClick={() => void handleSave()}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
            >
              {savedWord === selectedWord ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" /> Đã lưu vào ôn tập
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-3.5 h-3.5" /> {saving ? "Đang lưu..." : "Lưu vào ôn tập (FSRS)"}
                </>
              )}
            </button>
            {saveError && <span className="text-xs text-[var(--semantic-error)]">{saveError}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export function BilingualTextBlock({
  en,
  vi,
  sentences,
  mode,
  beginnerSupport = false,
  isSubmitted = false,
  lockExamMode = false,
  annotations,
  highlights = [],
  contextLabel = "Bài học IELTS",
  defaultRevealLabel = "Xem nghĩa",
  enableSentenceToggle = false,
  enClassName = "text-sm sm:text-base leading-relaxed text-[var(--ink-primary)]",
}: {
  en: string;
  vi?: string | null;
  sentences?: SentencePair[];
  mode: BilingualMode;
  beginnerSupport?: boolean;
  isSubmitted?: boolean;
  lockExamMode?: boolean;
  annotations?: VocabAnnotation[];
  highlights?: string[];
  contextLabel?: string;
  defaultRevealLabel?: string;
  enableSentenceToggle?: boolean;
  enClassName?: string;
}) {
  const [manualOpen, setManualOpen] = useState(false);
  const [showSentences, setShowSentences] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const isExamLocked = (lockExamMode || mode === "exam") && !isSubmitted;
  const isIndependentLocked = mode === "independent" && !isSubmitted;
  const autoVisible = mode === "bilingual" || isSubmitted;
  const translationVisible = !isExamLocked && !isIndependentLocked && (autoVisible || manualOpen);

  const breakdown = useMemo(() => {
    if (!showBreakdown) return null;
    const sampleSent = sentences?.[0]?.en ?? en.split(/(?<=[.!?])\s+/)[0] ?? en;
    return analyzeSentenceForBeginners(sampleSent);
  }, [showBreakdown, sentences, en]);

  return (
    <div className="space-y-2">
      <InteractiveEnglishText
        text={en}
        annotations={annotations}
        highlights={highlights}
        contextLabel={contextLabel}
        disabled={isExamLocked}
        className={enClassName}
      />

      {isExamLocked && (
        <p className="text-xs text-[var(--ink-muted)] inline-flex items-center gap-1">
          <Lock className="w-3 h-3" /> Đang ở chế độ thi: dịch nghĩa sẽ mở sau khi bạn nộp bài.
        </p>
      )}

      {isIndependentLocked && !isExamLocked && (
        <p className="text-xs text-[var(--ink-muted)]">
          Chế độ tự học: đọc hiểu độc lập trước, nghĩa tiếng Việt sẽ hiện sau khi nộp bài.
        </p>
      )}

      {!isExamLocked && !isIndependentLocked && (vi || (sentences && sentences.length > 0)) && (
        <div className="flex flex-wrap items-center gap-2">
          {!autoVisible && (
            <button
              type="button"
              aria-expanded={manualOpen}
              onClick={() => setManualOpen((v) => !v)}
              className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              {manualOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {manualOpen ? "Ẩn nghĩa" : defaultRevealLabel}
            </button>
          )}

          {translationVisible && enableSentenceToggle && sentences && sentences.length > 1 && (
            <button
              type="button"
              aria-expanded={showSentences}
              onClick={() => setShowSentences((v) => !v)}
              className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              {showSentences ? "Thu gọn từng câu" : "Tách từng câu"}
            </button>
          )}

          {translationVisible && beginnerSupport && (
            <button
              type="button"
              aria-expanded={showBreakdown}
              onClick={() => setShowBreakdown((v) => !v)}
              className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--semantic-info)] cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              {showBreakdown ? "Ẩn cấu trúc câu" : "Phân tích cấu trúc"}
            </button>
          )}
        </div>
      )}

      {translationVisible && vi && !showSentences && (
        <div className="rounded-md border-l-4 border-[var(--accent-primary)] bg-[var(--bg-subtle)] px-3 py-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
          {vi}
        </div>
      )}

      {translationVisible && showSentences && sentences && sentences.length > 0 && (
        <div className="space-y-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
          {sentences.map((pair, idx) => (
            <div key={idx} className="space-y-1 pb-2 last:pb-0 border-b last:border-b-0 border-[var(--border-subtle)]">
              <p className="text-xs sm:text-sm font-medium text-[var(--ink-primary)]">
                {idx + 1}. {pair.en}
              </p>
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)] pl-3 border-l-2 border-[var(--accent-primary)]">
                {pair.vi}
              </p>
            </div>
          ))}
        </div>
      )}

      {translationVisible && breakdown && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--semantic-info-bg)] p-3 space-y-2 text-xs">
          <p className="font-semibold text-[var(--ink-primary)]">{breakdown.tenseSummaryVi}</p>
          <p className="text-[var(--ink-secondary)]">{breakdown.structureNoteVi}</p>
          <div className="space-y-1.5">
            {breakdown.chunks.map((chunk, idx) => (
              <div key={idx} className="rounded bg-[var(--bg-surface)] px-2.5 py-1.5 border border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--accent-primary)]">{chunk.labelVi}</span>
                  {chunk.grammarTopicId && (
                    <Link to="/grammar" className="underline text-[var(--semantic-info)]">
                      Ôn bài ngữ pháp liên quan
                    </Link>
                  )}
                </div>
                <p className="font-medium text-[var(--ink-primary)] mt-0.5">{chunk.text}</p>
                <p className="text-[var(--ink-secondary)]">{chunk.grammarHintVi}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function StructuredErrorCard({
  error,
  index,
}: {
  error: ExaminerErrorItem;
  index: number;
}) {
  const sevClass =
    error.severity === "high"
      ? "border-[var(--semantic-error)]"
      : error.severity === "medium"
        ? "border-[var(--semantic-warn)]"
        : "border-[var(--border-strong)]";

  return (
    <article className={`rounded-md border-l-4 ${sevClass} border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2 text-sm`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
          Lỗi ưu tiên #{index + 1} · {error.kind === "actual_error" ? "Lỗi cần sửa" : "Gợi ý nâng điểm"}
        </span>
        <span className="text-xs px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
          {error.category}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2">
        <div>
          <span className="text-xs font-semibold text-[var(--ink-muted)]">Câu bạn viết: </span>
          <span className="text-[var(--semantic-error)] font-medium">
            {error.sentenceOriginal ?? error.original}
          </span>
        </div>
        {error.intendedMeaningVi && (
          <div>
            <span className="text-xs font-semibold text-[var(--ink-muted)]">Ý định của bạn: </span>
            <span className="text-[var(--ink-secondary)]">{error.intendedMeaningVi}</span>
          </div>
        )}
        <div>
          <span className="text-xs font-semibold text-[var(--ink-muted)]">Vấn đề: </span>
          <span className="text-[var(--ink-primary)]">
            {error.problemLabelVi ?? error.explanationVi}
          </span>
        </div>
        <div>
          <span className="text-xs font-semibold text-[var(--ink-muted)]">Câu đã sửa: </span>
          <span className="text-[var(--semantic-ok)] font-medium">
            {error.sentenceCorrected ?? error.correction}
          </span>
        </div>
        {error.correctedVi && (
          <div>
            <span className="text-xs font-semibold text-[var(--ink-muted)]">Nghĩa câu đã sửa: </span>
            <span className="text-[var(--ink-secondary)]">{error.correctedVi}</span>
          </div>
        )}
        <div>
          <span className="text-xs font-semibold text-[var(--ink-muted)]">Tại sao sửa như vậy: </span>
          <span className="text-[var(--ink-secondary)]">{error.whyVi ?? error.explanationVi}</span>
        </div>
        {(error.transferRuleVi || error.examplePatternEn) && (
          <div className="rounded bg-[var(--bg-subtle)] p-2.5 text-xs space-y-1">
            {error.transferRuleVi && (
              <p className="text-[var(--ink-primary)]">
                <strong>Cách áp dụng sang câu khác:</strong> {error.transferRuleVi}
              </p>
            )}
            {error.examplePatternEn && (
              <p className="text-[var(--ink-secondary)]">
                Ví dụ chuẩn: <span className="font-medium text-[var(--ink-primary)]">{error.examplePatternEn}</span>
                {error.examplePatternVi ? ` -> ${error.examplePatternVi}` : ""}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

const SEVERITY_RANK: Record<ExaminerErrorItem["severity"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function TopErrorList({
  errors,
  emptyMessage = "Chưa phát hiện lỗi mẫu phổ biến trong đoạn văn bản này.",
}: {
  errors: ExaminerErrorItem[];
  emptyMessage?: string;
}) {
  const [expanded, setExpanded] = useState(false);

  const sorted = useMemo(() => {
    return [...errors].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "actual_error" ? -1 : 1;
      return SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    });
  }, [errors]);

  if (sorted.length === 0) {
    return <p className="text-sm text-[var(--ink-secondary)]">{emptyMessage}</p>;
  }

  const visible = expanded ? sorted : sorted.slice(0, 3);
  const hiddenCount = Math.max(0, sorted.length - 3);

  return (
    <div className="space-y-3">
      {visible.map((err, idx) => (
        <StructuredErrorCard key={`${err.original}-${idx}`} error={err} index={idx} />
      ))}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
        >
          {expanded ? (
            <>
              <ChevronUp className="w-4 h-4" /> Thu gọn danh sách lỗi
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4" /> Xem thêm {hiddenCount} lỗi / gợi ý khác
            </>
          )}
        </button>
      )}
    </div>
  );
}
