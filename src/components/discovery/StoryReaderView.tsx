import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Minimize2,
  Trash2,
} from "lucide-react";
import type {
  CefrBandEstimate,
  DiscoveryStory,
  DiscoveryVisualAsset,
  SerialStory,
  SupportLevel,
} from "@shared/schemas/discovery";
import { estimateLexicalComfort } from "@shared/domain/thinkInEnglish";
import {
  createDiscoveryAnnotation,
  deleteDiscoveryAnnotation,
  fetchDiscoveryAnnotations,
  patchDiscoveryProfile,
  updateDiscoveryState,
  type DiscoveryFullState,
  type DiscoveryProfileClient,
} from "../../lib/discovery";
import {
  loadOfflineDiscoveryItem,
  removeOfflineDiscoveryItem,
  saveDiscoveryItemOffline,
} from "../../lib/offlineDiscovery";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import { DiscoveryVisualSvg } from "./DiscoveryVisualSvg";
import { ThinkInEnglishBlock } from "./ThinkInEnglishBlock";

export function StoryReaderView({
  mode,
  story,
  serial,
  initialChapterNumber = 1,
  profile,
  state,
  visualMap,
  onProfileUpdated,
  onStateUpdated,
}: {
  mode: "story" | "serial";
  story?: DiscoveryStory;
  serial?: SerialStory;
  initialChapterNumber?: number;
  profile: DiscoveryProfileClient;
  state?: DiscoveryFullState;
  visualMap: Map<string, DiscoveryVisualAsset>;
  onProfileUpdated: (p: DiscoveryProfileClient) => void;
  onStateUpdated: (s: DiscoveryFullState) => void;
}) {
  const itemKey = mode === "story" ? `story:${story?.id}` : `serial:${serial?.seriesId}`;
  const itemId = mode === "story" ? story?.id ?? "" : serial?.seriesId ?? "";
  const title = mode === "story" ? story?.title ?? "" : serial?.title ?? "";

  const [selectedLevel, setSelectedLevel] = useState<CefrBandEstimate>(
    state?.activeLevel ?? story?.primaryLevel ?? serial?.primaryLevel ?? "developing",
  );
  const [chapterNum, setChapterNum] = useState(initialChapterNumber);
  const [justRead, setJustRead] = useState(profile.justReadDefault);
  const [fullscreen, setFullscreen] = useState(false);
  const [localFontScale, setLocalFontScale] = useState(profile.readerFontScale);
  const [localSpacing, setLocalSpacing] = useState(profile.readerLineSpacing);
  const [readerTheme, setReaderTheme] = useState<"paper" | "sepia" | "dark">(profile.readerTheme);
  const [supportLevel, setSupportLevel] = useState<SupportLevel>(profile.readingSupportLevel);
  const [annotations, setAnnotations] = useState<
    Array<{
      id: string;
      quote_text: string;
      note_text: string;
      paragraph_idx: number;
    }>
  >([]);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizChecked, setQuizChecked] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mode === "serial" && state?.position && typeof state.position.chapterNumber === "number" && !initialChapterNumber) {
      setChapterNum(state.position.chapterNumber);
    }
  }, [mode, state?.position, initialChapterNumber]);

  useEffect(() => {
    fetchDiscoveryAnnotations(itemKey)
      .then((res) => setAnnotations(res.items))
      .catch(() => undefined);
    loadOfflineDiscoveryItem(itemKey)
      .then((rec) => setOfflineSaved(Boolean(rec)))
      .catch(() => undefined);
  }, [itemKey]);

  const currentEdition =
    story?.editions.find((e) => e.level === selectedLevel) ?? story?.editions[0];
  const currentChapter =
    serial?.chapters.find((c) => c.chapterNumber === chapterNum) ?? serial?.chapters[0];

  const paragraphs = mode === "story" ? currentEdition?.paragraphs ?? [] : currentChapter?.paragraphs ?? [];
  const questions =
    mode === "story"
      ? story?.comprehensionQuestions ?? []
      : currentChapter?.comprehensionQuestions ?? [];
  const ieltsBridge = story?.ieltsBridge;
  const coverVisualId = story?.coverVisualId ?? serial?.coverVisualId;
  const coverVisual = coverVisualId ? visualMap.get(coverVisualId) : undefined;

  const activeLevel: CefrBandEstimate =
    mode === "story" ? currentEdition?.level ?? "developing" : currentChapter?.level ?? "developing";
  const comfort = estimateLexicalComfort({
    itemLevel: activeLevel,
    userPreferredLevel: profile.preferredCefr,
    knownVocabCount: 60,
    targetChunksCount: story?.targetChunks.length ?? serial?.storyBible.targetVocabulary.length ?? 4,
  });

  async function saveState(opts: {
    consumeStatus?: "in_progress" | "completed";
    saved?: boolean;
    manualOverride?: boolean;
    chapter?: number;
  }) {
    const res = await updateDiscoveryState(itemKey, {
      itemType: mode,
      itemId,
      consumeStatus: opts.consumeStatus,
      saved: opts.saved,
      manualOverride: opts.manualOverride,
      activeLevel,
      position: {
        chapterNumber: opts.chapter ?? chapterNum,
        level: activeLevel,
      },
    });
    if (res.item) onStateUpdated(res.item);
  }

  async function handleQuickHighlight(quoteText: string, paragraphIdx: number) {
    const note = window.prompt("Ghi chú ngắn cho câu/đoạn này (có thể để trống):", "") ?? "";
    const res = await createDiscoveryAnnotation({
      itemKey,
      level: activeLevel,
      quoteText,
      noteText: note,
      paragraphIdx,
    });
    setAnnotations((prev) => [
      { id: res.id, quote_text: quoteText, note_text: note, paragraph_idx: paragraphIdx },
      ...prev,
    ]);
    setStatusMsg("Đã lưu đánh dấu và ghi chú.");
  }

  async function handleToggleOffline() {
    if (offlineSaved) {
      await removeOfflineDiscoveryItem(itemKey);
      setOfflineSaved(false);
      setStatusMsg("Đã xóa bản ngoại tuyến.");
    } else {
      await saveDiscoveryItemOffline({
        itemKey,
        kind: mode,
        title,
        savedAt: new Date().toISOString(),
        payload: story ?? serial,
      });
      setOfflineSaved(true);
      setStatusMsg("Đã lưu truyện vào bộ nhớ ngoại tuyến trên thiết bị này.");
    }
  }

  async function handleDifficultyFeedback(action: "easier" | "harder") {
    const res = await patchDiscoveryProfile({ feedbackAction: action });
    onProfileUpdated(res.profile);
    if (action === "easier" && story && story.editions.length > 1) {
      setSelectedLevel("foundation");
    }
    setStatusMsg(
      action === "easier"
        ? "Đã điều chỉnh gợi ý ưu tiên nội dung dễ hơn."
        : "Đã nâng mức độ gợi ý khó hơn.",
    );
  }

  const readerSurfaceClass =
    readerTheme === "sepia"
      ? "bg-[#F5EBD6] text-[#2B2318]"
      : readerTheme === "dark"
        ? "bg-[#15181C] text-[#EAE6DD]"
        : "bg-[var(--bg-canvas)] text-[var(--ink-primary)]";

  return (
    <div ref={containerRef} className={`space-y-4 rounded-lg p-2 sm:p-4 ${readerSurfaceClass}`}>
      {/* Header & Reader Toolbar */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-xs text-[var(--ink-muted)]">
              {mode === "story" ? `Thể loại: ${story?.genre}` : `Truyện nhiều chương (${serial?.chapters.length} chương)`}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold">{title}</h1>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-1">
              {mode === "story" ? story?.summaryVi : serial?.premiseVi}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant={state?.saved ? "primary" : "secondary"}
              onClick={() => saveState({ saved: !(state?.saved ?? false) })}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{state?.saved ? "Đã lưu" : "Lưu truyện"}</span>
            </Button>
            <Button size="sm" variant={offlineSaved ? "primary" : "secondary"} onClick={handleToggleOffline}>
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{offlineSaved ? "Đã tải offline" : "Lưu đọc offline"}</span>
            </Button>
            <Button
              size="sm"
              variant={justRead ? "primary" : "secondary"}
              onClick={() => setJustRead((v) => !v)}
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{justRead ? "Đang bật Chỉ đọc (Just Read)" : "Chỉ đọc cho vui"}</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setFullscreen((v) => !v)}
              aria-label={fullscreen ? "Thu gọn" : "Đọc toàn màn hình"}
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        {/* Controls Bar: Graded Reader Switcher + Support Level + Typography */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
          {story && story.editions.length > 1 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[var(--ink-muted)] mr-1">Cấp độ truyện:</span>
              {story.editions.map((ed) => (
                <button
                  key={ed.level}
                  type="button"
                  onClick={() => {
                    setSelectedLevel(ed.level);
                    saveState({ consumeStatus: "in_progress" });
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded border cursor-pointer ${
                    currentEdition?.level === ed.level
                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                      : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                  }`}
                >
                  {ed.level}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[var(--ink-muted)]">Hỗ trợ:</span>
            {([1, 2, 3, 4] as SupportLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSupportLevel(lvl);
                  patchDiscoveryProfile({ readingSupportLevel: lvl })
                    .then((r) => onProfileUpdated(r.profile))
                    .catch(() => undefined);
                }}
                className={`min-h-[34px] px-2 py-1 rounded border cursor-pointer ${
                  supportLevel === lvl
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                Mức {lvl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLocalFontScale((s) => Math.max(85, s - 10))}
              className="min-h-[34px] px-2 rounded border border-[var(--border-subtle)] cursor-pointer"
              aria-label="Giảm cỡ chữ"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setLocalFontScale((s) => Math.min(135, s + 10))}
              className="min-h-[34px] px-2 rounded border border-[var(--border-subtle)] cursor-pointer"
              aria-label="Tăng cỡ chữ"
            >
              A+
            </button>
            <button
              type="button"
              onClick={() => setLocalSpacing((sp) => (sp >= 2.0 ? 1.6 : Number((sp + 0.15).toFixed(2))))}
              className="min-h-[34px] px-2 rounded border border-[var(--border-subtle)] cursor-pointer"
            >
              Giãn dòng
            </button>
            <select
              aria-label="Nền đọc sách"
              value={readerTheme}
              onChange={(e) => setReaderTheme(e.target.value as "paper" | "sepia" | "dark")}
              className="min-h-[34px] px-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <option value="paper">Nền giấy</option>
              <option value="sepia">Dịu mắt (Sepia)</option>
              <option value="dark">Nền tối</option>
            </select>
          </div>
        </div>

        <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center justify-between gap-2">
          <span>
            {comfort.bandLabelVi} | {comfort.comfortNoteVi}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => handleDifficultyFeedback("easier")}
              className="underline cursor-pointer"
            >
              Nội dung dễ hơn
            </button>
            <button
              type="button"
              onClick={() => handleDifficultyFeedback("harder")}
              className="underline cursor-pointer"
            >
              Khó hơn
            </button>
          </div>
        </div>
        {statusMsg && <div className="text-xs text-[var(--semantic-ok)]">{statusMsg}</div>}
      </Card>

      {/* Serial Chapter Recap + Story Bible Summary */}
      {mode === "serial" && currentChapter && serial && (
        <Card className="space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-sm text-[var(--ink-primary)]">
              Chương {currentChapter.chapterNumber}/{serial.chapters.length}: {currentChapter.title}
            </strong>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                disabled={chapterNum <= 1}
                onClick={() => {
                  const next = Math.max(1, chapterNum - 1);
                  setChapterNum(next);
                  saveState({ consumeStatus: "in_progress", chapter: next });
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chương trước</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={chapterNum >= serial.chapters.length}
                onClick={() => {
                  const next = Math.min(serial.chapters.length, chapterNum + 1);
                  setChapterNum(next);
                  saveState({ consumeStatus: "in_progress", chapter: next });
                }}
              >
                <span>Chương tiếp</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="p-2.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
            <strong>Tóm tắt trước chương này:</strong> {currentChapter.previousRecapSimpleEn} ({currentChapter.previousRecapVi})
          </div>
          <details>
            <summary className="cursor-pointer font-medium text-[var(--ink-muted)]">
              Xem hồ sơ nhân vật & bối cảnh (Story Bible)
            </summary>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {serial.storyBible.characters.map((ch) => (
                <div key={ch.name} className="p-2 rounded border border-[var(--border-subtle)]">
                  <strong>{ch.name}</strong> ({ch.roleEn}): {ch.traitsEn}
                </div>
              ))}
            </div>
          </details>
        </Card>
      )}

      {coverVisual && !justRead && <DiscoveryVisualSvg visual={coverVisual} />}

      {/* Story Paragraphs with Think in English layers */}
      <div className={fullscreen ? "max-w-3xl mx-auto space-y-4" : "space-y-4"}>
        {paragraphs.map((seg, pIdx) => (
          <ThinkInEnglishBlock
            key={seg.id}
            segment={seg}
            index={pIdx}
            supportLevel={supportLevel}
            sourceItemKey={itemKey}
            visualMap={visualMap}
            justReadMode={justRead}
            fontScale={localFontScale}
            lineSpacing={localSpacing}
            highlightedQuotes={annotations.map((a) => a.quote_text)}
            onHighlightQuickNote={handleQuickHighlight}
          />
        ))}
      </div>

      {/* Inline Annotations List */}
      {annotations.length > 0 && (
        <Card className="space-y-2 text-xs">
          <div className="font-semibold text-sm">Đánh dấu & ghi chú của bạn ({annotations.length})</div>
          {annotations.map((an) => (
            <div
              key={an.id}
              className="flex items-start justify-between gap-2 p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            >
              <div>
                <div className="font-medium">"{an.quote_text}"</div>
                {an.note_text && <div className="text-[var(--ink-secondary)]">{an.note_text}</div>}
              </div>
              <button
                type="button"
                aria-label="Xóa ghi chú"
                onClick={async () => {
                  await deleteDiscoveryAnnotation(an.id);
                  setAnnotations((prev) => prev.filter((x) => x.id !== an.id));
                }}
                className="p-1 text-[var(--ink-muted)] hover:text-[var(--semantic-error)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </Card>
      )}

      {/* Comprehension & Retell (hidden cleanly in Just Read mode!) */}
      {!justRead && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Kiểm tra hiểu nội dung & Kể lại (tùy chọn)</h2>
            <Button
              size="sm"
              onClick={() => saveState({ consumeStatus: "completed", manualOverride: true })}
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{state?.consumeStatus === "completed" ? "Đã đọc xong" : "Đánh dấu đã đọc"}</span>
            </Button>
          </div>

          {questions.map((q) => (
            <div key={q.id} className="p-3 rounded border border-[var(--border-subtle)] space-y-2 text-xs">
              <div className="font-semibold text-sm">{q.promptEn}</div>
              <div className="text-[var(--ink-secondary)]">{q.promptVi}</div>
              {q.options?.map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name={q.id}
                    checked={quizAnswers[q.id] === opt.id}
                    onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                  />
                  <span>{opt.textEn}</span>
                </label>
              ))}
              {quizChecked && (
                <div className="p-2 rounded bg-[var(--bg-subtle)] space-y-1">
                  <div>
                    {quizAnswers[q.id] === q.correctOptionId
                      ? "Chính xác."
                      : `Đáp án đúng: ${q.correctOptionId}.`}{" "}
                    {q.explanationSimpleEn}
                  </div>
                  <div>{q.explanationVi}</div>
                </div>
              )}
            </div>
          ))}

          {questions.length > 0 && (
            <Button size="sm" onClick={() => setQuizChecked(true)}>
              Kiểm tra câu hỏi đọc hiểu
            </Button>
          )}

          {ieltsBridge && (
            <AlertBanner tone="info" title="Liên kết IELTS tùy chọn từ câu chuyện này">
              <div className="text-xs space-y-1.5 mt-1">
                {ieltsBridge.writingTask2PromptEn && (
                  <div>
                    <strong>Writing Task 2:</strong> {ieltsBridge.writingTask2PromptEn}
                  </div>
                )}
                {ieltsBridge.speakingPart3Questions[0] && (
                  <div>
                    <strong>Speaking Part 3:</strong> {ieltsBridge.speakingPart3Questions[0]}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to="/speaking/studio"
                    className="px-2.5 py-1 rounded bg-[var(--accent-primary)] text-white"
                  >
                    Luyện nói từ chủ đề này
                  </Link>
                  <Link
                    to="/playbook"
                    className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
                  >
                    Mở My Playbook
                  </Link>
                </div>
              </div>
            </AlertBanner>
          )}
        </Card>
      )}
    </div>
  );
}
