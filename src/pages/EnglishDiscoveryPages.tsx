import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Download,
  Filter,
  Globe2,
  Lightbulb,
  Mic,
  PlayCircle,
  Shuffle,
  Sparkles,
} from "lucide-react";
import type {
  CefrBandEstimate,
  ContextualPhraseEntry,
  DiscoveryCatalogSummary,
  DiscoveryStory,
  DiscoveryVideo,
  DiscoveryVisualAsset,
  KnowledgeArticle,
  MeaningExerciseItem,
  RetellDiscussItem,
  SerialStory,
  ShadowingDrillItem,
} from "@shared/schemas/discovery";
import {
  fetchAllPacksForKind,
  fetchDiscoveryBootstrap,
  fetchDiscoveryPack,
  fetchDiscoveryVisualsMap,
  patchDiscoveryProfile,
  updateDiscoveryState,
  type DiscoveryBootstrapResponse,
  type DiscoveryFullState,
} from "../lib/discovery";
import { loadOfflineDiscoveryItem, saveDiscoveryItemOffline } from "../lib/offlineDiscovery";
import { AlertBanner, Button, Card } from "../components/ui/Primitives";
import { DiscoveryVisualSvg } from "../components/discovery/DiscoveryVisualSvg";
import { MeaningExercisesView } from "../components/discovery/MeaningExercisesView";
import { RetellDiscussView } from "../components/discovery/RetellDiscussView";
import { ShadowingStudioView } from "../components/discovery/ShadowingStudioView";
import { StoryReaderView } from "../components/discovery/StoryReaderView";
import { ThinkInEnglishBlock } from "../components/discovery/ThinkInEnglishBlock";
import { VocabularyInContextView } from "../components/discovery/VocabularyInContextView";
import { YouTubeStudyPlayer } from "../components/discovery/YouTubeStudyPlayer";

const CEFR_LABELS: Record<string, string> = {
  all: "Tất cả cấp độ",
  foundation: "Foundation (nền tảng)",
  developing: "Developing (cơ bản)",
  independent: "Independent (trung cấp)",
  advanced: "Advanced (nâng cao)",
};

export function EnglishDiscoveryPages({
  viewMode,
}: {
  viewMode:
    | "hub"
    | "videos"
    | "video_detail"
    | "stories"
    | "story_detail"
    | "serials"
    | "serial_detail"
    | "world"
    | "world_detail"
    | "what_if"
    | "what_if_detail"
    | "think"
    | "shadowing"
    | "retell"
    | "phrases"
    | "exercises"
    | "collections";
}) {
  const params = useParams();
  const navigate = useNavigate();

  const [boot, setBoot] = useState<DiscoveryBootstrapResponse | null>(null);
  const [visualMap, setVisualMap] = useState<Map<string, DiscoveryVisualAsset>>(() => new Map());
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Library filter & controlled pagination (zero infinite scroll)
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "unseen" | "completed" | "saved">("all");
  const [topicFilter, setTopicFilter] = useState<string>("all");
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [compactList, setCompactList] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(12);

  // Lazy-loaded detail / specialized studio state
  const [activeVideo, setActiveVideo] = useState<DiscoveryVideo | null>(null);
  const [activeStory, setActiveStory] = useState<DiscoveryStory | null>(null);
  const [activeSerial, setActiveSerial] = useState<SerialStory | null>(null);
  const [activeArticle, setActiveArticle] = useState<KnowledgeArticle | null>(null);
  const [phrases, setPhrases] = useState<ContextualPhraseEntry[]>([]);
  const [shadowing, setShadowing] = useState<ShadowingDrillItem[]>([]);
  const [retells, setRetells] = useState<RetellDiscussItem[]>([]);
  const [exercises, setExercises] = useState<MeaningExerciseItem[]>([]);
  const [articleQuizAns, setArticleQuizAns] = useState<Record<string, string>>({});
  const [articleQuizChecked, setArticleQuizChecked] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      const [b, vMap] = await Promise.all([fetchDiscoveryBootstrap(), fetchDiscoveryVisualsMap()]);
      setBoot(b);
      setVisualMap(vMap);
      setErrorMsg("");
    } catch {
      setErrorMsg("Đang ngoại tuyến hoặc chưa thể tải thư viện English Discovery.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  // Load detail or studio packs on demand cleanly
  useEffect(() => {
    if (!boot) {
      // Offline fallback for stories / world / what-if if opened while disconnected
      const offlineKey =
        viewMode === "story_detail" && params.id
          ? `story:${params.id}`
          : viewMode === "serial_detail" && params.seriesId
            ? `serial:${params.seriesId}`
            : viewMode === "world_detail" && params.id
              ? `world:${params.id}`
              : viewMode === "what_if_detail" && params.id
                ? `whatif:${params.id}`
                : "";
      if (offlineKey) {
        loadOfflineDiscoveryItem(offlineKey)
          .then((rec) => {
            if (!rec) return;
            if (rec.kind === "story") setActiveStory(rec.payload as DiscoveryStory);
            if (rec.kind === "serial") setActiveSerial(rec.payload as SerialStory);
            if (rec.kind === "discover_world" || rec.kind === "what_if") {
              setActiveArticle(rec.payload as KnowledgeArticle);
            }
          })
          .catch(() => undefined);
      }
      return;
    }

    const { summaries, packManifest } = boot.index;

    if (viewMode === "video_detail" && params.id) {
      const sum = summaries.find((s) => s.kind === "video" && s.id === params.id);
      if (sum) {
        fetchDiscoveryPack<DiscoveryVideo>(sum.packFile)
          .then((arr) => setActiveVideo(arr.find((v) => v.id === params.id) ?? null))
          .catch(() => undefined);
      }
    } else if (viewMode === "story_detail" && params.id) {
      const sum = summaries.find((s) => s.kind === "story" && s.id === params.id);
      if (sum) {
        fetchDiscoveryPack<DiscoveryStory>(sum.packFile)
          .then((arr) => setActiveStory(arr.find((s) => s.id === params.id) ?? null))
          .catch(() => undefined);
      }
    } else if (viewMode === "serial_detail" && params.seriesId) {
      const sum = summaries.find((s) => s.kind === "serial" && s.id === params.seriesId);
      if (sum) {
        fetchDiscoveryPack<SerialStory>(sum.packFile)
          .then((arr) => setActiveSerial(arr.find((s) => s.seriesId === params.seriesId) ?? null))
          .catch(() => undefined);
      }
    } else if ((viewMode === "world_detail" || viewMode === "what_if_detail") && params.id) {
      const expectedKind = viewMode === "world_detail" ? "discover_world" : "what_if";
      const sum = summaries.find((s) => s.kind === expectedKind && s.id === params.id);
      if (sum) {
        fetchDiscoveryPack<KnowledgeArticle>(sum.packFile)
          .then((arr) => setActiveArticle(arr.find((a) => a.id === params.id) ?? null))
          .catch(() => undefined);
      }
    } else if (viewMode === "phrases") {
      fetchAllPacksForKind<ContextualPhraseEntry>(packManifest.phrases)
        .then(setPhrases)
        .catch(() => undefined);
    } else if (viewMode === "shadowing") {
      fetchAllPacksForKind<ShadowingDrillItem>(packManifest.shadowing)
        .then(setShadowing)
        .catch(() => undefined);
    } else if (viewMode === "retell") {
      fetchAllPacksForKind<RetellDiscussItem>(packManifest.retell)
        .then(setRetells)
        .catch(() => undefined);
    } else if (viewMode === "exercises" || viewMode === "think") {
      fetchAllPacksForKind<MeaningExerciseItem>(packManifest.exercises)
        .then(setExercises)
        .catch(() => undefined);
    }
  }, [boot, viewMode, params.id, params.seriesId]);

  const stateMap = useMemo(() => {
    return new Map((boot?.states ?? []).map((s) => [s.itemKey, s]));
  }, [boot]);

  function handleStateUpdate(next: DiscoveryFullState) {
    setBoot((prev) => {
      if (!prev) return prev;
      const filtered = prev.states.filter((s) => s.itemKey !== next.itemKey);
      return { ...prev, states: [next, ...filtered] };
    });
  }

  function routeForSummary(s: DiscoveryCatalogSummary): string {
    if (s.kind === "video") return `/discover/video/${s.id}`;
    if (s.kind === "story") return `/discover/story/${s.id}`;
    if (s.kind === "serial") return `/discover/serial/${s.id}/1`;
    if (s.kind === "discover_world") return `/discover/world/${s.id}`;
    return `/discover/what-if/${s.id}`;
  }

  if (loading && !activeStory && !activeSerial && !activeArticle) {
    return <div className="p-6 text-sm text-[var(--ink-secondary)]">Đang tải English Discovery...</div>;
  }

  // Detail views first
  if (viewMode === "video_detail" && activeVideo && boot) {
    return (
      <div className="space-y-4" data-testid="discovery-video-detail">
        <Link to="/discover/videos" className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-primary)] hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Quay lại Thư viện Video</span>
        </Link>
        <YouTubeStudyPlayer
          video={activeVideo}
          state={stateMap.get(`video:${activeVideo.id}`)}
          supportLevel={boot.profile.videoSupportLevel}
          onStateUpdated={handleStateUpdate}
        />
      </div>
    );
  }

  if (viewMode === "story_detail" && activeStory) {
    return (
      <div className="space-y-4" data-testid="discovery-story-reader">
        <Link to="/discover/stories" className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-primary)] hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Quay lại Thư viện Truyện</span>
        </Link>
        <StoryReaderView
          mode="story"
          story={activeStory}
          profile={
            boot?.profile ?? {
              readingSupportLevel: 2,
              videoSupportLevel: 2,
              speakingSupportLevel: 2,
              preferredCefr: "developing",
              preferredTopics: [],
              mutedTopics: [],
              readerFontScale: 100,
              readerLineSpacing: 1.75,
              readerTheme: "paper",
              justReadDefault: false,
              updatedAt: "",
            }
          }
          state={stateMap.get(`story:${activeStory.id}`)}
          visualMap={visualMap}
          onProfileUpdated={(p) => setBoot((b) => (b ? { ...b, profile: p } : b))}
          onStateUpdated={handleStateUpdate}
        />
      </div>
    );
  }

  if (viewMode === "serial_detail" && activeSerial) {
    const chNum = Math.max(1, Number(params.chapterNumber ?? 1));
    return (
      <div className="space-y-4" data-testid="discovery-serial-reader">
        <Link to="/discover/serials" className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-primary)] hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Quay lại Truyện nhiều chương</span>
        </Link>
        <StoryReaderView
          mode="serial"
          serial={activeSerial}
          initialChapterNumber={chNum}
          profile={
            boot?.profile ?? {
              readingSupportLevel: 2,
              videoSupportLevel: 2,
              speakingSupportLevel: 2,
              preferredCefr: "developing",
              preferredTopics: [],
              mutedTopics: [],
              readerFontScale: 100,
              readerLineSpacing: 1.75,
              readerTheme: "paper",
              justReadDefault: false,
              updatedAt: "",
            }
          }
          state={stateMap.get(`serial:${activeSerial.seriesId}`)}
          visualMap={visualMap}
          onProfileUpdated={(p) => setBoot((b) => (b ? { ...b, profile: p } : b))}
          onStateUpdated={handleStateUpdate}
        />
      </div>
    );
  }

  if ((viewMode === "world_detail" || viewMode === "what_if_detail") && activeArticle) {
    const aKey = `${activeArticle.kind === "what_if" ? "whatif" : "world"}:${activeArticle.id}`;
    const aState = stateMap.get(aKey);
    const vis = visualMap.get(activeArticle.visualId);
    const supLevel = boot?.profile.readingSupportLevel ?? 2;

    return (
      <div className="space-y-4" data-testid="discovery-article-reader">
        <Link
          to={viewMode === "what_if_detail" ? "/discover/what-if" : "/discover/world"}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-primary)] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{viewMode === "what_if_detail" ? "Quay lại What If? English Edition" : "Quay lại Discover the World"}</span>
        </Link>

        <Card className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-xs text-[var(--ink-muted)]">
                {activeArticle.kind === "what_if" ? "What If? English Edition" : "Discover the World"} |{" "}
                {activeArticle.domain} | Cấp {activeArticle.level}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold">{activeArticle.title}</h1>
              <div className="text-sm text-[var(--ink-secondary)] mt-1">
                {activeArticle.questionHookEn} ({activeArticle.questionHookVi})
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={aState?.saved ? "primary" : "secondary"}
                onClick={async () => {
                  const res = await updateDiscoveryState(aKey, {
                    itemType: activeArticle.kind,
                    itemId: activeArticle.id,
                    saved: !(aState?.saved ?? false),
                  });
                  if (res.item) handleStateUpdate(res.item);
                }}
              >
                {aState?.saved ? "Đã lưu bài" : "Lưu bài"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  saveDiscoveryItemOffline({
                    itemKey: aKey,
                    kind: activeArticle.kind,
                    title: activeArticle.title,
                    savedAt: new Date().toISOString(),
                    payload: activeArticle,
                  })
                }
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lưu offline</span>
              </Button>
            </div>
          </div>

          {activeArticle.isThoughtExperiment && (
            <AlertBanner tone="warn" title="Thí nghiệm tư tưởng (Thought experiment)">
              {activeArticle.safetyOrPhysicsNoteVi ||
                "Tình huống giả định khoa học để minh họa nguyên lý vật lý/sinh học, không áp dụng hoặc tái tạo ngoài đời thực."}
            </AlertBanner>
          )}

          {activeArticle.assumptionsEn.length > 0 && (
            <div className="p-2.5 rounded bg-[var(--bg-subtle)] text-xs space-y-1">
              <strong>Giả định rõ ràng:</strong>
              <ul className="m-0 pl-4">
                {activeArticle.assumptionsEn.map((ass, i) => (
                  <li key={i}>{ass}</li>
                ))}
              </ul>
            </div>
          )}

          {vis && <DiscoveryVisualSvg visual={vis} />}
        </Card>

        {activeArticle.sections.map((seg, idx) => (
          <ThinkInEnglishBlock
            key={seg.id}
            segment={seg}
            index={idx}
            supportLevel={supLevel}
            sourceItemKey={aKey}
            visualMap={visualMap}
          />
        ))}

        <Card className="space-y-3 text-xs">
          <div className="font-semibold text-sm">Kiểm tra hiểu bài & nguồn tham khảo</div>
          {activeArticle.comprehensionQuestions.map((q) => (
            <div key={q.id} className="p-3 rounded border border-[var(--border-subtle)] space-y-1.5">
              <div className="font-medium text-sm">{q.promptEn}</div>
              <div className="text-[var(--ink-secondary)]">{q.promptVi}</div>
              {q.options?.map((o) => (
                <label key={o.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name={q.id}
                    checked={articleQuizAns[q.id] === o.id}
                    onChange={() => setArticleQuizAns((p) => ({ ...p, [q.id]: o.id }))}
                  />
                  <span>{o.textEn}</span>
                </label>
              ))}
              {articleQuizChecked && (
                <div className="p-2 rounded bg-[var(--bg-subtle)]">
                  {articleQuizAns[q.id] === q.correctOptionId ? "Đúng. " : `Đáp án đúng: ${q.correctOptionId}. `}
                  {q.explanationSimpleEn} ({q.explanationVi})
                </div>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setArticleQuizChecked(true)}>
              Kiểm tra đáp án
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const res = await updateDiscoveryState(aKey, {
                  itemType: activeArticle.kind,
                  itemId: activeArticle.id,
                  consumeStatus: "completed",
                  manualOverride: true,
                });
                if (res.item) handleStateUpdate(res.item);
              }}
            >
              {aState?.consumeStatus === "completed" ? "Đã đọc xong" : "Đánh dấu đã đọc"}
            </Button>
          </div>
          {activeArticle.calculationOrScienceCheckNoteEn && (
            <div className="text-[var(--ink-muted)]">
              Kiểm tra khoa học: {activeArticle.calculationOrScienceCheckNoteEn}
            </div>
          )}
          <div className="space-y-0.5 text-[var(--ink-muted)]">
            <strong>Nguồn đối chiếu:</strong>{" "}
            {activeArticle.sources.map((s) => `${s.title} (${s.publisher}: ${s.scopeNoteVi})`).join(" | ")}
          </div>
        </Card>
      </div>
    );
  }

  if (!boot) {
    return <AlertBanner tone="warn" title="Không tải được dữ liệu">{errorMsg}</AlertBanner>;
  }

  // Specialized tabs
  const navTabs = [
    { to: "/discover", label: "Tổng quan Khám phá", active: viewMode === "hub" },
    { to: "/discover/videos", label: "Watch & Speak", active: viewMode === "videos" },
    { to: "/discover/stories", label: "Story Library", active: viewMode === "stories" },
    { to: "/discover/serials", label: "Truyện nhiều chương", active: viewMode === "serials" },
    { to: "/discover/world", label: "Discover World", active: viewMode === "world" },
    { to: "/discover/what-if", label: "What If?", active: viewMode === "what_if" },
    { to: "/discover/think", label: "Hiểu trực tiếp", active: viewMode === "think" },
    { to: "/discover/shadowing", label: "Shadowing", active: viewMode === "shadowing" },
    { to: "/discover/retell", label: "Kể lại & Thảo luận", active: viewMode === "retell" },
    { to: "/discover/phrases", label: "Cụm từ ngữ cảnh", active: viewMode === "phrases" },
    { to: "/discover/collections", label: "Narrow Reading", active: viewMode === "collections" },
  ];

  const renderTopTabs = () => (
    <div className="space-y-3 pb-3 border-b border-[var(--border-subtle)]">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">English Discovery | Khám phá bằng tiếng Anh</h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
            Xem video, đọc truyện, khám phá khoa học và luyện hiểu tiếng Anh trực tiếp theo ngữ cảnh (có tiếng Việt hỗ trợ khi cần).
          </p>
        </div>
        <div className="flex gap-1.5 text-xs">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const pool = boot.index.summaries;
              if (pool.length === 0) return;
              const pick = pool[Math.floor(Math.random() * pool.length)]!;
              navigate(routeForSummary(pick));
            }}
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mở bài ngẫu nhiên</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {navTabs.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className={`min-h-[34px] inline-flex items-center px-2.5 py-1 rounded border ${
              t.active
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)] font-medium"
                : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  );

  if (viewMode === "phrases") {
    return (
      <div className="space-y-4" data-testid="discovery-phrases-page">
        {renderTopTabs()}
        <VocabularyInContextView phrases={phrases} />
      </div>
    );
  }

  if (viewMode === "shadowing") {
    return (
      <div className="space-y-4" data-testid="discovery-shadowing-page">
        {renderTopTabs()}
        <ShadowingStudioView drills={shadowing} />
      </div>
    );
  }

  if (viewMode === "retell") {
    return (
      <div className="space-y-4" data-testid="discovery-retell-page">
        {renderTopTabs()}
        <RetellDiscussView items={retells} />
      </div>
    );
  }

  if (viewMode === "exercises" || viewMode === "think") {
    const sampleSeg = {
      id: "demo-bus-stop",
      contextEn: "Someone running toward a bus stop just moments too late.",
      contextVi: "Một người chạy tới trạm xe buýt nhưng xe vừa rời đi.",
      visualId: "vis-bus-stop-timeline",
      originalEn: "By the time he reached the bus stop, the bus had already left.",
      simpleEn: "He arrived too late. The bus left before he got there.",
      meaningChunks: [
        { chunkEn: "By the time he reached the bus stop", roleOrMeaningVi: "Mốc thời gian hành động đến trạm xảy ra sau" },
        { chunkEn: "the bus had already left", roleOrMeaningVi: "Sự kiện xảy ra trước: xe buýt đã rời đi rồi" },
      ],
      viMeaning: "Khi anh ấy đến trạm xe buýt thì xe đã rời đi mất rồi.",
      vocabNotes: [
        {
          termEn: "by the time",
          meaningInContextVi: "vào lúc, trước thời điểm",
          simpleEn: "before or when another event happens",
          collocationEn: "by the time he arrived",
        },
      ],
    };

    const catOnto = visualMap.get("vis-cat-jump-onto");
    const catOff = visualMap.get("vis-cat-jump-off");

    return (
      <div className="space-y-4" data-testid="discovery-think-page">
        {renderTopTabs()}
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">Phương pháp Hiểu trực tiếp theo ngữ cảnh (Think in English)</h2>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
            Thay vì dịch từng từ riêng lẻ rồi ghép lại, bạn xem tình huống, tách cụm ý và hình dung hành động/quan hệ nguyên nhân - kết quả trước. Bạn luôn có thể mở nghĩa tiếng Việt trực tiếp khi cần.
          </p>
          <ThinkInEnglishBlock
            segment={sampleSeg}
            index={0}
            supportLevel={boot.profile.readingSupportLevel}
            sourceItemKey="demo:think-in-english"
            visualMap={visualMap}
          />
          {catOnto && catOff && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <DiscoveryVisualSvg visual={catOnto} />
              <DiscoveryVisualSvg visual={catOff} />
            </div>
          )}
        </Card>

        <h2 className="text-lg font-bold">Bài luyện hiểu ý theo ngữ cảnh ({exercises.length} bài)</h2>
        <MeaningExercisesView exercises={exercises} visualMap={visualMap} />
      </div>
    );
  }

  if (viewMode === "collections") {
    return (
      <div className="space-y-4" data-testid="discovery-collections-page">
        {renderTopTabs()}
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
          Các cụm bài Narrow Reading & Narrow Listening gom nhiều góc nhìn cùng chủ đề (1 truyện, 1 bài kiến thức, 1 video, Shadowing & Speaking/Writing) giúp bạn gặp lại cụm từ tự nhiên mà không cần học thuộc vẹt danh sách dài.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {boot.index.narrowCollections.map((col) => (
            <Card key={col.id} className="space-y-2 text-xs">
              <div className="font-bold text-base text-[var(--ink-primary)]">
                {col.titleEn} ({col.titleVi})
              </div>
              <p className="text-[var(--ink-secondary)]">{col.themeDescriptionVi}</p>
              <div className="text-[var(--accent-primary)] font-medium">
                Cụm lặp tự nhiên: {col.targetChunks.join(" | ")}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Link to={`/discover/story/${col.storyId}`} className="px-2 py-1 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
                  Đọc truyện
                </Link>
                <Link to={`/discover/world/${col.articleId}`} className="px-2 py-1 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
                  Bài kiến thức
                </Link>
                <Link to={`/discover/video/${col.videoId}`} className="px-2 py-1 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
                  Xem video
                </Link>
                {col.whatIfId && (
                  <Link to={`/discover/what-if/${col.whatIfId}`} className="px-2 py-1 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
                    What If?
                  </Link>
                )}
                <Link to="/discover/shadowing" className="px-2 py-1 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
                  Shadowing
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // Library views (hub, videos, stories, serials, world, what_if)
  if (viewMode === "hub") {
    const counts = boot.index.counts;
    const spotlightWhatIf = boot.index.summaries.find((s) => s.kind === "what_if");
    return (
      <div className="space-y-5" data-testid="discovery-hub-page">
        {renderTopTabs()}

        {/* 3 Main Doors (Section 36) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Link
            to="/discover/videos"
            className="p-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] space-y-1.5"
          >
            <div className="flex items-center gap-2 font-bold text-base">
              <PlayCircle className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Xem video thú vị</span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {counts.videos} video khoa học, đời sống, công nghệ đã xác minh qua YouTube oEmbed.
            </p>
          </Link>

          <Link
            to="/discover/stories"
            className="p-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] space-y-1.5"
          >
            <div className="flex items-center gap-2 font-bold text-base">
              <BookOpen className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Đọc truyện tiếng Anh</span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {counts.storiesUnique} truyện ngắn ({counts.storyGradedEditions} bản cấp độ) và {counts.serials} bộ truyện nhiều chương.
            </p>
          </Link>

          <Link
            to="/discover/world"
            className="p-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] space-y-1.5"
          >
            <div className="flex items-center gap-2 font-bold text-base">
              <Globe2 className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Khám phá kiến thức & What If?</span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {counts.discoverWorld} bài Discover the World + {counts.whatIf} bài giả định khoa học What If?.
            </p>
          </Link>
        </div>

        {/* Continue Reading/Watching */}
        {boot.continueItems.length > 0 && (
          <Card className="space-y-2.5">
            <h2 className="text-base font-bold">Tiếp tục đọc & xem dở</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {boot.continueItems.map(({ summary }) => (
                <Link
                  key={summary.key}
                  to={routeForSummary(summary)}
                  className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)]"
                >
                  <div className="font-semibold text-sm">{summary.title}</div>
                  <div className="text-[var(--ink-muted)] mt-0.5">{summary.subtitleVi}</div>
                </Link>
              ))}
            </div>
          </Card>
        )}

        {/* Spotlight What If? + Tools */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {spotlightWhatIf && (
            <Card className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--semantic-warn)]">
                <Lightbulb className="w-4 h-4" aria-hidden="true" />
                <span>Bài What If? nổi bật</span>
              </div>
              <h2 className="text-lg font-bold">{spotlightWhatIf.title}</h2>
              <p className="text-xs text-[var(--ink-secondary)]">{spotlightWhatIf.subtitleVi}</p>
              <Link
                to={routeForSummary(spotlightWhatIf)}
                className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
              >
                Khám phá giả định này
              </Link>
            </Card>
          )}

          <Card className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Luyện phản xạ & Hiểu trực tiếp</span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link to="/discover/think" className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                Luyện Think in English ({counts.meaningExercises} bài)
              </Link>
              <Link to="/discover/shadowing" className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Shadowing ({counts.shadowingDrills})</span>
              </Link>
              <Link to="/discover/phrases" className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                Cụm từ ngữ cảnh ({counts.contextualPhrases})
              </Link>
              <Link to="/discover/retell" className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                Kể lại & Thảo luận ({counts.retellDiscussItems})
              </Link>
            </div>
          </Card>
        </div>

        {/* Recommended Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Gợi ý phù hợp với mức ({CEFR_LABELS[boot.profile.preferredCefr]})</span>
            </h2>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => patchDiscoveryProfile({ feedbackAction: "easier" }).then((r) => setBoot((b) => (b ? { ...b, profile: r.profile } : b)))}
                className="underline cursor-pointer"
              >
                Nội dung dễ hơn
              </button>
              <button
                type="button"
                onClick={() => patchDiscoveryProfile({ feedbackAction: "harder" }).then((r) => setBoot((b) => (b ? { ...b, profile: r.profile } : b)))}
                className="underline cursor-pointer"
              >
                Khó hơn
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {boot.recommended.map((item) => (
              <Link
                key={item.key}
                to={routeForSummary(item)}
                className="p-3.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] space-y-1.5"
              >
                <div className="text-xs text-[var(--ink-muted)]">
                  {item.kind} | {item.genreOrDomain} | {item.level}
                </div>
                <div className="font-bold text-sm text-[var(--ink-primary)]">{item.title}</div>
                <div className="text-xs text-[var(--ink-secondary)] line-clamp-2">{item.subtitleVi}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Filtered library list (videos | stories | serials | world | what_if)
  const targetKind =
    viewMode === "videos"
      ? "video"
      : viewMode === "stories"
        ? "story"
        : viewMode === "serials"
          ? "serial"
          : viewMode === "world"
            ? "discover_world"
            : "what_if";

  const kindItems = boot.index.summaries.filter((s) => s.kind === targetKind);
  const availableTopics = [...new Set(kindItems.map((i) => i.genreOrDomain))].sort();

  const filteredItems = kindItems.filter((item) => {
    if (levelFilter !== "all" && item.level !== (levelFilter as CefrBandEstimate)) return false;
    if (topicFilter !== "all" && item.genreOrDomain !== topicFilter) return false;
    const st = stateMap.get(item.key);
    if (statusFilter === "unseen" && st && st.consumeStatus !== "unseen") return false;
    if (statusFilter === "completed" && st?.consumeStatus !== "completed") return false;
    if (statusFilter === "saved" && !st?.saved) return false;
    return true;
  });

  const shownItems = filteredItems.slice(0, visibleLimit);

  return (
    <div className="space-y-4" data-testid={`discovery-${targetKind}-list`}>
      {renderTopTabs()}

      {/* Progressive Disclosure Filter Bar */}
      <Card className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Lọc cấp độ"
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value);
                setVisibleLimit(12);
              }}
              className="min-h-[38px] px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              {Object.entries(CEFR_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc trạng thái đọc xem"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as typeof statusFilter);
                setVisibleLimit(12);
              }}
              className="min-h-[38px] px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="unseen">Chưa đọc / Chưa xem</option>
              <option value="completed">Đã hoàn thành</option>
              <option value="saved">Đã lưu</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setShowMoreFilters((v) => !v)}>
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showMoreFilters ? "Ẩn lọc thêm" : "Lọc chủ đề / Giao diện"}</span>
            </Button>
          </div>
        </div>

        {showMoreFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <select
              aria-label="Lọc chủ đề hoặc thể loại"
              value={topicFilter}
              onChange={(e) => {
                setTopicFilter(e.target.value);
                setVisibleLimit(12);
              }}
              className="min-h-[36px] px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              <option value="all">Tất cả thể loại / chủ đề</option>
              {availableTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <Button size="sm" variant="secondary" onClick={() => setCompactList((v) => !v)}>
              {compactList ? "Chế độ thẻ có ảnh" : "Chế độ danh sách gọn"}
            </Button>
          </div>
        )}

        <div className="text-[var(--ink-muted)]">
          Hiển thị {shownItems.length} / {filteredItems.length} mục phù hợp.
        </div>
      </Card>

      <div className={compactList ? "space-y-2" : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"}>
        {shownItems.map((item) => {
          const st = stateMap.get(item.key);
          const vis = item.visualId ? visualMap.get(item.visualId) : undefined;
          return (
            <Link
              key={item.key}
              to={routeForSummary(item)}
              className="block p-3.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] space-y-2"
            >
              {!compactList && vis && (
                <img
                  src={vis.svgPath}
                  alt={vis.altEn}
                  loading="lazy"
                  className="w-full h-32 object-contain rounded bg-[#FDFCF9] border border-[var(--border-subtle)]"
                />
              )}
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-[var(--ink-muted)]">
                <span>
                  {item.genreOrDomain} | {item.level}
                </span>
                {st?.consumeStatus === "completed" && (
                  <span className="text-[var(--semantic-ok)] font-medium">Đã xong</span>
                )}
              </div>
              <div className="font-bold text-sm text-[var(--ink-primary)]">{item.title}</div>
              <div className="text-xs text-[var(--ink-secondary)] line-clamp-2">{item.subtitleVi}</div>
            </Link>
          );
        })}
      </div>

      {shownItems.length < filteredItems.length && (
        <div className="flex justify-center pt-2">
          <Button variant="secondary" onClick={() => setVisibleLimit((l) => l + 12)}>
            Tải thêm 12 mục (còn {filteredItems.length - shownItems.length})
          </Button>
        </div>
      )}
    </div>
  );
}
