import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Bookmark, Check, Lightbulb, Search } from "lucide-react";
import type { BilingualMode } from "@shared/schemas/bilingual";
import type { PromptAnalysisResult } from "@shared/domain/ideaFinder";
import { apiGet, apiPost } from "../../lib/api";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import type {
  IdeaBankItem,
  PlaybookItemStateRecord,
  PlaybookMasterIndex,
  SentenceBankItem,
} from "./playbookTypes";

const SENTENCE_CATEGORIES: Array<{ id: string; labelVi: string }> = [
  { id: "all", labelVi: "Tất cả 19 nhóm" },
  { id: "introducing_opinion", labelVi: "Nêu quan điểm" },
  { id: "expressing_agreement", labelVi: "Đồng ý" },
  { id: "expressing_disagreement", labelVi: "Không đồng ý" },
  { id: "explaining_reasons", labelVi: "Giải thích lý do" },
  { id: "giving_examples", labelVi: "Đưa ví dụ" },
  { id: "expressing_consequences", labelVi: "Nêu hệ quả" },
  { id: "comparing", labelVi: "So sánh" },
  { id: "contrasting", labelVi: "Đối lập" },
  { id: "conceding", labelVi: "Nhượng bộ" },
  { id: "suggesting_solutions", labelVi: "Đề xuất giải pháp" },
  { id: "expressing_uncertainty", labelVi: "Giảm độ tuyệt đối" },
  { id: "describing_changes", labelVi: "Mô tả biến động" },
  { id: "describing_processes", labelVi: "Mô tả quy trình" },
  { id: "describing_experiences", labelVi: "Kể trải nghiệm" },
  { id: "expressing_preferences", labelVi: "Nêu sở thích/lựa chọn" },
  { id: "describing_feelings", labelVi: "Diễn tả cảm xúc" },
  { id: "making_predictions", labelVi: "Dự đoán tương lai" },
  { id: "paraphrasing", labelVi: "Diễn đạt lại / vòng" },
  { id: "concluding", labelVi: "Kết luận" },
];

export function BanksPlaybookSection({
  bilingualMode,
  masterIndex,
  statesMap,
  onSaveItemState,
}: {
  bilingualMode: BilingualMode;
  masterIndex: PlaybookMasterIndex;
  statesMap: Map<string, PlaybookItemStateRecord>;
  onSaveItemState: (payload: {
    itemType: "idea" | "sentence";
    itemId: string;
    skill: string;
    groupKey: string;
    status?: string;
    isFavorite?: boolean;
  }) => Promise<void>;
}) {
  const navigate = useNavigate();
  const [subTab, setSubTab] = useState<"finder" | "ideas" | "sentences">("finder");

  // Idea Finder state
  const [finderPrompt, setFinderPrompt] = useState(
    "Some companies allow employees to work from home several days a week. Do the advantages outweigh the disadvantages?",
  );
  const [finderLoading, setFinderLoading] = useState(false);
  const [finderResult, setFinderResult] = useState<{
    analysis: PromptAnalysisResult;
    detailedIdeas: IdeaBankItem[];
  } | null>(null);
  const [pickedIdeaIds, setPickedIdeaIds] = useState<string[]>([]);
  const [finderStance, setFinderStance] = useState("Đồng ý phần lớn / Lợi ích vượt trội");
  const [finderThesis, setFinderThesis] = useState(
    "Although remote work requires self-discipline, its savings in commuting time and daily focus outweigh the drawbacks.",
  );
  const [generatedOutline, setGeneratedOutline] = useState<{
    intro: string;
    overviewOrThesis: string;
    body1: string;
    body2: string;
    conclusion: string;
    vietnameseGuide: string[];
  } | null>(null);

  // Idea Bank browser state
  const [ideaBatchIdx, setIdeaBatchIdx] = useState(0);
  const [ideaItems, setIdeaItems] = useState<IdeaBankItem[]>([]);
  const [ideaTopicFilter, setIdeaTopicFilter] = useState("all");
  const [ideaQuery, setIdeaQuery] = useState("");

  // Sentence Bank browser state
  const [sentBatchIdx, setSentBatchIdx] = useState(0);
  const [sentItems, setSentItems] = useState<SentenceBankItem[]>([]);
  const [sentCatFilter, setSentCatFilter] = useState("all");
  const [sentRegFilter, setSentRegFilter] = useState<"all" | "academic_writing" | "spoken_natural" | "both">("all");
  const [sentQuery, setSentQuery] = useState("");

  useEffect(() => {
    if (subTab === "ideas") {
      const rel = masterIndex.ideaBatches[ideaBatchIdx];
      if (!rel) return;
      apiGet<IdeaBankItem[]>(`/api/playbook/pack/${rel}`)
        .then(setIdeaItems)
        .catch(() => setIdeaItems([]));
    }
  }, [subTab, ideaBatchIdx, masterIndex.ideaBatches]);

  useEffect(() => {
    if (subTab === "sentences") {
      const rel = masterIndex.sentenceBatches[sentBatchIdx];
      if (!rel) return;
      apiGet<SentenceBankItem[]>(`/api/playbook/pack/${rel}`)
        .then(setSentItems)
        .catch(() => setSentItems([]));
    }
  }, [subTab, sentBatchIdx, masterIndex.sentenceBatches]);

  async function runIdeaFinder() {
    if (!finderPrompt.trim()) return;
    setFinderLoading(true);
    setGeneratedOutline(null);
    try {
      const res = await apiPost<{ analysis: PromptAnalysisResult; detailedIdeas: IdeaBankItem[] }>(
        "/api/playbook/idea-finder",
        { promptEn: finderPrompt },
      );
      setFinderResult(res);
      setPickedIdeaIds(res.detailedIdeas.slice(0, 2).map((i) => i.id));
    } finally {
      setFinderLoading(false);
    }
  }

  async function buildOutline() {
    if (!finderResult) return;
    const res = await apiPost<{ outline: typeof generatedOutline }>("/api/playbook/outline-builder", {
      promptEn: finderResult.analysis.promptEn,
      stanceLabelVi: finderStance,
      thesisEn: finderThesis,
      ideaIds: pickedIdeaIds,
    });
    setGeneratedOutline(res.outline);
  }

  const visibleIdeas = ideaItems.filter((it) => {
    if (ideaTopicFilter !== "all" && it.topicKey !== ideaTopicFilter) return false;
    if (ideaQuery.trim()) {
      const q = ideaQuery.trim().toLowerCase();
      return (
        it.claimVi.toLowerCase().includes(q) ||
        it.claimEn.toLowerCase().includes(q) ||
        it.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const visibleSentences = sentItems.filter((it) => {
    if (sentCatFilter !== "all" && it.category !== sentCatFilter) return false;
    if (sentRegFilter !== "all" && it.register !== sentRegFilter) return false;
    if (sentQuery.trim()) {
      const q = sentQuery.trim().toLowerCase();
      return (
        it.patternEn.toLowerCase().includes(q) ||
        it.meaningVi.toLowerCase().includes(q) ||
        it.exampleEn.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const showVi = bilingualMode !== "independent" && bilingualMode !== "exam";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          { id: "finder", label: "Idea Finder khi bí ý tưởng" },
          { id: "ideas", label: `My Idea Bank (${masterIndex.counts.writingTopicsCount} chủ đề, ${masterIndex.counts.ideaBankArguments} ý)` },
          { id: "sentences", label: `My Sentence Bank (${masterIndex.counts.sentenceBankEntries} mẫu câu)` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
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

      {/* Idea Finder */}
      {subTab === "finder" && (
        <Card className="space-y-4">
          <div className="space-y-2">
            <h2 className="text-lg font-bold">Idea Finder: Phân tích đề &amp; chọn luận điểm nhanh</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Dán đề Writing Task 2 bất kỳ để nhận diện dạng đề, từ khóa, góc nhìn gợi ý và tìm luận điểm kiểm định trong Idea Bank (không cần API trả phí).
            </p>
            <textarea
              rows={3}
              value={finderPrompt}
              onChange={(e) => setFinderPrompt(e.target.value)}
              placeholder="Nhập đề bài tiếng Anh..."
              className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={runIdeaFinder} disabled={finderLoading}>
                <Search className="w-4 h-4" />
                <span>{finderLoading ? "Đang tìm ý..." : "Phân tích đề & Tìm ý tưởng"}</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setFinderPrompt(
                    "In many cities, traffic congestion is getting worse. Why is this happening and what measures can governments take to solve it?",
                  )
                }
              >
                Thử đề Causes &amp; Solutions
              </Button>
            </div>
          </div>

          {finderResult && (
            <div className="space-y-4 pt-3 border-t border-[var(--border-subtle)]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
                  <div>
                    <strong>Dạng đề nhận diện:</strong>{" "}
                    <span className="font-mono-num text-[var(--accent-primary)] font-bold">
                      {finderResult.analysis.detectedQuestionType}
                    </span>{" "}
                    (độ tin cậy: {finderResult.analysis.confidence})
                  </div>
                  <div>
                    <strong>Số yêu cầu cần trả lời:</strong> {finderResult.analysis.requirementCount}
                  </div>
                  <ul className="list-disc pl-4 m-0 text-[var(--ink-secondary)]">
                    {finderResult.analysis.requiredPartsVi.map((rp) => (
                      <li key={rp}>{rp}</li>
                    ))}
                  </ul>
                  <div>
                    <strong>Từ khóa:</strong> {finderResult.analysis.keywords.join(", ") || "Chưa tách được từ khóa rõ"}
                  </div>
                </div>

                <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
                  <div className="font-semibold text-[var(--accent-primary)]">5 góc nhìn gợi mở ý tưởng:</div>
                  <ul className="list-disc pl-4 m-0 space-y-0.5 text-[var(--ink-secondary)]">
                    {finderResult.analysis.suggestedAngles.map((ag) => (
                      <li key={ag.angle}>
                        <strong>{ag.labelVi}:</strong> {ag.reasonVi}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {finderResult.analysis.honestFallbackNoticeVi && (
                <AlertBanner tone="warn">{finderResult.analysis.honestFallbackNoticeVi}</AlertBanner>
              )}

              {finderResult.detailedIdeas.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-sm font-semibold">
                    Luận điểm khớp từ Idea Bank (tick chọn 2 ý để tạo dàn bài):
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                    {finderResult.detailedIdeas.map((idea) => {
                      const picked = pickedIdeaIds.includes(idea.id);
                      return (
                        <label
                          key={idea.id}
                          className={`p-3 rounded border cursor-pointer space-y-1 block ${
                            picked
                              ? "border-[var(--accent-primary)] bg-[var(--bg-subtle)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-[var(--accent-primary)]">
                              <input
                                type="checkbox"
                                checked={picked}
                                onChange={() =>
                                  setPickedIdeaIds((prev) =>
                                    picked ? prev.filter((x) => x !== idea.id) : [...prev, idea.id],
                                  )
                                }
                                className="mr-1.5"
                              />
                              [{idea.stance}] {idea.claimVi}
                            </span>
                          </div>
                          <div className="font-editorial text-sm">{idea.claimEn}</div>
                          <div className="text-[var(--ink-secondary)]">
                            <strong>Cơ chế:</strong> {idea.mechanismEn}
                            {showVi && ` (${idea.mechanismVi})`}
                          </div>
                          <div className="text-[var(--ink-muted)]">
                            <strong>Ví dụ:</strong> {idea.exampleEn}
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-2">
                    <input
                      type="text"
                      value={finderStance}
                      onChange={(e) => setFinderStance(e.target.value)}
                      placeholder="Lập trường bạn chọn..."
                      className="px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                    />
                    <input
                      type="text"
                      value={finderThesis}
                      onChange={(e) => setFinderThesis(e.target.value)}
                      placeholder="Câu Thesis tiếng Anh dự kiến..."
                      className="px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={buildOutline}>
                      <Lightbulb className="w-4 h-4" />
                      <span>Tạo dàn bài từ những ý đã chọn</span>
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => navigate("/writing/task-2")}>
                      <span>Mở danh sách đề Writing Task 2</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}

              {generatedOutline && (
                <div className="p-3 rounded border border-[var(--accent-primary)] bg-[var(--bg-subtle)] space-y-1.5 text-xs">
                  <div className="font-bold text-sm text-[var(--accent-primary)]">Dàn bài gợi ý từ các ý đã chọn</div>
                  <div><strong>Intro:</strong> <span className="font-editorial">{generatedOutline.intro}</span></div>
                  <div><strong>Thesis:</strong> <span className="font-editorial">{generatedOutline.overviewOrThesis}</span></div>
                  <div><strong>Body 1:</strong> <span className="font-editorial">{generatedOutline.body1}</span></div>
                  <div><strong>Body 2:</strong> <span className="font-editorial">{generatedOutline.body2}</span></div>
                  <div><strong>Conclusion:</strong> {generatedOutline.conclusion}</div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Idea Bank Browser */}
      {subTab === "ideas" && (
        <div className="space-y-3">
          <Card className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Chọn lô chủ đề Idea Bank"
              value={ideaBatchIdx}
              onChange={(e) => {
                setIdeaBatchIdx(Number(e.target.value));
                setIdeaTopicFilter("all");
              }}
              className="min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              {masterIndex.ideaBatches.map((b, i) => (
                <option key={b} value={i}>
                  Lô ý tưởng {i + 1}/{masterIndex.ideaBatches.length}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo chủ đề"
              value={ideaTopicFilter}
              onChange={(e) => setIdeaTopicFilter(e.target.value)}
              className="min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              <option value="all">Tất cả chủ đề trong lô ({ideaItems.length} ý)</option>
              {Array.from(new Map(ideaItems.map((it) => [it.topicKey, it.topicTitleVi])).entries()).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={ideaQuery}
              onChange={(e) => setIdeaQuery(e.target.value)}
              placeholder="Lọc theo từ khóa..."
              className="flex-1 min-w-[180px] min-h-[38px] px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleIdeas.slice(0, 30).map((idea) => {
              const st = statesMap.get(`idea:${idea.id}`);
              return (
                <Card key={idea.id} className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[var(--accent-primary)] font-semibold">
                      {idea.topicTitleVi} | {idea.stance}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveItemState({
                          itemType: "idea",
                          itemId: idea.id,
                          skill: "writing_task_2",
                          groupKey: idea.topicKey,
                          isFavorite: !st?.isFavorite,
                          status: "learning",
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-subtle)] cursor-pointer"
                    >
                      <Bookmark className="w-3 h-3" />
                      <span>{st?.isFavorite ? "Đã lưu" : "Lưu ý"}</span>
                    </button>
                  </div>
                  <div className="font-semibold text-sm">{idea.claimVi}</div>
                  <div className="font-editorial text-sm text-[var(--ink-primary)]">{idea.claimEn}</div>
                  <div className="text-[var(--ink-secondary)]">
                    <strong>Cơ chế:</strong> {idea.mechanismEn}
                    {showVi && ` -> ${idea.mechanismVi}`}
                  </div>
                  <div className="text-[var(--ink-secondary)]">
                    <strong>Ví dụ ({idea.exampleKind === "hypothetical" ? "giả định" : "quan sát"}):</strong> {idea.exampleEn}
                    {showVi && ` -> ${idea.exampleVi}`}
                  </div>
                  <div className="text-[var(--ink-muted)]">
                    <strong>Collocations:</strong> {idea.collocations.map((c) => `${c.en} (${c.vi})`).join(" | ")}
                  </div>
                  <div className="text-[var(--semantic-warn)]">
                    <strong>Không nên dùng khi:</strong> {idea.whenNotToUseVi}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Sentence Bank Browser */}
      {subTab === "sentences" && (
        <div className="space-y-3">
          <Card className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Chọn lô mẫu câu"
              value={sentBatchIdx}
              onChange={(e) => setSentBatchIdx(Number(e.target.value))}
              className="min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              {masterIndex.sentenceBatches.map((b, i) => (
                <option key={b} value={i}>
                  Lô mẫu câu {i + 1}/{masterIndex.sentenceBatches.length}
                </option>
              ))}
            </select>
            <select
              aria-label="Nhóm chức năng mẫu câu"
              value={sentCatFilter}
              onChange={(e) => setSentCatFilter(e.target.value)}
              className="min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              {SENTENCE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.labelVi}
                </option>
              ))}
            </select>
            <select
              aria-label="Văn phong sử dụng"
              value={sentRegFilter}
              onChange={(e) => setSentRegFilter(e.target.value as typeof sentRegFilter)}
              className="min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              <option value="all">Mọi văn phong</option>
              <option value="academic_writing">Văn viết học thuật (Writing)</option>
              <option value="spoken_natural">Văn nói tự nhiên (Speaking)</option>
              <option value="both">Dùng chung cả hai</option>
            </select>
            <input
              type="search"
              value={sentQuery}
              onChange={(e) => setSentQuery(e.target.value)}
              placeholder="Tìm mẫu câu..."
              className="flex-1 min-w-[180px] min-h-[38px] px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleSentences.slice(0, 30).map((sb) => {
              const st = statesMap.get(`sentence:${sb.id}`);
              return (
                <Card key={sb.id} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[var(--accent-primary)] font-semibold">
                      {sb.categoryLabelVi} |{" "}
                      {sb.register === "academic_writing"
                        ? "Writing học thuật"
                        : sb.register === "spoken_natural"
                          ? "Speaking tự nhiên"
                          : "Cả Writing & Speaking"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveItemState({
                          itemType: "sentence",
                          itemId: sb.id,
                          skill: sb.register === "spoken_natural" ? "speaking_part_3" : "writing_task_2",
                          groupKey: sb.category,
                          isFavorite: !st?.isFavorite,
                          status: "learning",
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>{st?.isFavorite ? "Đã ghim" : "Ghim"}</span>
                    </button>
                  </div>
                  <div className="font-editorial text-sm sm:text-base font-semibold">{sb.patternEn}</div>
                  {showVi && <div className="text-[var(--ink-secondary)]">{sb.meaningVi}</div>}
                  <div className="p-2 rounded bg-[var(--bg-subtle)] space-y-0.5">
                    <div className="font-editorial">{sb.exampleEn}</div>
                    {showVi && <div className="text-[var(--ink-secondary)]">{sb.exampleVi}</div>}
                  </div>
                  <div className="text-[var(--ink-muted)]">
                    <strong>Đơn giản hơn:</strong> {sb.simplerAlternativeEn} | <strong>Tránh nhầm:</strong> {sb.commonMistakeVi}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
