import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BookMarked,
  Brain,
  CheckCircle2,
  FileText,
  Layers,
  LifeBuoy,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { apiGet, apiPost } from "../lib/api";
import { useAppContext } from "../context/AppContext";
import { BilingualModeBar } from "../components/bilingual/BilingualEngine";
import { AlertBanner, Button, Card } from "../components/ui/Primitives";
import { WritingPlaybookSection } from "../components/playbook/WritingPlaybookSection";
import { SpeakingPlaybookSection } from "../components/playbook/SpeakingPlaybookSection";
import { BanksPlaybookSection } from "../components/playbook/BanksPlaybookSection";
import { StoryBankSection } from "../components/playbook/StoryBankSection";
import { PracticeAndMemorySection } from "../components/playbook/PracticeAndMemorySection";
import { RescueAndQuickReviewSection } from "../components/playbook/RescueAndQuickReviewSection";
import { PersonalTemplateEditorModal } from "../components/playbook/PersonalTemplateEditorModal";
import {
  STATUS_LABELS_VI,
  type PlaybookIndexResponse,
  type PlaybookItemStateRecord,
  type PlaybookSectionKey,
  type PlaybookTemplate,
  type UserPersonalStoryItem,
  type UserTemplateItem,
} from "../components/playbook/playbookTypes";

const SECTION_TABS: Array<{
  id: PlaybookSectionKey;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "Tổng quan & Lộ trình", shortLabel: "Tổng quan", icon: BookMarked },
  { id: "writing", label: "Khung Writing (T1 & T2)", shortLabel: "Writing", icon: FileText },
  { id: "speaking", label: "Khung Speaking (P1, P2, P3)", shortLabel: "Speaking", icon: MessageSquare },
  { id: "banks", label: "Idea & Sentence Bank", shortLabel: "Ý & Câu", icon: Layers },
  { id: "stories", label: "Story Bank & Cue Mapper", shortLabel: "Câu chuyện", icon: Sparkles },
  { id: "practice", label: "Luyện nhớ & Biến tấu", shortLabel: "Luyện tập", icon: Brain },
  { id: "rescue", label: "Cứu nguy & Ôn trước thi", shortLabel: "Cứu nguy", icon: LifeBuoy },
];

function resolveInitialSection(paramSection?: string, querySection?: string | null): PlaybookSectionKey {
  const raw = (paramSection || querySection || "overview").toLowerCase();
  if (raw === "writing" || raw === "speaking" || raw === "banks" || raw === "stories" || raw === "practice" || raw === "rescue") {
    return raw;
  }
  return "overview";
}

export function MyPlaybookPage() {
  const { section: paramSection } = useParams<{ section?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();

  const [activeSection, setActiveSection] = useState<PlaybookSectionKey>(() =>
    resolveInitialSection(paramSection, searchParams.get("section")),
  );
  const [indexData, setIndexData] = useState<PlaybookIndexResponse | null>(null);
  const [userTemplates, setUserTemplates] = useState<UserTemplateItem[]>([]);
  const [userStories, setUserStories] = useState<UserPersonalStoryItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loadError, setLoadError] = useState("");

  // Personal Template Editor Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editBaseTpl, setEditBaseTpl] = useState<PlaybookTemplate | null>(null);
  const [editUserTpl, setEditUserTpl] = useState<UserTemplateItem | null>(null);

  // Deep-link into 6-stage practice from a template card
  const [practiceTpl, setPracticeTpl] = useState<PlaybookTemplate | null>(null);

  useEffect(() => {
    const next = resolveInitialSection(paramSection, searchParams.get("section"));
    setActiveSection(next);
  }, [paramSection, searchParams]);

  // Default to bilingual inside Playbook if the user has not explicitly changed mode
  useEffect(() => {
    const saved = localStorage.getItem("ielts_bilingual_mode");
    if (!saved && bilingualMode !== "bilingual") {
      setBilingualMode("bilingual");
    }
  }, [bilingualMode, setBilingualMode]);

  const loadAll = useCallback(async () => {
    try {
      const [idx, utRes, stRes] = await Promise.all([
        apiGet<PlaybookIndexResponse>("/api/playbook/index"),
        apiGet<{ items: UserTemplateItem[] }>("/api/playbook/user-templates"),
        apiGet<{ items: UserPersonalStoryItem[] }>("/api/playbook/personal-stories"),
      ]);
      setIndexData(idx);
      setUserTemplates(utRes.items ?? []);
      setUserStories(stRes.items ?? []);
      setLoadError("");
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Chưa tải được dữ liệu Playbook.");
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const statesMap = useMemo(() => {
    const map = new Map<string, PlaybookItemStateRecord>();
    for (const s of indexData?.states ?? []) {
      map.set(s.itemKey, s);
    }
    return map;
  }, [indexData]);

  async function saveItemState(payload: {
    itemType: "template" | "sentence" | "idea" | "story" | "cue_card" | "drill";
    itemId: string;
    skill: string;
    groupKey: string;
    status?: string;
    roleTag?: "none" | "default" | "fallback";
    isFavorite?: boolean;
    stageReached?: number;
  }) {
    await apiPost("/api/playbook/item-state", payload);
    const refreshed = await apiGet<PlaybookIndexResponse>("/api/playbook/index");
    setIndexData(refreshed);
  }

  function switchSection(id: PlaybookSectionKey) {
    setActiveSection(id);
    if (id === "overview") {
      setSearchParams({}, { replace: true });
      navigate("/playbook", { replace: true });
    } else {
      navigate(`/playbook/${id}`, { replace: true });
    }
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <AlertBanner tone="error" title="Không thể nạp My IELTS Playbook">
          {loadError}
        </AlertBanner>
        <Button onClick={loadAll}>Thử tải lại</Button>
      </div>
    );
  }

  if (!indexData) {
    return <div className="p-6 text-sm text-[var(--ink-secondary)]">Đang nạp bộ khung cá nhân của bạn...</div>;
  }

  const { index, guidance } = indexData;
  const recommendedWritingLevel = guidance.recommendedWritingLevel;
  const recommendedSpeakingLevel = guidance.recommendedSpeakingLevel;
  const canAdaptCount = indexData.states.filter((s) => s.status === "can_adapt").length;

  const filteredSummaries = index.templateSummaries.filter((t) => {
    const st = statesMap.get(`template:${t.id}`);
    if (statusFilter === "favorite" && !st?.isFavorite) return false;
    if (statusFilter !== "all" && statusFilter !== "favorite" && (st?.status ?? "unseen") !== statusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return t.groupTitleVi.toLowerCase().includes(q) || t.groupKey.toLowerCase().includes(q) || t.skill.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-5" data-testid="my-playbook-page">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">My IELTS Playbook | Bộ khung của tôi</h1>
            <span className="text-xs px-2 py-0.5 rounded bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] font-semibold">
              Công cụ hỗ trợ luyện đề
            </span>
          </div>
          <p className="text-sm text-[var(--ink-secondary)]">
            {index.counts.totalTemplates} khung cấu trúc 3 cấp độ, {index.counts.ideaBankArguments} luận điểm {index.counts.writingTopicsCount} chủ đề, {index.counts.personalStoriesCount} câu chuyện cá nhân linh hoạt và {index.counts.playbookDrillsCount} bài tập nhớ nhanh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditUserTpl(null);
              setEditBaseTpl(null);
              setEditorOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Tạo khung riêng</span>
          </Button>
          <Button size="sm" onClick={() => switchSection("practice")}>
            <Brain className="w-4 h-4" />
            <span>Ôn nhanh FSRS ({guidance.dueMemoryCount})</span>
          </Button>
        </div>
      </div>

      <AlertBanner tone="info" title="Nguyên tắc sư phạm IELTS trung thực">
        {index.methodologyNoticeVi}
      </AlertBanner>

      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
      />

      {/* Unified Section Navigation (6 structured notebooks + Overview, NOT 12 noisy main nav tabs) */}
      <div className="flex flex-wrap gap-1.5 pb-1" role="tablist" aria-label="Các nhóm trong My Playbook">
        {SECTION_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchSection(tab.id)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                active
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar for Overview/Templates */}
      {(activeSection === "overview" || activeSection === "writing") && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm dạng bài hoặc chủ đề (vd: map, outweigh, remote work)..."
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
            />
          </div>
          <select
            aria-label="Lọc trạng thái học Playbook"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[38px] px-3 py-1.5 text-xs rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="favorite">Mục yêu thích</option>
            {Object.entries(STATUS_LABELS_VI).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}

      {activeSection === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="space-y-2 border-[var(--accent-primary)]">
              <div className="text-xs font-semibold text-[var(--accent-primary)]">GỢI Ý CÁ NHÂN HÓA HÔM NAY</div>
              <div className="text-lg font-bold">
                Mức ưu tiên: Writing Cấp {recommendedWritingLevel} / Speaking Cấp {recommendedSpeakingLevel}
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">{guidance.reasonVi}</p>
              <div className="text-xs text-[var(--ink-secondary)] space-y-1 pt-1">
                {guidance.priorityGroups.slice(0, 3).map((pg, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                    <span>{pg.groupKey}: {pg.reasonVi}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">TIẾN ĐỘ SỔ TAY CÁ NHÂN</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded bg-[var(--bg-subtle)]">
                  <div className="font-mono-num text-lg font-bold">{guidance.rememberedTemplateCount}</div>
                  <div>Khung đã nhớ</div>
                </div>
                <div className="p-2 rounded bg-[var(--bg-subtle)]">
                  <div className="font-mono-num text-lg font-bold">{canAdaptCount}</div>
                  <div>Đã tự biến tấu được</div>
                </div>
                <div className="p-2 rounded bg-[var(--bg-subtle)]">
                  <div className="font-mono-num text-lg font-bold">{userTemplates.length}</div>
                  <div>Khung tự sửa</div>
                </div>
                <div className="p-2 rounded bg-[var(--bg-subtle)]">
                  <div className="font-mono-num text-lg font-bold">{userStories.length || index.counts.personalStoriesCount}</div>
                  <div>Câu chuyện Part 2</div>
                </div>
              </div>
            </Card>

            <Card className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">TRUY CẬP NHANH 1 CHẠM</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Button variant="secondary" size="sm" onClick={() => switchSection("writing")}>
                  Khung Writing ({index.counts.writingTemplatesTotal})
                </Button>
                <Button variant="secondary" size="sm" onClick={() => switchSection("speaking")}>
                  Khung Speaking ({index.counts.speakingTemplatesTotal})
                </Button>
                <Button variant="secondary" size="sm" onClick={() => switchSection("banks")}>
                  Idea Finder ({index.counts.ideaBankArguments})
                </Button>
                <Button variant="secondary" size="sm" onClick={() => switchSection("stories")}>
                  Cue Mapper ({index.counts.cueCardMappingsCount})
                </Button>
                <Button variant="secondary" size="sm" onClick={() => switchSection("practice")}>
                  Luyện 6 bước & FSRS
                </Button>
                <Button variant="secondary" size="sm" onClick={() => switchSection("rescue")}>
                  Emergency Kit & PDF
                </Button>
              </div>
            </Card>
          </div>

          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">
                Tổng hợp bộ khung mặc định và kết quả lọc ({filteredSummaries.length}/{index.templateSummaries.length})
              </h2>
              <Link to="/writing/task-2" className="text-xs text-[var(--accent-primary)] hover:underline">
                Mở phòng viết để áp dụng trực tiếp &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {filteredSummaries
                .filter((s) => (statusFilter === "all" && !searchQuery ? s.isRecommendedDefault : true))
                .slice(0, 24)
                .map((s) => {
                  const st = statesMap.get(`template:${s.id}`);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => switchSection(s.skill.startsWith("writing") ? "writing" : "speaking")}
                      className="text-left p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-[11px] uppercase text-[var(--accent-primary)]">
                          {s.skill.replace(/_/g, " ")} | L{s.level}
                        </span>
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          {STATUS_LABELS_VI[st?.status ?? "unseen"] ?? "Chưa học"}
                        </span>
                      </div>
                      <div className="font-semibold text-sm text-[var(--ink-primary)]">{s.groupTitleVi}</div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">{s.levelLabelVi}</div>
                    </button>
                  );
                })}
            </div>
          </Card>
        </div>
      )}

      {activeSection === "writing" && (
        <WritingPlaybookSection
          bilingualMode={bilingualMode}
          beginnerSupport={beginnerSupport}
          statesMap={statesMap}
          userTemplates={userTemplates}
          recommendedLevel={recommendedWritingLevel}
          statusFilter={statusFilter}
          searchQuery={searchQuery}
          onSaveItemState={saveItemState}
          onEditTemplate={(tpl) => {
            setEditUserTpl(null);
            setEditBaseTpl(tpl);
            setEditorOpen(true);
          }}
          onEditUserTemplate={(ut) => {
            setEditBaseTpl(null);
            setEditUserTpl(ut);
            setEditorOpen(true);
          }}
          onStartPracticeTemplate={(tpl) => {
            setPracticeTpl(tpl);
            switchSection("practice");
          }}
        />
      )}

      {activeSection === "speaking" && (
        <SpeakingPlaybookSection
          bilingualMode={bilingualMode}
          beginnerSupport={beginnerSupport}
          statesMap={statesMap}
          userTemplates={userTemplates}
          recommendedLevel={recommendedSpeakingLevel}
          onSaveItemState={saveItemState}
          onEditTemplate={(tpl) => {
            setEditUserTpl(null);
            setEditBaseTpl(tpl);
            setEditorOpen(true);
          }}
          onEditUserTemplate={(ut) => {
            setEditBaseTpl(null);
            setEditUserTpl(ut);
            setEditorOpen(true);
          }}
          onStartPracticeTemplate={(tpl) => {
            setPracticeTpl(tpl);
            switchSection("practice");
          }}
        />
      )}

      {activeSection === "banks" && (
        <BanksPlaybookSection
          bilingualMode={bilingualMode}
          masterIndex={index}
          statesMap={statesMap}
          onSaveItemState={saveItemState}
        />
      )}

      {activeSection === "stories" && (
        <StoryBankSection
          bilingualMode={bilingualMode}
          beginnerSupport={beginnerSupport}
          masterIndex={index}
          userStories={userStories}
          onRefreshStories={loadAll}
        />
      )}

      {activeSection === "practice" && (
        <PracticeAndMemorySection
          bilingualMode={bilingualMode}
          masterIndex={index}
          initialTemplate={practiceTpl}
          onSaveItemState={saveItemState}
        />
      )}

      {activeSection === "rescue" && <RescueAndQuickReviewSection />}

      <PersonalTemplateEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        baseTemplate={editBaseTpl}
        existingUserTemplate={editUserTpl}
        onSaved={loadAll}
      />
    </div>
  );
}
