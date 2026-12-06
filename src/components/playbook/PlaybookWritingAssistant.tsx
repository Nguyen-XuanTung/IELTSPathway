import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookMarked, CheckCircle2, ChevronDown, ChevronUp, Lightbulb, Lock, ShieldAlert } from "lucide-react";
import type { WritingTask1Item, WritingTask2Item } from "@shared/schemas/content";
import type { PromptAnalysisResult } from "@shared/domain/ideaFinder";
import { apiGet, apiPost } from "../../lib/api";
import { BilingualTextBlock } from "../bilingual/BilingualEngine";
import { useAppContext } from "../../context/AppContext";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import type {
  IdeaBankItem,
  PlaybookCheckReport,
  PlaybookTemplate,
  UserTemplateItem,
} from "./playbookTypes";

type WritingItem = WritingTask1Item | WritingTask2Item;

function detectGroupKeyForWritingItem(item: WritingItem): { groupKey: string; isDynamic: boolean } {
  const lower = item.promptEn.toLowerCase();
  if (item.skill === "writing_task_1") {
    const hasYears =
      /\b(19\d{2}|20\d{2})\b.*\b(19\d{2}|20\d{2})\b/.test(lower) ||
      /\b(between|from)\s+\d{4}\s+(and|to)\s+\d{4}\b/.test(lower);
    if (item.chartType === "map") {
      return {
        groupKey: hasYears || /\bbefore\b|\bafter\b|\bchanges\b/.test(lower) ? "multiple_maps" : "map_layout",
        isDynamic: hasYears,
      };
    }
    if (item.chartType === "process") {
      if (/\blife cycle\b|\bnatural\b|\bwater cycle\b/.test(lower)) return { groupKey: "natural_process", isDynamic: false };
      if (/\bmanufactur|\bproduc|\bfactory\b|\brecycl|\bcement\b|\bchocolate\b/.test(lower)) {
        return { groupKey: "manufacturing_process", isDynamic: false };
      }
      return { groupKey: "process_diagram", isDynamic: false };
    }
    if (item.chartType === "mixed") return { groupKey: "mixed_charts", isDynamic: hasYears };
    if (item.chartType === "line") return { groupKey: "line_graph", isDynamic: true };
    if (item.chartType === "bar") return { groupKey: "bar_chart", isDynamic: hasYears };
    if (item.chartType === "pie") return { groupKey: "pie_chart", isDynamic: hasYears };
    if (item.chartType === "table") return { groupKey: "table", isDynamic: hasYears };
    return { groupKey: hasYears ? "dynamic_charts" : "static_charts", isDynamic: hasYears };
  }

  const qt = item.questionType;
  if (qt === "agree_disagree" || qt === "opinion") {
    return { groupKey: lower.includes("to what extent") ? "to_what_extent" : "agree_or_disagree", isDynamic: false };
  }
  if (qt === "discuss_both_views") return { groupKey: "discuss_both_views", isDynamic: false };
  if (qt === "advantages_disadvantages") return { groupKey: "advantages_disadvantages", isDynamic: false };
  if (qt === "outweigh") return { groupKey: "outweigh", isDynamic: false };
  if (qt === "causes_effects") return { groupKey: "causes_solutions", isDynamic: false };
  if (qt === "problems_solutions") return { groupKey: "problems_solutions", isDynamic: false };
  if (qt === "positive_negative") return { groupKey: "positive_or_negative", isDynamic: false };
  if (qt === "two_part") return { groupKey: "two_part_questions", isDynamic: false };
  if (qt === "mixed_type") return { groupKey: "mixed_questions", isDynamic: false };
  return { groupKey: "direct_questions", isDynamic: false };
}

export function PlaybookWritingAssistant({
  item,
  mode,
  isSubmitted,
  outline,
  essayText,
  onUpdateOutline,
  onSwitchToIndependent,
}: {
  item: WritingItem;
  mode: "study" | "independent" | "exam";
  isSubmitted: boolean;
  outline: Record<string, string>;
  essayText: string;
  onUpdateOutline: (patch: Record<string, string>) => void;
  onSwitchToIndependent: () => void;
}) {
  const { bilingualMode, beginnerSupport } = useAppContext();
  const [open, setOpen] = useState(false);
  const [templates, setTemplates] = useState<PlaybookTemplate[]>([]);
  const [userTemplates, setUserTemplates] = useState<UserTemplateItem[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<1 | 2 | 3>(2);
  const [ideaResult, setIdeaResult] = useState<{ analysis: PromptAnalysisResult; detailedIdeas: IdeaBankItem[] } | null>(null);
  const [ideaLoading, setIdeaLoading] = useState(false);
  const [checkReport, setCheckReport] = useState<PlaybookCheckReport | null>(null);
  const [checkLoading, setCheckLoading] = useState(false);

  const isLocked = mode === "exam" && !isSubmitted;
  const detected = detectGroupKeyForWritingItem(item);

  useEffect(() => {
    if (isLocked || !open || templates.length > 0) return;
    const packFile = item.skill === "writing_task_1" ? "writing-task1-templates.json" : "writing-task2-templates.json";
    Promise.all([
      apiGet<PlaybookTemplate[]>(`/api/playbook/pack/${packFile}`),
      apiGet<{ items: UserTemplateItem[] }>("/api/playbook/user-templates"),
    ])
      .then(([tpls, utRes]) => {
        setTemplates(tpls);
        setUserTemplates(utRes.items ?? []);
      })
      .catch(() => undefined);
  }, [isLocked, open, item.skill, templates.length]);

  if (isLocked) {
    return (
      <div
        data-testid="playbook-writing-locked"
        className="p-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] flex items-center gap-2"
      >
        <Lock className="w-4 h-4 shrink-0 text-[var(--ink-muted)]" />
        <span>
          <strong>My Playbook đã khóa trong chế độ thi thử:</strong> Bộ khung, Idea Finder và bài mẫu sẽ mở lại sau khi bạn nộp bài.
        </span>
      </div>
    );
  }

  const customMatch = userTemplates.find(
    (u) => u.skill === item.skill && u.groupKey === detected.groupKey && (u.roleTag === "default" || u.level === selectedLevel),
  );
  const matchedTemplate =
    templates.find((t) => t.groupKey === detected.groupKey && t.level === selectedLevel) ??
    templates.find((t) => t.groupKey === detected.groupKey && t.isRecommendedDefault) ??
    templates[0] ??
    null;

  async function loadIdeasForPrompt() {
    setIdeaLoading(true);
    try {
      const res = await apiPost<{ analysis: PromptAnalysisResult; detailedIdeas: IdeaBankItem[] }>(
        "/api/playbook/idea-finder",
        { promptEn: item.promptEn },
      );
      setIdeaResult(res);
    } catch {
      setIdeaResult(null);
    } finally {
      setIdeaLoading(false);
    }
  }

  async function runUsageCheck() {
    if (!essayText.trim()) return;
    setCheckLoading(true);
    try {
      const res = await apiPost<{ report: PlaybookCheckReport }>("/api/playbook/check-usage", {
        taskType: item.skill,
        promptEn: item.promptEn,
        userText: essayText,
        selectedGroupKey: detected.groupKey,
        visualSpec: item.skill === "writing_task_1" ? item.visualSpec : undefined,
        taskId: item.id,
        templateId: customMatch?.id ?? matchedTemplate?.id,
        saveAttempt: false,
      });
      setCheckReport(res.report);
    } finally {
      setCheckLoading(false);
    }
  }

  function applyOutlineSkeleton() {
    const sections = customMatch?.sections ?? matchedTemplate?.sections ?? [];
    if (sections.length === 0) return;
    const introSec = sections[0];
    const secondSec = sections[1];
    const b1Sec = sections[2];
    const b2Sec = sections[3];
    onUpdateOutline({
      intro: outline.intro?.trim() ? outline.intro : introSec?.templateEn ?? "",
      overviewOrThesis: outline.overviewOrThesis?.trim() ? outline.overviewOrThesis : secondSec?.templateEn ?? "",
      body1: outline.body1?.trim() ? outline.body1 : b1Sec?.templateEn ?? "",
      body2: outline.body2?.trim() ? outline.body2 : b2Sec?.templateEn ?? "",
      _playbookSupport: "assisted",
      _playbookTemplateId: customMatch?.id ?? matchedTemplate?.id ?? "",
    });
  }

  function appendIdeaToOutline(field: "body1" | "body2", idea: IdeaBankItem) {
    const current = outline[field] ?? "";
    const snippet = `${idea.claimEn} -> ${idea.mechanismEn}`;
    onUpdateOutline({
      [field]: current.trim() ? `${current.trim()} | ${snippet}` : snippet,
      _playbookSupport: "assisted",
    });
  }

  return (
    <Card className="space-y-3 border-[var(--accent-primary)]/40" data-testid="playbook-writing-assistant">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-2 text-sm font-bold text-[var(--accent-primary)] cursor-pointer"
        >
          <BookMarked className="w-4 h-4" />
          <span>Dùng khung của tôi ({detected.groupKey})</span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {mode !== "independent" && (
            <Button variant="ghost" size="sm" onClick={onSwitchToIndependent}>
              Tự viết không nhìn khung
            </Button>
          )}
          <Link
            to="/playbook/writing"
            className="text-xs px-2.5 py-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
          >
            Mở Playbook đầy đủ
          </Link>
        </div>
      </div>

      {open && (
        <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {([1, 2, 3] as const).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setSelectedLevel(lv)}
                  className={`px-2.5 py-1 rounded border cursor-pointer ${
                    selectedLevel === lv
                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                      : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
                  }`}
                >
                  Cấp {lv} {lv === 2 ? "(Mặc định)" : ""}
                </button>
              ))}
            </div>
            <Button variant="secondary" size="sm" onClick={applyOutlineSkeleton} disabled={!matchedTemplate && !customMatch}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đưa khung gợi ý vào Dàn ý</span>
            </Button>
          </div>

          {customMatch && (
            <AlertBanner tone="info" title={`Đang dùng bản cá nhân hóa: ${customMatch.title}`}>
              {customMatch.personalNotesVi}
            </AlertBanner>
          )}

          {matchedTemplate && (
            <div className="space-y-2">
              <div className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
                <div className="font-semibold text-[var(--ink-primary)]">{matchedTemplate.groupTitleVi}</div>
                <p className="text-[var(--ink-secondary)]">{matchedTemplate.explanationVi}</p>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  <strong>Tránh dùng sai khi:</strong> {matchedTemplate.whenNotToUseVi}
                </div>
              </div>

              <div className="space-y-1.5">
                {(customMatch?.sections ?? matchedTemplate.sections).map((sec) => (
                  <div key={sec.key} className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1">
                    <div className="font-semibold text-[var(--accent-primary)]">{sec.labelVi}</div>
                    <BilingualTextBlock
                      en={sec.templateEn}
                      vi={sec.translationVi}
                      mode={bilingualMode}
                      beginnerSupport={beginnerSupport}
                      enClassName="font-editorial text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {item.skill === "writing_task_2" && (
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm">Tìm nhanh luận điểm từ Idea Bank</span>
                <Button variant="secondary" size="sm" onClick={loadIdeasForPrompt} disabled={ideaLoading}>
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>{ideaLoading ? "Đang tìm..." : "Gợi ý ý theo đề này"}</span>
                </Button>
              </div>
              {ideaResult && (
                <div className="space-y-2">
                  {ideaResult.analysis.honestFallbackNoticeVi && (
                    <AlertBanner tone="info">{ideaResult.analysis.honestFallbackNoticeVi}</AlertBanner>
                  )}
                  <div className="space-y-1.5">
                    {ideaResult.detailedIdeas.slice(0, 4).map((idea) => (
                      <div key={idea.id} className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1">
                        <div className="font-semibold">
                          [{idea.stance.toUpperCase()}] {idea.claimVi}
                        </div>
                        <div className="font-editorial text-[var(--ink-secondary)]">{idea.claimEn}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">Cơ chế: {idea.mechanismVi}</div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <Button variant="ghost" size="sm" onClick={() => appendIdeaToOutline("body1", idea)}>
                            + Thêm vào Body 1
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => appendIdeaToOutline("body2", idea)}>
                            + Thêm vào Body 2
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">Kiểm tra lạc đề hoặc dùng nhầm khung trước khi nộp</span>
              <Button variant="secondary" size="sm" onClick={runUsageCheck} disabled={checkLoading || !essayText.trim()}>
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{checkLoading ? "Đang kiểm tra..." : "Kiểm tra dùng khung"}</span>
              </Button>
            </div>
            {checkReport && (
              <div className="p-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] space-y-2">
                {checkReport.warningsVi.map((w, i) => (
                  <div key={i} className="text-[var(--semantic-warn)] font-medium">
                    - {w}
                  </div>
                ))}
                {checkReport.ruleBasedErrors.slice(0, 3).map((err) => (
                  <div key={err.id} className="p-2 rounded bg-[var(--bg-subtle)] space-y-1">
                    <div className="font-semibold text-[var(--semantic-error)]">{err.specificErrorVi}</div>
                    <div><strong>Sửa gợi ý:</strong> {err.fixedSentenceEn} ({err.fixedSentenceVi})</div>
                    <div><strong>Khung tốt hơn:</strong> {err.betterFrameEn}</div>
                  </div>
                ))}
                {checkReport.ruleBasedErrors.length === 0 && checkReport.warningsVi.length === 0 && (
                  <div className="text-[var(--semantic-ok)] font-medium">
                    Không phát hiện lỗi dùng nhầm khung hay dấu giữ chỗ [SLOT] chưa điền.
                  </div>
                )}
                <div className="text-[11px] text-[var(--ink-muted)]">{checkReport.semanticCheckDisclaimerVi}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
