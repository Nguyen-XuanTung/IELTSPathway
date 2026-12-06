import { useState } from "react";
import { BookmarkCheck, BookmarkPlus, CheckCircle2, Eye, EyeOff, Volume2 } from "lucide-react";
import type {
  DiscoveryVisualAsset,
  SupportLevel,
  ThinkInEnglishSegment,
} from "@shared/schemas/discovery";
import { resolveThinkLayerVisibility } from "@shared/domain/thinkInEnglish";
import { saveContextPhraseToFsrs } from "../../lib/discovery";
import { speakEnglishText } from "../../lib/speech";
import { Button } from "../ui/Primitives";
import { DiscoveryVisualSvg } from "./DiscoveryVisualSvg";

export function ThinkInEnglishBlock({
  segment,
  index,
  supportLevel,
  sourceItemKey,
  visualMap,
  justReadMode = false,
  isMockExam = false,
  isSubmitted = false,
  fontScale = 100,
  lineSpacing = 1.75,
  highlightedQuotes = [],
  onHighlightQuickNote,
}: {
  segment: ThinkInEnglishSegment;
  index: number;
  supportLevel: SupportLevel;
  sourceItemKey: string;
  visualMap?: Map<string, DiscoveryVisualAsset>;
  justReadMode?: boolean;
  isMockExam?: boolean;
  isSubmitted?: boolean;
  fontScale?: number;
  lineSpacing?: number;
  highlightedQuotes?: string[];
  onHighlightQuickNote?: (quoteText: string, paragraphIdx: number) => void;
}) {
  const vis = resolveThinkLayerVisibility({
    supportLevel,
    justReadMode,
    isMockExam,
    isSubmitted,
  });

  const [showSimple, setShowSimple] = useState(vis.showSimpleEnglishAuto);
  const [showChunks, setShowChunks] = useState(vis.showChunksAuto);
  const [showVi, setShowVi] = useState(vis.showVietnameseAuto);
  const [savedTerms, setSavedTerms] = useState<Set<string>>(() => new Set());
  const [selectedOpt, setSelectedOpt] = useState<string>("");
  const [checkedQuiz, setCheckedQuiz] = useState(false);

  const attachedVisual = segment.visualId ? visualMap?.get(segment.visualId) : undefined;
  const effectiveShowSimple = !vis.isMockExamLocked && (vis.showSimpleEnglishAuto || showSimple);
  const effectiveShowChunks = !vis.isMockExamLocked && (vis.showChunksAuto || showChunks);
  const effectiveShowVi = !vis.isMockExamLocked && (vis.showVietnameseAuto || showVi);

  const isHighlighted = highlightedQuotes.some(
    (q) => q.length >= 4 && segment.originalEn.toLowerCase().includes(q.toLowerCase()),
  );

  async function saveTermToFsrs(note: {
    termEn: string;
    meaningInContextVi: string;
    simpleEn: string;
    collocationEn?: string;
  }) {
    await saveContextPhraseToFsrs({
      phraseEn: note.termEn,
      originalSentenceEn: segment.originalEn,
      simpleEn: note.simpleEn,
      meaningVi: note.meaningInContextVi,
      collocations: note.collocationEn ? [note.collocationEn] : [note.termEn],
      sourceItemKey,
    });
    setSavedTerms((prev) => new Set([...prev, note.termEn]));
  }

  return (
    <article
      className={`rounded-md border p-4 space-y-3 transition-colors ${
        isHighlighted
          ? "border-[var(--accent-primary)] bg-[var(--highlight-bg)]/20"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      }`}
    >
      {/* Layer 1: Context + Visual */}
      {!justReadMode && segment.contextEn && (
        <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center justify-between gap-2">
          <span>
            Ngữ cảnh đoạn {index + 1}: {segment.contextVi || segment.contextEn}
          </span>
        </div>
      )}

      {attachedVisual && !justReadMode && <DiscoveryVisualSvg visual={attachedVisual} />}

      {/* Layer 2: Original English */}
      <div className="space-y-2">
        <p
          className="font-editorial text-[var(--ink-primary)] max-w-[68ch]"
          style={{
            fontSize: `${(1.0625 * fontScale) / 100}rem`,
            lineHeight: lineSpacing,
          }}
        >
          {segment.originalEn}
        </p>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => speakEnglishText(segment.originalEn, 0.94)}
            title="Giọng đọc tổng hợp (Web Speech TTS)"
            className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nghe câu (TTS)</span>
          </button>

          {!vis.isMockExamLocked && (
            <>
              <button
                type="button"
                onClick={() => setShowSimple((v) => !v)}
                aria-expanded={effectiveShowSimple}
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <span>{effectiveShowSimple ? "Ẩn tiếng Anh đơn giản" : "Tiếng Anh đơn giản"}</span>
              </button>

              {!justReadMode && (
                <button
                  type="button"
                  onClick={() => setShowChunks((v) => !v)}
                  aria-expanded={effectiveShowChunks}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <span>{effectiveShowChunks ? "Ẩn cụm ý" : "Chia cụm ý"}</span>
                </button>
              )}

              {vis.canRevealVietnameseDirectly && (
                <button
                  type="button"
                  onClick={() => setShowVi((v) => !v)}
                  aria-expanded={effectiveShowVi}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--accent-primary)] cursor-pointer"
                >
                  {effectiveShowVi ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{effectiveShowVi ? "Ẩn nghĩa Việt" : "Xem nghĩa Việt"}</span>
                </button>
              )}
            </>
          )}

          {onHighlightQuickNote && (
            <button
              type="button"
              onClick={() => onHighlightQuickNote(segment.originalEn.slice(0, 120), index)}
              className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-subtle)] text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Đánh dấu & ghi chú
            </button>
          )}
        </div>
      </div>

      {/* Layer 3: Simple English */}
      {effectiveShowSimple && (
        <div className="p-2.5 rounded bg-[var(--bg-subtle)] text-sm text-[var(--ink-primary)]">
          <span className="text-xs font-semibold text-[var(--accent-primary)] mr-1.5">
            Diễn giải dễ hơn:
          </span>
          {segment.simpleEn}
        </div>
      )}

      {/* Layer 4: Meaning Chunks */}
      {effectiveShowChunks && !justReadMode && segment.meaningChunks.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {segment.meaningChunks.map((ch, cIdx) => (
            <div
              key={cIdx}
              className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs space-y-0.5"
            >
              <div className="font-semibold text-[var(--ink-primary)]">{ch.chunkEn}</div>
              <div className="text-[var(--ink-secondary)]">{ch.roleOrMeaningVi}</div>
            </div>
          ))}
        </div>
      )}

      {/* Layer 5: Vietnamese Meaning + Vocab Notes */}
      {effectiveShowVi && (
        <div className="p-2.5 rounded border-l-2 border-[var(--accent-primary)] bg-[var(--bg-canvas)] text-sm space-y-2">
          <div className="text-[var(--ink-primary)]">{segment.viMeaning}</div>
          {segment.grammarNoteVi && (
            <div className="text-xs text-[var(--ink-secondary)]">
              Cấu trúc đáng chú ý: {segment.grammarNoteVi}
            </div>
          )}
          {segment.culturalNoteVi && (
            <div className="text-xs text-[var(--ink-secondary)]">
              Bối cảnh: {segment.culturalNoteVi}
            </div>
          )}
        </div>
      )}

      {/* Contextual Phrases in Segment -> Save directly to FSRS */}
      {!justReadMode && !vis.isMockExamLocked && segment.vocabNotes.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {segment.vocabNotes.map((vn) => {
            const isSaved = savedTerms.has(vn.termEn);
            return (
              <div
                key={vn.termEn}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs"
              >
                <div>
                  <strong className="text-[var(--ink-primary)]">{vn.termEn}</strong>
                  <span className="text-[var(--ink-muted)] ml-1.5">
                    {vn.meaningInContextVi}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => saveTermToFsrs(vn)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--bg-subtle)] text-[var(--accent-primary)] font-medium hover:bg-[var(--border-subtle)] cursor-pointer"
                >
                  {isSaved ? (
                    <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isSaved ? "Đã lưu FSRS" : "Lưu cụm FSRS"}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Layer 6: Optional Inline Meaning Check */}
      {vis.showQuizQuestions && segment.meaningCheck && (
        <div className="mt-2 p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] space-y-2 text-xs">
          <div className="font-semibold text-[var(--ink-primary)]">
            Kiểm tra hiểu ý: {segment.meaningCheck.promptEn}
          </div>
          {!vis.isMockExamLocked && (
            <div className="text-[var(--ink-secondary)]">{segment.meaningCheck.promptVi}</div>
          )}
          {segment.meaningCheck.options && (
            <div className="space-y-1.5">
              {segment.meaningCheck.options.map((opt) => (
                <label
                  key={opt.id}
                  className="flex items-center gap-2 min-h-[36px] px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] cursor-pointer"
                >
                  <input
                    type="radio"
                    name={`seg-q-${segment.id}`}
                    checked={selectedOpt === opt.id}
                    onChange={() => setSelectedOpt(opt.id)}
                  />
                  <span>{opt.textEn}</span>
                </label>
              ))}
              <div className="flex items-center gap-2 pt-1">
                <Button size="sm" onClick={() => setCheckedQuiz(true)} disabled={!selectedOpt}>
                  Kiểm tra
                </Button>
                {checkedQuiz && (
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {selectedOpt === segment.meaningCheck.correctOptionId
                      ? "Đúng rồi!"
                      : `Đáp án đúng: ${segment.meaningCheck.correctOptionId}`}
                  </span>
                )}
              </div>
              {checkedQuiz && !vis.isMockExamLocked && (
                <div className="p-2 rounded bg-[var(--bg-canvas)] text-[var(--ink-secondary)] space-y-1">
                  <div>{segment.meaningCheck.explanationSimpleEn}</div>
                  <div>{segment.meaningCheck.explanationVi}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
