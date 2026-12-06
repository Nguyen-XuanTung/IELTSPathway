import { useEffect, useState } from "react";
import { Bookmark, Check, Edit3, Eye, EyeOff, Layers, Play, Sparkles } from "lucide-react";
import type { BilingualMode } from "@shared/schemas/bilingual";
import type { WritingTask1Item } from "@shared/schemas/content";
import { apiGet } from "../../lib/api";
import { BilingualTextBlock } from "../bilingual/BilingualEngine";
import { Task1Visual } from "../charts/Task1Visual";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import {
  renderTemplateWithSlots,
  STATUS_LABELS_VI,
  type ParagraphModel,
  type PlaybookItemStateRecord,
  type PlaybookTask1Sample,
  type PlaybookTask2Sample,
  type PlaybookTemplate,
  type Task1Banks,
  type UserTemplateItem,
} from "./playbookTypes";

export function WritingPlaybookSection({
  bilingualMode,
  beginnerSupport,
  statesMap,
  userTemplates,
  recommendedLevel,
  statusFilter,
  searchQuery,
  onSaveItemState,
  onEditTemplate,
  onEditUserTemplate,
  onStartPracticeTemplate,
}: {
  bilingualMode: BilingualMode;
  beginnerSupport: boolean;
  statesMap: Map<string, PlaybookItemStateRecord>;
  userTemplates: UserTemplateItem[];
  recommendedLevel: 1 | 2 | 3;
  statusFilter: string;
  searchQuery: string;
  onSaveItemState: (payload: {
    itemType: "template";
    itemId: string;
    skill: string;
    groupKey: string;
    status?: string;
    roleTag?: "none" | "default" | "fallback";
    isFavorite?: boolean;
  }) => Promise<void>;
  onEditTemplate: (tpl: PlaybookTemplate) => void;
  onEditUserTemplate: (ut: UserTemplateItem) => void;
  onStartPracticeTemplate: (tpl: PlaybookTemplate) => void;
}) {
  const [subTab, setSubTab] = useState<"task1" | "task2" | "paragraphs" | "builder" | "my_templates">("task2");
  const [wt1Templates, setWt1Templates] = useState<PlaybookTemplate[]>([]);
  const [wt2Templates, setWt2Templates] = useState<PlaybookTemplate[]>([]);
  const [wt1Banks, setWt1Banks] = useState<Task1Banks | null>(null);
  const [paraModels, setParaModels] = useState<ParagraphModel[]>([]);
  const [wt1Samples, setWt1Samples] = useState<PlaybookTask1Sample[]>([]);
  const [wt2Samples, setWt2Samples] = useState<PlaybookTask2Sample[]>([]);

  const [selectedGroup, setSelectedGroup] = useState<string>("");
  const [selectedLevel, setSelectedLevel] = useState<1 | 2 | 3>(recommendedLevel);
  const [showSampleEssay, setShowSampleEssay] = useState(false);

  // Paragraph Builder state
  const [paraModelIdx, setParaModelIdx] = useState(0);
  const [paraExIdx, setParaExIdx] = useState(0);
  const [paraViewMode, setParaViewMode] = useState<"full" | "vi_only" | "frame_only" | "cloze" | "compare">("full");
  const [paraClozeInput, setParaClozeInput] = useState("");
  const [paraRewriteInput, setParaRewriteInput] = useState("");

  // Task 1 10-step Interactive Template Builder state
  const [builderTask1Items, setBuilderTask1Items] = useState<WritingTask1Item[]>([]);
  const [builderChartType, setBuilderChartType] = useState("line");
  const [builderIdx, setBuilderIdx] = useState(0);
  const [builderSelectedFeatures, setBuilderSelectedFeatures] = useState<string[]>([]);
  const [builderOverview, setBuilderOverview] = useState("");
  const [builderIntro, setBuilderIntro] = useState("");
  const [builderBody1, setBuilderBody1] = useState("");
  const [builderBody2, setBuilderBody2] = useState("");
  const [builderCheckResult, setBuilderCheckResult] = useState<string[]>([]);
  const [builderShowRef, setBuilderShowRef] = useState(false);

  useEffect(() => {
    Promise.all([
      apiGet<PlaybookTemplate[]>("/api/playbook/pack/writing-task1-templates.json"),
      apiGet<PlaybookTemplate[]>("/api/playbook/pack/writing-task2-templates.json"),
      apiGet<Task1Banks>("/api/playbook/pack/writing-task1-banks.json"),
      apiGet<ParagraphModel[]>("/api/playbook/pack/paragraph-models.json"),
    ])
      .then(([t1, t2, b1, pm]) => {
        setWt1Templates(t1);
        setWt2Templates(t2);
        setWt1Banks(b1);
        setParaModels(pm);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (subTab === "task1" && wt1Samples.length === 0) {
      Promise.all([
        apiGet<PlaybookTask1Sample[]>("/api/playbook/pack/writing-task1-samples/batch-01.json"),
        apiGet<PlaybookTask1Sample[]>("/api/playbook/pack/writing-task1-samples/batch-02.json"),
      ])
        .then(([a, b]) => setWt1Samples([...a, ...b]))
        .catch(() => undefined);
    }
    if (subTab === "task2" && wt2Samples.length === 0) {
      Promise.all([
        apiGet<PlaybookTask2Sample[]>("/api/playbook/pack/writing-task2-samples/batch-01.json"),
        apiGet<PlaybookTask2Sample[]>("/api/playbook/pack/writing-task2-samples/batch-02.json"),
        apiGet<PlaybookTask2Sample[]>("/api/playbook/pack/writing-task2-samples/batch-03.json"),
        apiGet<PlaybookTask2Sample[]>("/api/playbook/pack/writing-task2-samples/batch-04.json"),
      ])
        .then((batches) => setWt2Samples(batches.flat()))
        .catch(() => undefined);
    }
    if (subTab === "builder" && builderTask1Items.length === 0) {
      apiGet<{ items: { id: string; chartType: string }[] }>(`/api/content/writing-task-1?chartType=${builderChartType}`)
        .then(async (res) => {
          const firstFew = res.items.slice(0, 6);
          const loaded = await Promise.all(
            firstFew.map((it) => apiGet<WritingTask1Item>(`/api/content/writing-task-1/${it.id}`)),
          );
          setBuilderTask1Items(loaded);
          setBuilderIdx(0);
        })
        .catch(() => undefined);
    }
  }, [subTab, wt1Samples.length, wt2Samples.length, builderTask1Items.length, builderChartType]);

  const activeTemplates = subTab === "task1" ? wt1Templates : wt2Templates;
  const groups = Array.from(
    new Map(activeTemplates.map((t) => [t.groupKey, { key: t.groupKey, titleVi: t.groupTitleVi }])).values(),
  );

  const filteredGroups = groups.filter((g) => {
    const tpls = activeTemplates.filter((t) => t.groupKey === g.key);
    if (searchQuery.trim()) {
      const ql = searchQuery.trim().toLowerCase();
      const match =
        g.titleVi.toLowerCase().includes(ql) ||
        g.key.toLowerCase().includes(ql) ||
        tpls.some((t) => t.fullTemplateEn.toLowerCase().includes(ql));
      if (!match) return false;
    }
    if (statusFilter !== "all") {
      const hasMatch = tpls.some((t) => {
        const st = statesMap.get(`template:${t.id}`);
        if (statusFilter === "favorite") return st?.isFavorite;
        return (st?.status ?? "unseen") === statusFilter;
      });
      if (!hasMatch) return false;
    }
    return true;
  });

  const currentGroupKey =
    filteredGroups.some((g) => g.key === selectedGroup) ? selectedGroup : filteredGroups[0]?.key ?? "";
  const activeTpl =
    activeTemplates.find((t) => t.groupKey === currentGroupKey && t.level === selectedLevel) ??
    activeTemplates.find((t) => t.groupKey === currentGroupKey && t.isRecommendedDefault) ??
    activeTemplates.find((t) => t.groupKey === currentGroupKey);

  const activeState = activeTpl ? statesMap.get(`template:${activeTpl.id}`) : undefined;
  const matchingWt1Samples = wt1Samples.filter((s) => s.groupKey === currentGroupKey);
  const matchingWt2Samples = wt2Samples.filter((s) => s.groupKey === currentGroupKey);
  const myWritingTemplates = userTemplates.filter(
    (u) => u.skill === "writing_task_1" || u.skill === "writing_task_2",
  );

  function loadBuilderByChartType(ct: string) {
    setBuilderChartType(ct);
    setBuilderTask1Items([]);
    setBuilderSelectedFeatures([]);
    setBuilderOverview("");
    setBuilderIntro("");
    setBuilderBody1("");
    setBuilderBody2("");
    setBuilderCheckResult([]);
    setBuilderShowRef(false);
  }

  function runBuilderCheck() {
    const issues: string[] = [];
    const combined = `${builderIntro}\n\n${builderOverview}\n\n${builderBody1}\n\n${builderBody2}`.trim();
    const wc = combined.split(/\s+/).filter(Boolean).length;
    if (wc < 150) issues.push(`Độ dài hiện tại mới đạt ${wc}/150 từ tối thiểu.`);
    if (!/\b(overall|in general|generally)\b/i.test(builderOverview)) {
      issues.push("Đoạn Overview nên bắt đầu rõ bằng 'Overall, ...'.");
    }
    if (/\d+%/.test(builderOverview)) {
      issues.push("Đoạn Overview không nên chứa số liệu % chi tiết; hãy để phần số liệu cho Body 1 và Body 2.");
    }
    if (/\[[^\]]+\]/.test(combined)) {
      issues.push("Vẫn còn dấu ngoặc vuông [slot] chưa thay bằng dữ liệu thật của biểu đồ.");
    }
    if (issues.length === 0) {
      issues.push("Cấu trúc 4 đoạn rõ ràng, đạt độ dài >= 150 từ và không phát hiện lỗi mẫu phổ biến.");
    }
    setBuilderCheckResult(issues);
  }

  const currentParaModel = paraModels[paraModelIdx];
  const currentParaExample = currentParaModel?.examples[paraExIdx];
  const currentBuilderItem = builderTask1Items[builderIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          { id: "task2", label: "Task 2 (11 dạng, 33 khung)" },
          { id: "task1", label: "Task 1 (12 dạng, 36 khung)" },
          { id: "paragraphs", label: "Paragraph Builder (5 mô hình)" },
          { id: "builder", label: "Task 1 Template Builder (10 bước)" },
          { id: "my_templates", label: `Khung riêng của tôi (${myWritingTemplates.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id as typeof subTab);
              setSelectedGroup("");
              setShowSampleEssay(false);
            }}
            className={`min-h-[38px] px-3 py-1.5 rounded-md border font-medium cursor-pointer ${
              subTab === t.id
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--ink-secondary)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(subTab === "task1" || subTab === "task2") && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-4 space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-muted)] px-1">
              Chọn dạng bài ({filteredGroups.length} nhóm)
            </div>
            <div className="space-y-1.5 max-h-[65vh] overflow-y-auto pr-1">
              {filteredGroups.map((g) => {
                const isSelected = g.key === currentGroupKey;
                const hasDefault = activeTemplates.some(
                  (t) => t.groupKey === g.key && statesMap.get(`template:${t.id}`)?.roleTag === "default",
                );
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => {
                      setSelectedGroup(g.key);
                      setShowSampleEssay(false);
                    }}
                    className={`w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--bg-surface)] shadow-sm"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{g.titleVi}</span>
                      {hasDefault && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--accent-primary)] font-medium">
                          Đã chọn mặc định
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            {activeTpl && (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                  <div>
                    <div className="text-xs font-mono-num text-[var(--accent-primary)]">
                      {activeTpl.groupTitleEn} | {activeTpl.levelLabelVi}
                    </div>
                    <h2 className="text-lg font-bold mt-0.5">{activeTpl.groupTitleVi}</h2>
                    <p className="text-xs text-[var(--ink-secondary)] mt-1">{activeTpl.explanationVi}</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {([1, 2, 3] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSelectedLevel(lvl)}
                        className={`min-h-[36px] px-2.5 py-1 rounded border font-medium cursor-pointer ${
                          selectedLevel === lvl
                            ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                            : "bg-[var(--bg-canvas)] border-[var(--border-strong)]"
                        }`}
                      >
                        {lvl === 1 ? "Cấp 1: Dễ nhớ" : lvl === 2 ? "Cấp 2: Mặc định" : "Cấp 3: Nâng cao"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick 1-tap state & 2-tap practice toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant={activeState?.roleTag === "default" ? "primary" : "secondary"}
                      onClick={() =>
                        onSaveItemState({
                          itemType: "template",
                          itemId: activeTpl.id,
                          skill: activeTpl.skill,
                          groupKey: activeTpl.groupKey,
                          roleTag: activeState?.roleTag === "default" ? "none" : "default",
                          status: activeState?.status ?? "learning",
                        })
                      }
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{activeState?.roleTag === "default" ? "Đang là khung mặc định" : "Lưu làm khung mặc định"}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        onSaveItemState({
                          itemType: "template",
                          itemId: activeTpl.id,
                          skill: activeTpl.skill,
                          groupKey: activeTpl.groupKey,
                          isFavorite: !activeState?.isFavorite,
                        })
                      }
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{activeState?.isFavorite ? "Đã thích" : "Yêu thích"}</span>
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => onEditTemplate(activeTpl)}>
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Tùy chỉnh khung riêng</span>
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Trạng thái học khung"
                      value={activeState?.status ?? "unseen"}
                      onChange={(e) =>
                        onSaveItemState({
                          itemType: "template",
                          itemId: activeTpl.id,
                          skill: activeTpl.skill,
                          groupKey: activeTpl.groupKey,
                          status: e.target.value,
                        })
                      }
                      className="min-h-[34px] px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs"
                    >
                      {Object.entries(STATUS_LABELS_VI).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <Button size="sm" onClick={() => onStartPracticeTemplate(activeTpl)}>
                      <Play className="w-3.5 h-3.5" />
                      <span>Luyện ngay</span>
                    </Button>
                  </div>
                </div>

                {/* Ordered Notebook Frame Sections */}
                <div className="space-y-2.5">
                  <div className="text-xs text-[var(--ink-muted)]">
                    Phần chữ thường là khung gợi ý; ô viền đứt <span className="px-1 border border-dashed border-[var(--accent-secondary)] text-[var(--accent-secondary)] rounded">[slot]</span> là vị trí cần thay bằng ý của đề bài.
                  </div>
                  {activeTpl.sections.map((sec, idx) => (
                    <div
                      key={sec.key}
                      className="p-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--accent-primary)]">
                          {idx + 1}. {sec.labelVi}
                        </span>
                        <span className="text-[var(--ink-muted)]">{sec.purposeVi}</span>
                      </div>
                      <div className="font-editorial text-sm sm:text-base leading-relaxed text-[var(--ink-primary)]">
                        {renderTemplateWithSlots(sec.templateEn)}
                      </div>
                      {bilingualMode !== "independent" && bilingualMode !== "exam" && (
                        <div className="text-xs sm:text-sm text-[var(--ink-secondary)] border-l-2 border-[var(--accent-primary)] pl-2.5">
                          {sec.translationVi}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* When to use / When NOT to use / Common Mistakes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1">
                    <div className="font-semibold text-[var(--semantic-ok)]">Khi nào nên dùng</div>
                    <p className="text-[var(--ink-secondary)] m-0">{activeTpl.whenToUseVi}</p>
                  </div>
                  <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1">
                    <div className="font-semibold text-[var(--semantic-error)]">Khi nào KHÔNG nên dùng</div>
                    <p className="text-[var(--ink-secondary)] m-0">{activeTpl.whenNotToUseVi}</p>
                  </div>
                </div>

                <div className="p-3 rounded bg-[var(--bg-subtle)] text-xs space-y-1.5">
                  <div className="font-semibold">Lỗi thường gặp & đề dễ gây nhầm khung:</div>
                  <ul className="list-disc pl-5 m-0 space-y-1 text-[var(--ink-secondary)]">
                    {activeTpl.commonMistakesVi.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                  <div className="pt-1 text-[var(--ink-primary)]">
                    <strong>Đề không phù hợp để kiểm chứng giới hạn khung:</strong>{" "}
                    <span className="font-editorial">{activeTpl.boundaryPromptTest.promptEn}</span>{" "}
                    ({activeTpl.boundaryPromptTest.whyUnsuitableVi})
                  </div>
                </div>

                {/* Applied Example + Bilingual Toggle */}
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">Ví dụ áp dụng thực tế & Bài mẫu tham khảo</span>
                    <Button variant="secondary" size="sm" onClick={() => setShowSampleEssay((s) => !s)}>
                      {showSampleEssay ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      <span>{showSampleEssay ? "Thu gọn ví dụ chi tiết" : "Mở ví dụ và bài mẫu dịch từng câu"}</span>
                    </Button>
                  </div>

                  {showSampleEssay && (
                    <div className="space-y-3 p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                      <BilingualTextBlock
                        en={activeTpl.appliedExample.promptEn}
                        vi={activeTpl.appliedExample.promptVi}
                        mode={bilingualMode}
                        beginnerSupport={beginnerSupport}
                        isSubmitted
                        enClassName="font-semibold text-sm"
                      />
                      <BilingualTextBlock
                        en={activeTpl.appliedExample.filledOutputEn}
                        vi={activeTpl.appliedExample.filledSentences.map((s) => s.vi).join(" ")}
                        sentences={activeTpl.appliedExample.filledSentences}
                        mode={bilingualMode}
                        beginnerSupport={beginnerSupport}
                        isSubmitted
                        enableSentenceToggle
                        contextLabel={activeTpl.id}
                        enClassName="font-editorial text-sm leading-relaxed"
                      />
                      <div className="text-xs text-[var(--ink-secondary)] p-2 rounded bg-[var(--bg-subtle)]">
                        <strong>Phân tích cách biến tấu:</strong> {activeTpl.appliedExample.analysisVi}
                      </div>

                      {subTab === "task1" && matchingWt1Samples.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                          <div className="text-xs font-semibold text-[var(--accent-primary)]">
                            Bài mẫu Task 1 bổ sung cho dạng này ({matchingWt1Samples.length}):
                          </div>
                          {matchingWt1Samples.map((sm) => (
                            <details key={sm.id} className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs">
                              <summary className="font-semibold cursor-pointer">
                                {sm.title} (Band tham khảo {sm.difficulty})
                              </summary>
                              <div className="mt-2 space-y-2">
                                <Task1Visual spec={sm.visualSpec} interactive={false} />
                                <BilingualTextBlock
                                  en={sm.essayEn}
                                  vi={sm.annotatedSentences.map((s) => s.vi).join(" ")}
                                  sentences={sm.annotatedSentences}
                                  mode={bilingualMode}
                                  isSubmitted
                                  enableSentenceToggle
                                  enClassName="font-editorial text-xs leading-relaxed whitespace-pre-line"
                                />
                              </div>
                            </details>
                          ))}
                        </div>
                      )}

                      {subTab === "task2" && matchingWt2Samples.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                          <div className="text-xs font-semibold text-[var(--accent-primary)]">
                            Bài mẫu Task 2 có chú thích từng câu ({matchingWt2Samples.length}):
                          </div>
                          {matchingWt2Samples.map((sm) => (
                            <details key={sm.id} className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs">
                              <summary className="font-semibold cursor-pointer">
                                {sm.title} ({sm.stanceTag})
                              </summary>
                              <div className="mt-2 space-y-2">
                                <div className="text-[var(--ink-secondary)]">
                                  <strong>Nhận diện & Lập trường:</strong> {sm.recognitionGuideVi} {sm.stanceGuideVi}
                                </div>
                                <BilingualTextBlock
                                  en={sm.essayEn}
                                  vi={sm.annotatedSentences.map((s) => s.vi).join(" ")}
                                  sentences={sm.annotatedSentences}
                                  mode={bilingualMode}
                                  isSubmitted
                                  enableSentenceToggle
                                  enClassName="font-editorial text-xs leading-relaxed whitespace-pre-line"
                                />
                              </div>
                            </details>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* Task 1 Introduction, Overview, Body & Grammar Contrast Banks */}
            {subTab === "task1" && wt1Banks && (
              <Card className="space-y-3 text-xs">
                <h3 className="text-base font-bold">Kho câu Task 1 & Phân biệt lỗi số liệu</h3>
                <details>
                  <summary className="font-semibold cursor-pointer text-[var(--accent-primary)]">
                    6 cặp dễ nhầm trong Task 1 (by/to, percentage/point, number/amount...)
                  </summary>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mt-2">
                    {wt1Banks.grammarContrasts.map((gc) => (
                      <div key={gc.id} className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
                        <div className="font-bold">{gc.pairTitle}</div>
                        <div className="text-[var(--ink-secondary)]">{gc.ruleVi}</div>
                        <div className="text-[var(--semantic-error)]">Sai: {gc.wrongEn}</div>
                        <div className="text-[var(--semantic-ok)]">Đúng: {gc.rightEn} ({gc.rightVi})</div>
                      </div>
                    ))}
                  </div>
                </details>
                <details>
                  <summary className="font-semibold cursor-pointer text-[var(--accent-primary)]">
                    Overview Bank ({wt1Banks.overviewBank.length} mẫu theo loại biểu đồ) &amp; Body Bank ({wt1Banks.bodyBank.length} nhóm diễn đạt)
                  </summary>
                  <div className="space-y-2 mt-2">
                    {wt1Banks.overviewBank.map((ov) => (
                      <div key={ov.id} className="p-2.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                        <div className="font-semibold">{ov.titleVi} ({ov.chartCategory})</div>
                        <div className="font-editorial">{ov.exampleEn}</div>
                        <div className="text-[var(--ink-secondary)]">{ov.exampleVi}</div>
                        <div className="text-[var(--ink-muted)]">Điều kiện: {ov.whenToUseVi}</div>
                      </div>
                    ))}
                  </div>
                </details>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Paragraph Builder (5 Models) */}
      {subTab === "paragraphs" && currentParaModel && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {paraModels.map((pm, idx) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => {
                  setParaModelIdx(idx);
                  setParaExIdx(0);
                  setParaClozeInput("");
                  setParaRewriteInput("");
                }}
                className={`min-h-[36px] px-3 py-1 rounded border cursor-pointer ${
                  paraModelIdx === idx
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                {pm.titleVi}
              </button>
            ))}
          </div>

          <Card className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">{currentParaModel.titleVi}</h2>
              <p className="text-xs text-[var(--ink-secondary)] mt-1">
                {currentParaModel.summaryVi} {currentParaModel.flexibilityNoteVi}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              {currentParaModel.steps.map((st, idx) => (
                <div key={st.key} className="p-2.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-1">
                  <div className="font-bold text-[var(--accent-primary)]">
                    {idx + 1}. {st.labelVi} ({st.labelEn})
                  </div>
                  <div className="text-[var(--ink-secondary)]">{st.guideVi}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <div className="flex flex-wrap gap-1.5 text-xs">
                {currentParaModel.examples.map((ex, idx) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setParaExIdx(idx)}
                    className={`px-2.5 py-1 rounded border cursor-pointer ${
                      paraExIdx === idx
                        ? "bg-[var(--accent-secondary)] text-white border-[var(--accent-secondary)]"
                        : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {ex.topicTitleVi}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1 text-xs">
                {[
                  { id: "full", label: "Toàn đoạn" },
                  { id: "vi_only", label: "Chỉ ý Việt" },
                  { id: "frame_only", label: "Chỉ khung Anh" },
                  { id: "cloze", label: "Ẩn từ tự điền" },
                  { id: "compare", label: "So sánh 2 cách viết" },
                ].map((vm) => (
                  <button
                    key={vm.id}
                    type="button"
                    onClick={() => setParaViewMode(vm.id as typeof paraViewMode)}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      paraViewMode === vm.id
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {vm.label}
                  </button>
                ))}
              </div>
            </div>

            {currentParaExample && (
              <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-3 text-sm">
                <div className="text-xs font-semibold text-[var(--ink-muted)]">
                  Ý tưởng cốt lõi: {currentParaExample.ideaSummaryVi}
                </div>
                {paraViewMode === "full" && (
                  <BilingualTextBlock
                    en={currentParaExample.paragraphEn}
                    vi={currentParaExample.sentences.map((s) => s.vi).join(" ")}
                    sentences={currentParaExample.sentences}
                    mode={bilingualMode}
                    beginnerSupport={beginnerSupport}
                    isSubmitted
                    enableSentenceToggle
                    enClassName="font-editorial text-sm leading-relaxed"
                  />
                )}
                {paraViewMode === "vi_only" && (
                  <div className="space-y-1.5 text-sm">
                    {currentParaExample.sentences.map((s, i) => (
                      <p key={i} className="m-0 text-[var(--ink-primary)]">
                        {i + 1}. {s.vi}
                      </p>
                    ))}
                  </div>
                )}
                {paraViewMode === "frame_only" && (
                  <div className="space-y-2 text-xs">
                    <div className="font-mono-num text-[var(--accent-primary)]">{currentParaExample.frameHintEn}</div>
                    <textarea
                      rows={4}
                      value={paraRewriteInput}
                      onChange={(e) => setParaRewriteInput(e.target.value)}
                      placeholder="Tự viết đoạn văn của bạn dựa trên sườn ý trên..."
                      className="w-full p-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] font-editorial text-sm"
                    />
                  </div>
                )}
                {paraViewMode === "cloze" && (
                  <div className="space-y-2 text-sm">
                    <div className="font-editorial p-2.5 rounded bg-[var(--bg-subtle)]">
                      {renderTemplateWithSlots(currentParaExample.clozeTextEn)}
                    </div>
                    <input
                      type="text"
                      value={paraClozeInput}
                      onChange={(e) => setParaClozeInput(e.target.value)}
                      placeholder="Điền các cụm còn thiếu (cách nhau dấu phẩy)..."
                      className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs"
                    />
                    <div className="text-xs text-[var(--ink-secondary)]">
                      Đáp án tham khảo: <strong>{currentParaExample.clozeAnswers.join(", ")}</strong>
                    </div>
                  </div>
                )}
                {paraViewMode === "compare" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
                      <div className="font-semibold">Cách viết 1 (Đầy đủ từng bước)</div>
                      <p className="font-editorial m-0">{currentParaExample.paragraphEn}</p>
                    </div>
                    <div className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
                      <div className="font-semibold">Cách viết 2 (Cô đọng linh hoạt)</div>
                      <p className="font-editorial m-0">{currentParaExample.alternativeRewriteEn}</p>
                      <p className="text-[var(--ink-secondary)] m-0">{currentParaExample.alternativeRewriteVi}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Task 1 10-Step Interactive Template Builder */}
      {subTab === "builder" && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">Task 1 Template Builder (10 bước trên biểu đồ thật)</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Tận dụng kho biểu đồ SVG hiện có để thực hành chọn đặc điểm, viết Overview, nhóm số liệu và kiểm tra lỗi.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {["line", "bar", "pie", "table", "mixed", "map", "process"].map((ct) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => loadBuilderByChartType(ct)}
                  className={`px-2.5 py-1 rounded border uppercase cursor-pointer ${
                    builderChartType === ct
                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                      : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
                  }`}
                >
                  {ct}
                </button>
              ))}
            </div>
          </div>

          {currentBuilderItem && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--accent-primary)]">
                    Bước 2-3: {currentBuilderItem.title}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setBuilderIdx((i) => (i + 1) % builderTask1Items.length)}
                  >
                    Đổi biểu đồ khác
                  </Button>
                </div>
                <p className="text-xs font-editorial p-2.5 rounded bg-[var(--bg-subtle)] m-0">
                  {currentBuilderItem.promptEn}
                </p>
                <Task1Visual spec={currentBuilderItem.visualSpec} interactive />
                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold">Bước 4: Chọn các đặc điểm chính bạn sẽ báo cáo</div>
                  {currentBuilderItem.keyFeaturesVi.map((kf) => {
                    const checked = builderSelectedFeatures.includes(kf);
                    return (
                      <label key={kf} className="flex items-start gap-2 cursor-pointer p-1.5 rounded bg-[var(--bg-canvas)]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setBuilderSelectedFeatures((p) =>
                              checked ? p.filter((x) => x !== kf) : [...p, kf],
                            )
                          }
                        />
                        <span>{kf}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-2.5 text-xs">
                <div className="font-semibold">Bước 5-8: Điền khung và viết bài hoàn chỉnh</div>
                <textarea
                  rows={2}
                  value={builderIntro}
                  onChange={(e) => setBuilderIntro(e.target.value)}
                  placeholder="Introduction: Paraphrase đề bài (không đổi đơn vị/phạm vi)..."
                  className="w-full p-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial text-sm"
                />
                <textarea
                  rows={2}
                  value={builderOverview}
                  onChange={(e) => setBuilderOverview(e.target.value)}
                  placeholder="Overview: Overall, ... (2 đặc điểm lớn, chưa đưa số liệu chi tiết)..."
                  className="w-full p-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial text-sm"
                />
                <textarea
                  rows={3}
                  value={builderBody1}
                  onChange={(e) => setBuilderBody1(e.target.value)}
                  placeholder={`Body 1 (${currentBuilderItem.outlineVi.body1})...`}
                  className="w-full p-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial text-sm"
                />
                <textarea
                  rows={3}
                  value={builderBody2}
                  onChange={(e) => setBuilderBody2(e.target.value)}
                  placeholder={`Body 2 (${currentBuilderItem.outlineVi.body2})...`}
                  className="w-full p-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={runBuilderCheck}>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Bước 9: Kiểm tra lỗi cấu trúc</span>
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setBuilderShowRef((v) => !v)}>
                    <Layers className="w-3.5 h-3.5" />
                    <span>{builderShowRef ? "Ẩn bài tham khảo" : "Bước 10: So sánh với bài tham khảo"}</span>
                  </Button>
                </div>
                {builderCheckResult.length > 0 && (
                  <AlertBanner tone="info">
                    <ul className="list-disc pl-4 m-0">
                      {builderCheckResult.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </AlertBanner>
                )}
                {builderShowRef && (
                  <div className="p-2.5 rounded bg-[var(--bg-subtle)] font-editorial text-xs whitespace-pre-line">
                    {currentBuilderItem.modelBand75En}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* User Custom Writing Templates */}
      {subTab === "my_templates" && (
        <div className="space-y-3">
          {myWritingTemplates.length === 0 ? (
            <AlertBanner tone="info">
              Bạn chưa tùy chỉnh khung Writing riêng nào. Hãy chọn một khung ở Task 1 hoặc Task 2 rồi bấm "Tùy chỉnh khung riêng".
            </AlertBanner>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myWritingTemplates.map((ut) => (
                <Card key={ut.id} className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[var(--accent-primary)] font-semibold">
                      {ut.skill} | {ut.groupKey} | v{ut.currentVersion} ({ut.roleTag})
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => onEditUserTemplate(ut)}>
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa / Khôi phục phiên bản</span>
                    </Button>
                  </div>
                  <h3 className="text-base font-bold">{ut.title}</h3>
                  <div className="space-y-1 text-[var(--ink-secondary)]">
                    {ut.sections.map((s) => (
                      <div key={s.key}>
                        <strong>{s.labelVi}:</strong> <span className="font-editorial">{s.templateEn}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
