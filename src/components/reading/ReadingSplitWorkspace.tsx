import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Flag, Highlighter, CheckCircle2, XCircle, StickyNote } from "lucide-react";
import type { ReadingPassage, ReadingQuestion } from "@shared/schemas/content";
import { countIeltsWords } from "@shared/utils/text";
import { apiGet, apiPost } from "../../lib/api";
import { BandBadge, BookmarkButton, Button, Card, DifficultyTag, Tabs, Timer } from "../ui/Primitives";
import { ProcessDiagramSvg } from "../charts/MapAndProcessSvg";
import { useAppContext } from "../../context/AppContext";

interface BreakdownItem {
  questionId: string;
  number: number;
  passageId: string;
  type: string;
  userAnswer: string;
  acceptedAnswers: string[];
  isCorrect: boolean;
  wordLimitExceeded: boolean;
  evidence: ReadingQuestion["evidence"];
}

function renderInlinePhraseHighlight(text: string, phrase: string | null, className: string) {
  if (!phrase || phrase.trim().length < 2) return text;
  const idx = text.toLowerCase().indexOf(phrase.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className={className}>{text.slice(idx, idx + phrase.length)}</mark>
      {text.slice(idx + phrase.length)}
    </>
  );
}

function renderParagraphWithHighlights(
  text: string,
  userHighlights: string[],
  activeEvidenceQuote: string | null,
  activeParaphrasePhrase: string | null,
) {
  if (activeParaphrasePhrase && text.toLowerCase().includes(activeParaphrasePhrase.toLowerCase())) {
    return renderInlinePhraseHighlight(
      text,
      activeParaphrasePhrase,
      "bg-amber-200/90 dark:bg-amber-700/60 px-1 rounded font-semibold",
    );
  }
  const highlights: { phrase: string; kind: "evidence" | "user" }[] = [];
  if (activeEvidenceQuote && text.includes(activeEvidenceQuote)) {
    highlights.push({ phrase: activeEvidenceQuote, kind: "evidence" });
  }
  for (const uh of userHighlights) {
    if (uh.length >= 3 && text.includes(uh)) {
      highlights.push({ phrase: uh, kind: "user" });
    }
  }
  if (highlights.length === 0) return text;

  const primary = highlights[0]!;
  const idx = text.indexOf(primary.phrase);
  if (idx === -1) return text;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + primary.phrase.length);
  const after = text.slice(idx + primary.phrase.length);
  return (
    <>
      {before}
      <mark
        data-evidence-mark={primary.kind === "evidence" ? "true" : undefined}
        className={
          primary.kind === "evidence"
            ? "evidence-highlight font-medium"
            : "bg-sky-200/70 dark:bg-sky-800/60 px-0.5 rounded"
        }
      >
        {match}
      </mark>
      {after}
    </>
  );
}

export function ReadingSplitWorkspace({
  passages,
  targetId,
  title,
  kind,
  durationMinutes,
  submitPath = "/api/reading/submit",
  heldOutNoticeVi,
}: {
  passages: ReadingPassage[];
  targetId: string;
  title: string;
  kind: "passage" | "full_test";
  durationMinutes: number;
  submitPath?: string;
  heldOutNoticeVi?: string;
}) {
  const { openTutor } = useAppContext();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get("mode");
  const urlMinutes = Number(searchParams.get("minutes") ?? 0);
  const effectiveDuration = urlMinutes > 0 ? urlMinutes : durationMinutes;

  const [activePassageIdx, setActivePassageIdx] = useState(0);
  const [mode, setMode] = useState<"study" | "exam" | "review">(
    initialMode === "exam" ? "exam" : "study",
  );
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [userHighlights, setUserHighlights] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [noteInput, setNoteInput] = useState("");
  const [timerRunning, setTimerRunning] = useState(initialMode === "exam");
  const [mobilePane, setMobilePane] = useState<"passage" | "questions">("passage");
  const scrollPosRef = useRef<{ passage: number; questions: number }>({ passage: 0, questions: 0 });
  const [restoredNotice, setRestoredNotice] = useState(false);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [activeParaphrasePair, setActiveParaphrasePair] = useState<{
    questionId: string;
    passageId: string;
    paragraphLabel?: string | null;
    questionPhrase: string;
    passagePhrase: string;
  } | null>(null);
  const [result, setResult] = useState<{
    rawScore: number;
    totalQuestions: number;
    estimatedBand: number;
    isFull40Test: boolean;
    breakdown: BreakdownItem[];
  } | null>(null);

  const currentPassage = passages[activePassageIdx] ?? passages[0]!;
  const allQuestions = passages.flatMap((p) => p.questions);

  const breakdownMap = new Map(result?.breakdown.map((b) => [b.questionId, b]) ?? []);
  const activeBreakdown = selectedQuestionId ? breakdownMap.get(selectedQuestionId) : null;
  const activeEvidenceQuote =
    mode === "review" && activeBreakdown?.evidence.exactQuote
      ? activeBreakdown.evidence.exactQuote
      : null;

  // Restore unfinished attempt on mount
  useEffect(() => {
    let active = true;
    apiGet<{
      attempt: {
        submitted: number;
        answers_json: string;
        flagged_json: string;
        highlights_json: string;
        notes_json: string;
      } | null;
    }>(`/api/reading/attempt/${targetId}`)
      .then((res) => {
        if (!active || !res.attempt || Number(res.attempt.submitted) === 1) return;
        const parsedAnswers = JSON.parse(res.attempt.answers_json || "{}") as Record<string, string>;
        const parsedFlagged = JSON.parse(res.attempt.flagged_json || "[]") as string[];
        const parsedHighlights = JSON.parse(res.attempt.highlights_json || "[]") as string[];
        const parsedNotes = JSON.parse(res.attempt.notes_json || "{}") as Record<string, string>;
        if (Object.keys(parsedAnswers).length > 0 || parsedHighlights.length > 0) {
          setAnswers(parsedAnswers);
          setFlagged(parsedFlagged);
          setUserHighlights(parsedHighlights);
          setNotes(parsedNotes);
          setRestoredNotice(true);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [targetId]);

  function switchMobilePane(next: "passage" | "questions") {
    if (next === mobilePane) return;
    scrollPosRef.current[mobilePane] = window.scrollY;
    setMobilePane(next);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: scrollPosRef.current[next], behavior: "instant" as ScrollBehavior });
    });
  }

  // Autosave progress periodically
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (Object.keys(answers).length === 0 && userHighlights.length === 0) return;
      apiPost("/api/reading/attempt/save", {
        targetId,
        kind,
        mode,
        answers,
        flagged,
        highlights: userHighlights,
        notes,
        totalQuestions: allQuestions.length,
        elapsedSeconds: 0,
      }).catch(() => undefined);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [answers, flagged, userHighlights, notes, targetId, kind, mode, allQuestions.length]);

  function handleHighlightSelection() {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length >= 3 && !userHighlights.includes(sel)) {
      setUserHighlights((prev) => [...prev, sel]);
    }
  }

  function toggleFlag(qId: string) {
    setFlagged((prev) => (prev.includes(qId) ? prev.filter((x) => x !== qId) : [...prev, qId]));
  }

  function focusEvidence(item: BreakdownItem) {
    setSelectedQuestionId(item.questionId);
    setMobilePane("passage");
    const pIdx = passages.findIndex((p) => p.id === item.passageId);
    if (pIdx !== -1 && pIdx !== activePassageIdx) {
      setActivePassageIdx(pIdx);
    }
    window.setTimeout(() => {
      const label = item.evidence.paragraphLabel;
      if (label) {
        const el = document.getElementById(`para-${item.passageId}-${label}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 80);
  }

  async function submitReading() {
    setTimerRunning(false);
    const res = await apiPost<{
      rawScore: number;
      totalQuestions: number;
      estimatedBand: number;
      isFull40Test: boolean;
      breakdown: BreakdownItem[];
    }>(submitPath, {
      targetId,
      kind,
      mode: mode === "exam" ? "exam" : "study",
      answers,
      flagged,
      highlights: userHighlights,
      notes,
    });
    setResult(res);
    setMode("review");
    if (res.breakdown[0]) {
      focusEvidence(res.breakdown[0]);
    }
  }

  function saveMarginNote() {
    if (!noteInput.trim()) return;
    setNotes((prev) => ({
      ...prev,
      [currentPassage.id]: `${prev[currentPassage.id] ? prev[currentPassage.id] + "\n" : ""}${noteInput.trim()}`,
    }));
    setNoteInput("");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{title}</h1>
            <DifficultyTag band={currentPassage.difficulty} />
          </div>
          <div className="text-xs text-[var(--ink-muted)]">
            {kind === "full_test"
              ? `Full Reading Test (3 bài đọc, ${allQuestions.length} câu, 60 phút)`
              : `Bài đọc đơn (${currentPassage.questions.length} câu)`}
          </div>
          {heldOutNoticeVi && (
            <div className="text-xs text-[var(--accent-primary)] font-medium">
              {heldOutNoticeVi}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            tabs={[
              { id: "study", label: "Chế độ học" },
              { id: "exam", label: "Chế độ thi" },
              { id: "review", label: "Xem lời giải" },
            ]}
            active={mode}
            onChange={(m) => {
              const next = m as "study" | "exam" | "review";
              setMode(next);
              if (next === "exam") setTimerRunning(true);
            }}
          />
          <Timer initialSeconds={effectiveDuration * 60} running={timerRunning} />
          <Button variant="secondary" size="sm" onClick={() => setTimerRunning((r) => !r)}>
            {timerRunning ? "Tạm dừng" : "Tính giờ"}
          </Button>
          <BookmarkButton
            itemId={targetId}
            skill="reading"
            title={title}
            route={`/reading/workspace/${targetId}`}
          />
        </div>
      </div>

      {passages.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {passages.map((p, idx) => (
            <Button
              key={p.id}
              variant={idx === activePassageIdx ? "primary" : "secondary"}
              size="sm"
              onClick={() => setActivePassageIdx(idx)}
            >
              Passage {idx + 1}: {p.title}
            </Button>
          ))}
        </div>
      )}

      {result && (
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-semibold text-base">
              Kết quả: {result.rawScore}/{result.totalQuestions} câu đúng
            </div>
            <div className="text-xs text-[var(--ink-secondary)]">
              {result.isFull40Test
                ? "Điểm quy đổi tham khảo dựa trên 40 câu IELTS Academic Reading."
                : "Đây là bài luyện 1 đoạn văn, điểm band bên cạnh là mức quy đổi tham khảo theo tỷ lệ."}
            </div>
          </div>
          <BandBadge label="Band Reading" band={result.estimatedBand} estimated={!result.isFull40Test} />
        </Card>
      )}

      {/* Question Navigator Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <span className="text-xs text-[var(--ink-muted)] mr-1">Điều hướng câu:</span>
        {allQuestions.map((q) => {
          const answered = Boolean((answers[q.id] ?? "").trim());
          const isFlag = flagged.includes(q.id);
          const bd = breakdownMap.get(q.id);
          const statusClass =
            mode === "review" && bd
              ? bd.isCorrect
                ? "bg-[var(--semantic-ok)] text-white border-[var(--semantic-ok)]"
                : "bg-[var(--semantic-error)] text-white border-[var(--semantic-error)]"
              : answered
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-canvas)] border-[var(--border-strong)]";

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                if (bd) {
                  focusEvidence(bd);
                } else {
                  document.getElementById(`question-${q.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                }
              }}
              className={`w-7 h-7 text-xs font-mono-num rounded border relative cursor-pointer ${statusClass}`}
            >
              {q.number}
              {isFlag && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[var(--semantic-warn)]" />
              )}
            </button>
          );
        })}
      </div>

      {restoredNotice && (
        <div className="text-xs px-3 py-1.5 rounded bg-[var(--bg-subtle)] text-[var(--accent-primary)]">
          Đã khôi phục câu trả lời và highlight bạn đã làm trước đó.
        </div>
      )}

      {/* Mobile view switcher between passage and questions (preserves scroll position) */}
      <div className="lg:hidden sticky top-14 z-20 bg-[var(--bg-canvas)]/95 backdrop-blur py-1.5 border-b border-[var(--border-subtle)] grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => switchMobilePane("passage")}
          className={`min-h-[42px] px-3 py-1.5 text-sm font-medium rounded-md border cursor-pointer ${
            mobilePane === "passage"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--ink-secondary)]"
          }`}
        >
          Bài đọc
        </button>
        <button
          type="button"
          onClick={() => switchMobilePane("questions")}
          className={`min-h-[42px] px-3 py-1.5 text-sm font-medium rounded-md border cursor-pointer ${
            mobilePane === "questions"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--ink-secondary)]"
          }`}
        >
          Câu hỏi ({Object.values(answers).filter((a) => a.trim().length > 0).length}/{allQuestions.length})
        </button>
      </div>

      {/* Split Workspace: Passage Left | Questions & Review Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div
          className={`${
            mobilePane === "passage" ? "block" : "hidden lg:block"
          } lg:col-span-6 lg:sticky lg:top-16 lg:max-h-[78vh] lg:overflow-y-auto space-y-4`}
        >
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="text-xl font-bold">{currentPassage.title}</h2>
                <p className="text-xs text-[var(--ink-muted)]">{currentPassage.subtitle}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleHighlightSelection}>
                <Highlighter className="w-3.5 h-3.5" />
                <span>Highlight đoạn vừa bôi đen</span>
              </Button>
            </div>

            {currentPassage.diagramSvgSpec && (
              <div className="my-2">
                <ProcessDiagramSvg spec={currentPassage.diagramSvgSpec} />
              </div>
            )}

            <div className="reading-prose space-y-4">
              {currentPassage.paragraphs.map((para) => (
                <p
                  key={para.label}
                  id={`para-${currentPassage.id}-${para.label}`}
                  className={
                    activeBreakdown?.evidence.paragraphLabel === para.label && mode === "review"
                      ? "p-2.5 rounded border-l-4 border-[var(--accent-primary)] bg-[var(--bg-subtle)]"
                      : ""
                  }
                >
                  <strong className="font-mono-num mr-2 text-[var(--accent-primary)]">
                    [{para.label}]
                  </strong>
                  {renderParagraphWithHighlights(
                    para.text,
                    userHighlights,
                    activeBreakdown?.evidence.paragraphLabel === para.label ? activeEvidenceQuote : null,
                    mode === "review" &&
                      activeParaphrasePair?.passageId === currentPassage.id &&
                      (!activeParaphrasePair.paragraphLabel || activeParaphrasePair.paragraphLabel === para.label)
                      ? activeParaphrasePair.passagePhrase
                      : null,
                  )}
                </p>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
                <StickyNote className="w-3.5 h-3.5" />
                <span>Ghi chú khi đọc</span>
              </div>
              {notes[currentPassage.id] && (
                <pre className="text-xs whitespace-pre-wrap p-2 rounded bg-[var(--bg-subtle)]">
                  {notes[currentPassage.id]}
                </pre>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Ghi chú từ khóa hoặc ý chính đoạn..."
                  className="flex-1 px-2.5 py-1.5 text-xs rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                />
                <Button variant="secondary" size="sm" onClick={saveMarginNote}>
                  Lưu ghi chú
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <div
          className={`${
            mobilePane === "questions" ? "block" : "hidden lg:block"
          } lg:col-span-6 space-y-3`}
        >
          {currentPassage.questions.map((q) => {
            const val = answers[q.id] ?? "";
            const wc = val.trim() ? countIeltsWords(val) : 0;
            const exceedsLimit = q.wordLimit !== undefined && wc > q.wordLimit;
            const bd = breakdownMap.get(q.id);
            const isFlag = flagged.includes(q.id);

            const resolvedOptions =
              q.options ??
              (q.type === "tfng"
                ? ["TRUE", "FALSE", "NOT GIVEN"]
                : q.type === "ynng"
                  ? ["YES", "NO", "NOT GIVEN"]
                  : undefined);

            return (
              <Card
                key={q.id}
                className={
                  selectedQuestionId === q.id
                    ? "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]"
                    : ""
                }
              >
                <div id={`question-${q.id}`} className="space-y-2.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="text-xs font-mono-num text-[var(--ink-muted)]">
                        Câu {q.number} | {q.type}
                        {q.wordLimit ? ` | Tối đa ${q.wordLimit} từ` : ""}
                      </div>
                      {q.instructionVi && (
                        <div className="text-xs text-[var(--ink-secondary)]">{q.instructionVi}</div>
                      )}
                      <div className="font-medium text-[var(--ink-primary)]">
                        {mode === "review" && activeParaphrasePair?.questionId === q.id
                          ? renderInlinePhraseHighlight(
                              q.prompt,
                              activeParaphrasePair.questionPhrase,
                              "bg-amber-200/90 dark:bg-amber-700/60 px-1 rounded font-semibold",
                            )
                          : q.prompt}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFlag(q.id)}
                      aria-label={`Ghim câu ${q.number}`}
                      className={`p-1.5 rounded cursor-pointer ${
                        isFlag
                          ? "text-[var(--semantic-warn)] bg-[var(--bg-subtle)]"
                          : "text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>

                  {resolvedOptions ? (
                    <div className="space-y-1.5">
                      {resolvedOptions.map((opt) => (
                        <label
                          key={opt}
                          className="flex items-center gap-2 p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] cursor-pointer hover:border-[var(--border-strong)]"
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={val === opt}
                            disabled={mode === "review"}
                            onChange={() => setAnswers((p) => ({ ...p, [q.id]: opt }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <input
                        type="text"
                        value={val}
                        disabled={mode === "review"}
                        onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                        placeholder="Nhập đáp án lấy từ bài đọc..."
                        className="w-full px-3 py-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                      />
                      {exceedsLimit && (
                        <div className="text-xs text-[var(--semantic-error)]">
                          Đáp án đang có {wc} từ, vượt quá giới hạn {q.wordLimit} từ cho phép.
                        </div>
                      )}
                    </div>
                  )}

                  {mode === "review" && (() => {
                    const revAccepted = bd?.acceptedAnswers ?? q.acceptedAnswers ?? [];
                    const revEvidence = bd?.evidence ?? q.evidence;
                    if (!revEvidence) {
                      return (
                        <div className="pt-2.5 mt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--ink-secondary)]">
                          Bài đánh giá độc lập chỉ mở đáp án và bằng chứng nguyên văn sau khi bạn bấm Nộp bài chấm điểm.
                        </div>
                      );
                    }
                    return (
                    <div className="pt-2.5 mt-2 border-t border-[var(--border-subtle)] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold">
                          {bd?.isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-[var(--semantic-ok)]" />
                          ) : (
                            <XCircle className="w-4 h-4 text-[var(--semantic-error)]" />
                          )}
                          <span>
                            Đáp án đúng: {revAccepted[0] ?? "N/A"}
                            {bd ? ` | Bạn trả lời: ${bd.userAnswer || "(bỏ trống)"}` : ""}
                          </span>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            focusEvidence(
                              bd ?? {
                                questionId: q.id,
                                number: q.number,
                                passageId: currentPassage.id,
                                type: q.type,
                                userAnswer: val,
                                acceptedAnswers: revAccepted,
                                isCorrect: false,
                                wordLimitExceeded: false,
                                evidence: revEvidence,
                              },
                            )
                          }
                        >
                          Soi bằng chứng đoạn {revEvidence.paragraphLabel ?? "N/A"}
                        </Button>
                      </div>

                      <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-2 text-xs">
                        <div>
                          <strong>Giải thích:</strong> {revEvidence.explanationVi}
                        </div>
                        {revEvidence.paraphrasePairs.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="font-semibold">Cặp Paraphrase (bấm để tô sáng song song câu hỏi và bài đọc):</div>
                            <div className="flex flex-wrap gap-1.5">
                              {revEvidence.paraphrasePairs.map((pp, pIdx) => {
                                const isSel =
                                  activeParaphrasePair?.questionId === q.id &&
                                  activeParaphrasePair.questionPhrase === pp.questionPhrase;
                                return (
                                  <button
                                    key={pIdx}
                                    type="button"
                                    onClick={() => {
                                      setActiveParaphrasePair(
                                        isSel
                                          ? null
                                          : {
                                              questionId: q.id,
                                              passageId: currentPassage.id,
                                              paragraphLabel: revEvidence.paragraphLabel,
                                              questionPhrase: pp.questionPhrase,
                                              passagePhrase: pp.passagePhrase,
                                            },
                                      );
                                      if (!isSel && revEvidence.paragraphLabel) {
                                        document
                                          .getElementById(`para-${currentPassage.id}-${revEvidence.paragraphLabel}`)
                                          ?.scrollIntoView({ behavior: "smooth", block: "center" });
                                      }
                                    }}
                                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                                      isSel
                                        ? "bg-amber-600 text-white border-amber-700"
                                        : "bg-[var(--bg-surface)] border-[var(--border-strong)]"
                                    }`}
                                  >
                                    &ldquo;{pp.questionPhrase}&rdquo; &lt;-&gt; &ldquo;{pp.passagePhrase}&rdquo;
                                  </button>
                                );
                              })}
                            </div>
                            {activeParaphrasePair?.questionId === q.id && (
                              <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700">
                                <strong>Tương đương ngữ cảnh:</strong> Cụm &ldquo;{activeParaphrasePair.questionPhrase}&rdquo; trong câu hỏi diễn đạt cùng ý với &ldquo;{activeParaphrasePair.passagePhrase}&rdquo; tại đoạn {revEvidence.paragraphLabel ?? "hiện tại"}, giúp định vị đúng câu chứa đáp án.
                              </div>
                            )}
                          </div>
                        )}
                        <div className="p-2 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                          <div>
                            <strong>Phân tích đáp án nhiễu (Distractor Analysis):</strong> {revEvidence.distractorNoteVi}
                          </div>
                          <div>
                            <strong>Chiến thuật câu hỏi:</strong> {revEvidence.strategyTipVi}
                          </div>
                        </div>
                      </div>
                    </div>
                    );
                  })()}
                </div>
              </Card>
            );
          })}

          <div className="flex items-center justify-between pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                openTutor({
                  skill: "reading",
                  itemId: currentPassage.id,
                  itemTitle: currentPassage.title,
                })
              }
            >
              Hỏi gia sư về bài đọc này
            </Button>
            {mode !== "review" && (
              <Button onClick={submitReading}>Nộp bài và xem bằng chứng chi tiết</Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
