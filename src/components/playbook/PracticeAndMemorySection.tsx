import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import type { BilingualMode } from "@shared/schemas/bilingual";
import { normalizeAnswer } from "@shared/utils/text";
import { apiGet, apiPost } from "../../lib/api";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import { Task1Visual } from "../charts/Task1Visual";
import {
  renderTemplateWithSlots,
  type PlaybookCheckReport,
  type PlaybookDrill,
  type PlaybookMasterIndex,
  type PlaybookTemplate,
  type UnseenTransferPack,
} from "./playbookTypes";

const STAGES = [
  { id: 1, title: "1. Hiểu khung", desc: "Đọc cấu trúc, dịch nghĩa và mục đích từng đoạn." },
  { id: 2, title: "2. Nhớ khung", desc: "Ẩn phần từ gợi ý và sắp xếp lại trình tự." },
  { id: 3, title: "3. Áp dụng có hỗ trợ", desc: "Điền ý vào khung theo đề quen." },
  { id: 4, title: "4. Biến tấu", desc: "Áp dụng cùng khung sang chủ đề mới." },
  { id: 5, title: "5. Tự luyện", desc: "Ẩn toàn bộ khung và tự viết từ trí nhớ." },
  { id: 6, title: "6. Đề chưa gặp", desc: "Kiểm tra khả năng chuyển giao trên đề độc lập." },
] as const;

export function PracticeAndMemorySection({
  bilingualMode,
  masterIndex,
  initialTemplate,
  onSaveItemState,
}: {
  bilingualMode: BilingualMode;
  masterIndex: PlaybookMasterIndex;
  initialTemplate: PlaybookTemplate | null;
  onSaveItemState: (payload: {
    itemType: "template";
    itemId: string;
    skill: string;
    groupKey: string;
    status?: string;
    stageReached?: number;
  }) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<"six_stage" | "memory">(initialTemplate ? "six_stage" : "memory");
  const [templates, setTemplates] = useState<PlaybookTemplate[]>([]);
  const [selectedTpl, setSelectedTpl] = useState<PlaybookTemplate | null>(initialTemplate);
  const [stage, setStage] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [unseenPack, setUnseenPack] = useState<UnseenTransferPack | null>(null);

  // Stage 2-6 interactive state
  const [recallInput, setRecallInput] = useState("");
  const [orderAnswer, setOrderAnswer] = useState<string[]>([]);
  const [essayInput, setEssayInput] = useState("");
  const [selectedCheckGroup, setSelectedCheckGroup] = useState<string>("");
  const [checkReport, setCheckReport] = useState<PlaybookCheckReport | null>(null);
  const [expandAllErrors, setExpandAllErrors] = useState(false);

  // Memory Mode state
  const [memMinutes, setMemMinutes] = useState<5 | 10 | 15>(5);
  const [memSkill, setMemSkill] = useState("all");
  const [memQueue, setMemQueue] = useState<PlaybookDrill[]>([]);
  const [memIdx, setMemIdx] = useState(0);
  const [memAnswer, setMemAnswer] = useState("");
  const [memFeedback, setMemFeedback] = useState<{
    passed: boolean;
    accepted: string[];
    explanationVi: string;
    scheduledDays: number;
  } | null>(null);

  useEffect(() => {
    Promise.all([
      apiGet<PlaybookTemplate[]>("/api/playbook/pack/writing-task2-templates.json"),
      apiGet<PlaybookTemplate[]>("/api/playbook/pack/writing-task1-templates.json"),
      apiGet<UnseenTransferPack>("/api/playbook/pack/unseen-transfer.json"),
    ])
      .then(([t2, t1, ut]) => {
        const all = [...t2, ...t1].filter((t) => t.level === 2 || t.isRecommendedDefault);
        setTemplates(all);
        if (!selectedTpl && all[0]) setSelectedTpl(all[0]);
        setUnseenPack(ut);
      })
      .catch(() => undefined);
  }, [selectedTpl]);

  useEffect(() => {
    if (initialTemplate) {
      setSelectedTpl(initialTemplate);
      setSelectedCheckGroup(initialTemplate.groupKey);
      setSubTab("six_stage");
      setStage(1);
    }
  }, [initialTemplate]);

  async function loadMemoryQueue(mins: 5 | 10 | 15 = memMinutes, sk: string = memSkill) {
    const res = await apiGet<{ items: PlaybookDrill[] }>(
      `/api/playbook/memory-queue?minutes=${mins}&skill=${encodeURIComponent(sk)}`,
    );
    setMemQueue(res.items ?? []);
    setMemIdx(0);
    setMemAnswer("");
    setMemFeedback(null);
  }

  useEffect(() => {
    if (subTab === "memory" && memQueue.length === 0) {
      loadMemoryQueue(memMinutes, memSkill).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab]);

  async function submitMemoryDrill() {
    const drill = memQueue[memIdx];
    if (!drill || !memAnswer.trim()) return;
    const passed = drill.acceptedAnswers.some(
      (a) => normalizeAnswer(a) === normalizeAnswer(memAnswer),
    );
    const res = await apiPost<{ scheduledDays: number }>("/api/playbook/memory-review", {
      drillId: drill.id,
      drillType: drill.drillType,
      skill: drill.skill,
      groupKey: drill.groupKey,
      passed,
    });
    setMemFeedback({
      passed,
      accepted: drill.acceptedAnswers,
      explanationVi: drill.explanationVi,
      scheduledDays: res.scheduledDays,
    });
  }

  async function runStageChecker(promptEn: string, visualSpec?: UnseenTransferPack["task1Prompts"][number]["visualSpec"]) {
    if (!selectedTpl || !essayInput.trim()) return;
    const isTask1 = selectedTpl.skill === "writing_task_1";
    const res = await apiPost<{ report: PlaybookCheckReport }>("/api/playbook/check-usage", {
      taskType: isTask1 ? "writing_task_1" : "writing_task_2",
      promptEn,
      userText: essayInput,
      selectedGroupKey: selectedCheckGroup || selectedTpl.groupKey,
      visualSpec,
      taskId: `stage-${stage}-${selectedTpl.id}`,
      templateId: selectedTpl.id,
      stage,
      supportMode: stage === 6 ? "unseen_exam" : stage === 5 ? "independent" : "guided_playbook",
      saveAttempt: true,
    });
    setCheckReport(res.report);
    const nextStatus =
      stage >= 6 ? "can_adapt" : stage >= 3 ? "practiced_application" : "remembered_frame";
    await onSaveItemState({
      itemType: "template",
      itemId: selectedTpl.id,
      skill: selectedTpl.skill,
      groupKey: selectedTpl.groupKey,
      status: nextStatus,
      stageReached: stage,
    });
  }

  const activeUnseenT2 = unseenPack?.task2Prompts[0];
  const activeUnseenT1 = unseenPack?.task1Prompts[0];
  const currentDrill = memQueue[memIdx];
  const showVi = bilingualMode !== "independent" && bilingualMode !== "exam";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => setSubTab("six_stage")}
          className={`min-h-[38px] px-3 py-1.5 rounded-md border font-medium cursor-pointer ${
            subTab === "six_stage"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
          }`}
        >
          Vòng luyện 6 giai đoạn (Hiểu -&gt; Đề chưa gặp)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("memory")}
          className={`min-h-[38px] px-3 py-1.5 rounded-md border font-medium cursor-pointer ${
            subTab === "memory"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
          }`}
        >
          Memory Mode FSRS (5 / 10 / 15 phút | {masterIndex.counts.playbookDrillsCount} bài nhỏ)
        </button>
      </div>

      {/* 6-Stage Template Practice */}
      {subTab === "six_stage" && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                aria-label="Chọn khung luyện tập"
                value={selectedTpl?.id ?? ""}
                onChange={(e) => {
                  const found = templates.find((t) => t.id === e.target.value) ?? null;
                  setSelectedTpl(found);
                  setSelectedCheckGroup(found?.groupKey ?? "");
                  setCheckReport(null);
                  setOrderAnswer([]);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-medium"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.skill === "writing_task_1" ? "[Task 1]" : "[Task 2]"} {t.groupTitleVi}
                  </option>
                ))}
              </select>
              <span className="text-xs text-[var(--ink-muted)]">
                Điền đúng khung là bước luyện trí nhớ, không phải bằng chứng đã đạt band điểm IELTS.
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 text-xs">
              {STAGES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStage(st.id);
                    setCheckReport(null);
                  }}
                  className={`p-2 rounded border text-left cursor-pointer ${
                    stage === st.id
                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                      : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
                  }`}
                >
                  <div className="font-bold">{st.title}</div>
                </button>
              ))}
            </div>
          </Card>

          {selectedTpl && (
            <Card className="space-y-4">
              <div className="text-xs text-[var(--ink-secondary)]">
                <strong>Mục tiêu giai đoạn {stage}:</strong> {STAGES[stage - 1]?.desc}
              </div>

              {stage === 1 && (
                <div className="space-y-2.5">
                  {selectedTpl.sections.map((sec, idx) => (
                    <div key={sec.key} className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
                      <div className="text-xs font-bold text-[var(--accent-primary)]">
                        {idx + 1}. {sec.labelVi} ({sec.purposeVi})
                      </div>
                      <div className="font-editorial text-sm">{renderTemplateWithSlots(sec.templateEn)}</div>
                      {showVi && <div className="text-xs text-[var(--ink-secondary)]">{sec.translationVi}</div>}
                    </div>
                  ))}
                  <Button
                    size="sm"
                    onClick={async () => {
                      await onSaveItemState({
                        itemType: "template",
                        itemId: selectedTpl.id,
                        skill: selectedTpl.skill,
                        groupKey: selectedTpl.groupKey,
                        status: "learning",
                        stageReached: 1,
                      });
                      setStage(2);
                    }}
                  >
                    <span>Đã hiểu khung -&gt; Sang Giai đoạn 2 (Nhớ)</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              )}

              {stage === 2 && (
                <div className="space-y-3 text-xs">
                  <div className="font-semibold text-sm">Sắp xếp đúng thứ tự các phần của khung:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[...selectedTpl.sections]
                      .reverse()
                      .map((sec) => (
                        <button
                          key={sec.key}
                          type="button"
                          onClick={() =>
                            setOrderAnswer((prev) =>
                              prev.includes(sec.labelVi) ? prev : [...prev, sec.labelVi],
                            )
                          }
                          className="px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] cursor-pointer"
                        >
                          + {sec.labelVi}
                        </button>
                      ))}
                  </div>
                  <div className="p-2.5 rounded bg-[var(--bg-subtle)]">
                    Thứ tự bạn chọn: <strong>{orderAnswer.join(" -> ") || "(chưa chọn)"}</strong>
                    {orderAnswer.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setOrderAnswer([])}
                        className="ml-3 underline text-[var(--accent-primary)] cursor-pointer"
                      >
                        Chọn lại
                      </button>
                    )}
                  </div>
                  <div className="font-semibold text-sm pt-1">
                    Nhớ lại câu mở đầu từ nghĩa Việt: "{selectedTpl.sections[0]?.translationVi}"
                  </div>
                  <input
                    type="text"
                    value={recallInput}
                    onChange={(e) => setRecallInput(e.target.value)}
                    placeholder="Gõ lại khung câu mở đầu tiếng Anh..."
                    className="w-full px-3 py-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial text-sm"
                  />
                  <div className="text-[var(--ink-muted)]">
                    Đối chiếu mẫu: <span className="font-editorial">{selectedTpl.sections[0]?.templateEn}</span>
                  </div>
                  <Button size="sm" onClick={() => setStage(3)}>
                    <span>Sang Giai đoạn 3 (Áp dụng có hỗ trợ)</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              )}

              {(stage === 3 || stage === 4 || stage === 5 || stage === 6) && (
                <div className="space-y-3">
                  <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1.5 text-sm">
                    <div className="text-xs font-semibold text-[var(--accent-primary)]">
                      {stage === 3
                        ? "Đề quen thuộc (có khung gợi ý):"
                        : stage === 4
                          ? "Đề biến tấu sang chủ đề mới:"
                          : stage === 5
                            ? "Tự luyện không nhìn khung:"
                            : "Đề độc lập chưa từng gặp (Stage 6 - không lộ mẫu hoặc ý tưởng):"}
                    </div>
                    <div className="font-editorial font-semibold">
                      {stage === 3
                        ? selectedTpl.appliedExample.promptEn
                        : stage === 4
                          ? selectedTpl.adaptationDrill.newPromptEn
                          : stage === 6
                            ? selectedTpl.skill === "writing_task_1"
                              ? activeUnseenT1?.promptEn
                              : activeUnseenT2?.promptEn
                            : selectedTpl.adaptationDrill.newPromptEn}
                    </div>
                    {stage !== 6 && showVi && (
                      <div className="text-xs text-[var(--ink-secondary)]">
                        {stage === 3
                          ? selectedTpl.appliedExample.promptVi
                          : selectedTpl.adaptationDrill.newPromptVi}
                      </div>
                    )}
                    {stage === 6 && selectedTpl.skill === "writing_task_1" && activeUnseenT1 && (
                      <Task1Visual spec={activeUnseenT1.visualSpec} interactive />
                    )}
                  </div>

                  {(stage === 3 || stage === 4) && (
                    <div className="p-2.5 rounded border border-dashed border-[var(--border-strong)] text-xs space-y-1">
                      <div className="font-semibold">Khung hỗ trợ ({selectedTpl.levelLabelVi}):</div>
                      <div className="font-editorial">{renderTemplateWithSlots(selectedTpl.fullTemplateEn)}</div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label htmlFor="stage-template-group" className="font-semibold">
                      Khung bạn đang áp dụng:
                    </label>
                    <select
                      id="stage-template-group"
                      value={selectedCheckGroup || selectedTpl.groupKey}
                      onChange={(e) => setSelectedCheckGroup(e.target.value)}
                      className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                    >
                      {templates.map((t) => (
                        <option key={t.groupKey} value={t.groupKey}>
                          {t.groupTitleVi}
                        </option>
                      ))}
                    </select>
                  </div>

                  <textarea
                    rows={8}
                    value={essayInput}
                    onChange={(e) => setEssayInput(e.target.value)}
                    placeholder="Viết bài áp dụng tại đây..."
                    className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial text-sm leading-relaxed"
                  />

                  <Button
                    size="sm"
                    onClick={() =>
                      runStageChecker(
                        stage === 3
                          ? selectedTpl.appliedExample.promptEn
                          : stage === 6
                            ? (selectedTpl.skill === "writing_task_1"
                                ? activeUnseenT1?.promptEn
                                : activeUnseenT2?.promptEn) ?? selectedTpl.appliedExample.promptEn
                            : selectedTpl.adaptationDrill.newPromptEn,
                        stage === 6 && selectedTpl.skill === "writing_task_1"
                          ? activeUnseenT1?.visualSpec
                          : undefined,
                      )
                    }
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Kiểm tra sử dụng khung &amp; lưu kết quả</span>
                  </Button>

                  {checkReport && (
                    <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
                      <AlertBanner tone="info">{checkReport.semanticCheckDisclaimerVi}</AlertBanner>
                      {checkReport.ruleBasedErrors.length === 0 ? (
                        <AlertBanner tone="ok">
                          Không phát hiện lỗi sai khung hoặc lỗi tiếng Việt phổ biến ({checkReport.wordCount} từ).
                        </AlertBanner>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="font-bold text-[var(--semantic-error)]">
                            Ưu tiên {Math.min(3, checkReport.ruleBasedErrors.length)} lỗi cần sửa trước:
                          </div>
                          {(expandAllErrors
                            ? checkReport.ruleBasedErrors
                            : checkReport.ruleBasedErrors.slice(0, 3)
                          ).map((err) => (
                            <div
                              key={err.id}
                              className="p-3 rounded border-l-4 border-[var(--semantic-error)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1"
                            >
                              <div><strong>Câu bạn viết:</strong> <span className="text-[var(--semantic-error)]">{err.userSentence}</span></div>
                              <div><strong>Ý định của bạn:</strong> {err.intendedMeaningVi}</div>
                              <div><strong>Lỗi cụ thể:</strong> {err.specificErrorVi}</div>
                              <div><strong>Cách sửa:</strong> <span className="text-[var(--semantic-ok)] font-medium">{err.fixedSentenceEn}</span></div>
                              <div><strong>Nghĩa câu sửa:</strong> {err.fixedSentenceVi}</div>
                              <div><strong>Lý do:</strong> {err.reasonVi}</div>
                              <div><strong>Mẫu câu phù hợp hơn:</strong> <span className="font-editorial">{err.betterFrameEn}</span> ({err.betterFrameVi})</div>
                              <div className="p-1.5 rounded bg-[var(--bg-subtle)]">
                                <strong>Áp dụng sang chủ đề khác:</strong> <span className="font-editorial">{err.crossTopicExampleEn}</span> ({err.crossTopicExampleVi})
                              </div>
                            </div>
                          ))}
                          {checkReport.ruleBasedErrors.length > 3 && (
                            <button
                              type="button"
                              onClick={() => setExpandAllErrors((v) => !v)}
                              className="inline-flex items-center gap-1 text-[var(--accent-primary)] font-semibold cursor-pointer"
                            >
                              {expandAllErrors ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              <span>{expandAllErrors ? "Thu gọn" : `Xem thêm ${checkReport.ruleBasedErrors.length - 3} lỗi khác`}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* Memory Mode (5 / 10 / 15m FSRS) */}
      {subTab === "memory" && (
        <div className="space-y-3">
          <Card className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold">Phiên ôn nhẹ nhàng:</span>
              {([5, 10, 15] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMemMinutes(m);
                    loadMemoryQueue(m, memSkill);
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded border font-mono-num cursor-pointer ${
                    memMinutes === m
                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                      : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
                  }`}
                >
                  {m} phút
                </button>
              ))}
            </div>
            <select
              aria-label="Lọc kỹ năng Memory Mode"
              value={memSkill}
              onChange={(e) => {
                setMemSkill(e.target.value);
                loadMemoryQueue(memMinutes, e.target.value);
              }}
              className="min-h-[34px] px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              <option value="all">Tất cả kỹ năng</option>
              <option value="writing_task_1">Writing Task 1</option>
              <option value="writing_task_2">Writing Task 2</option>
              <option value="speaking_part_1">Speaking Part 1</option>
              <option value="speaking_part_2">Speaking Part 2</option>
              <option value="speaking_part_3">Speaking Part 3</option>
            </select>
          </Card>

          {currentDrill ? (
            <Card className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span className="font-mono-num text-[var(--accent-primary)] font-semibold">
                  Câu {memIdx + 1}/{memQueue.length} | {currentDrill.drillType} | {currentDrill.skill}
                </span>
                <span>Lên lịch qua FSRS-4.5</span>
              </div>
              <div className="font-semibold text-sm">{currentDrill.promptVi}</div>
              <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
                <div className="font-editorial text-sm">{currentDrill.stimulusEn}</div>
                {showVi && <div className="text-xs text-[var(--ink-secondary)]">{currentDrill.stimulusVi}</div>}
              </div>

              {currentDrill.options && currentDrill.options.length > 0 ? (
                <div className="flex flex-wrap gap-2 text-xs">
                  {currentDrill.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMemAnswer(opt)}
                      className={`min-h-[38px] px-3 py-1.5 rounded border text-left cursor-pointer ${
                        memAnswer === opt
                          ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                          : "bg-[var(--bg-canvas)] border-[var(--border-strong)]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  value={memAnswer}
                  onChange={(e) => setMemAnswer(e.target.value)}
                  placeholder="Gõ đáp án tiếng Anh hoặc từ khóa khung..."
                  className="w-full px-3 py-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                />
              )}

              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={submitMemoryDrill} disabled={!memAnswer.trim()}>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Kiểm tra &amp; lưu FSRS</span>
                </Button>
                {memIdx < memQueue.length - 1 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setMemIdx((i) => i + 1);
                      setMemAnswer("");
                      setMemFeedback(null);
                    }}
                  >
                    <span>Câu tiếp theo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>

              {memFeedback && (
                <AlertBanner tone={memFeedback.passed ? "ok" : "warn"}>
                  <div>
                    <strong>{memFeedback.passed ? "Chính xác." : `Gợi ý đáp án: ${memFeedback.accepted[0]}.`}</strong>{" "}
                    {memFeedback.explanationVi} (Ôn lại sau {memFeedback.scheduledDays} ngày).
                  </div>
                </AlertBanner>
              )}
            </Card>
          ) : (
            <AlertBanner tone="info">
              Không còn thẻ Memory Mode nào đến hạn cho phiên {memMinutes} phút. Bạn có thể chuyển sang luyện áp dụng 6 giai đoạn.
            </AlertBanner>
          )}
        </div>
      )}
    </div>
  );
}
