import { useEffect, useState } from "react";
import { Bookmark, Eye, EyeOff, Save, Volume2 } from "lucide-react";
import type { BilingualMode } from "@shared/schemas/bilingual";
import { apiGet, apiPost } from "../../lib/api";
import { speakEnglishText } from "../../lib/speech";
import { BilingualTextBlock } from "../bilingual/BilingualEngine";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import type {
  CueCardMapping,
  PersonalStoryBlueprint,
  PlaybookMasterIndex,
  UserPersonalStoryItem,
} from "./playbookTypes";

export function StoryBankSection({
  bilingualMode,
  beginnerSupport,
  masterIndex,
  userStories,
  onRefreshStories,
}: {
  bilingualMode: BilingualMode;
  beginnerSupport: boolean;
  masterIndex: PlaybookMasterIndex;
  userStories: UserPersonalStoryItem[];
  onRefreshStories: () => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<"stories" | "mapper">("stories");
  const [stories, setStories] = useState<PersonalStoryBlueprint[]>([]);
  const [groupFilter, setGroupFilter] = useState("all");
  const [selectedStoryId, setSelectedStoryId] = useState("");
  const [slotEdits, setSlotEdits] = useState<Record<string, string>>({});
  const [customTitle, setCustomTitle] = useState("");
  const [customSummary, setCustomSummary] = useState("");
  const [blindMode, setBlindMode] = useState(false);
  const [showFollowUps, setShowFollowUps] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  // Cue Card Mapper state
  const [cueBatchIdx, setCueBatchIdx] = useState(0);
  const [cues, setCues] = useState<CueCardMapping[]>([]);
  const [cueSearch, setCueSearch] = useState("");
  const [selectedCue, setSelectedCue] = useState<CueCardMapping | null>(null);

  useEffect(() => {
    Promise.all(
      masterIndex.storyBatches.map((rel) => apiGet<PersonalStoryBlueprint[]>(`/api/playbook/pack/${rel}`)),
    )
      .then((batches) => {
        const all = batches.flat();
        setStories(all);
        if (all[0]) setSelectedStoryId(all[0].id);
      })
      .catch(() => undefined);
  }, [masterIndex.storyBatches]);

  useEffect(() => {
    const rel = masterIndex.cueBatches[cueBatchIdx];
    if (!rel) return;
    apiGet<CueCardMapping[]>(`/api/playbook/pack/${rel}`)
      .then((arr) => {
        setCues(arr);
        setSelectedCue(arr[0] ?? null);
      })
      .catch(() => setCues([]));
  }, [cueBatchIdx, masterIndex.cueBatches]);

  const filteredStories = stories.filter((s) => groupFilter === "all" || s.group === groupFilter);
  const activeStory =
    filteredStories.find((s) => s.id === selectedStoryId) ?? filteredStories[0] ?? null;

  const existingSaved = activeStory
    ? userStories.find((u) => u.baseStoryId === activeStory.id || u.id === activeStory.id)
    : undefined;

  useEffect(() => {
    setSaveMsg("");
  }, [activeStory?.id]);

  useEffect(() => {
    if (!activeStory) return;
    if (existingSaved) {
      setCustomTitle(existingSaved.title);
      setCustomSummary(existingSaved.summaryVi);
      setSlotEdits(existingSaved.slotValues ?? {});
    } else {
      setCustomTitle(activeStory.titleVi);
      setCustomSummary(activeStory.summaryVi);
      const initSlots: Record<string, string> = {};
      for (const sl of activeStory.editableSlots) {
        initSlots[sl.key] = sl.illustrativeDefaultEn;
      }
      setSlotEdits(initSlots);
    }
  }, [activeStory, existingSaved]);

  async function savePersonalStory() {
    if (!activeStory) return;
    await apiPost("/api/playbook/personal-stories", {
      id: existingSaved?.id,
      baseStoryId: activeStory.id,
      category: activeStory.group,
      title: customTitle.trim() || activeStory.titleVi,
      summaryVi: customSummary.trim() || activeStory.summaryVi,
      slotValues: slotEdits,
      oneMinuteNotes: activeStory.oneMinuteOutlineVi,
      englishKeywords: activeStory.memoryKeywords.map((k) => k.en),
      linkedCueCards: cues.filter((c) => c.primaryStoryId === activeStory.id).map((c) => c.cuePromptEn).slice(0, 6),
      isFavorite: true,
    });
    setSaveMsg("Đã lưu chi tiết câu chuyện cá nhân của bạn.");
    await onRefreshStories();
  }

  const filteredCues = cues.filter((c) => {
    if (!cueSearch.trim()) return true;
    const q = cueSearch.trim().toLowerCase();
    return c.cuePromptEn.toLowerCase().includes(q) || c.cuePromptVi.toLowerCase().includes(q);
  });

  const mappedPrimaryStory = selectedCue
    ? stories.find((s) => s.id === selectedCue.primaryStoryId)
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => setSubTab("stories")}
          className={`min-h-[38px] px-3 py-1.5 rounded-md border font-medium cursor-pointer ${
            subTab === "stories"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
          }`}
        >
          Personal Story Bank ({stories.length} câu chuyện nền, {userStories.length} đã cá nhân hóa)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("mapper")}
          className={`min-h-[38px] px-3 py-1.5 rounded-md border font-medium cursor-pointer ${
            subTab === "mapper"
              ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
              : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
          }`}
        >
          Cue Card Mapper ({masterIndex.counts.cueCardMappingsCount} cue card liên kết)
        </button>
      </div>

      {subTab === "stories" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: "all", label: "Tất cả 5 nhóm" },
              { id: "people", label: "Con người" },
              { id: "places", label: "Địa điểm" },
              { id: "objects", label: "Đồ vật" },
              { id: "experiences", label: "Trải nghiệm" },
              { id: "hobbies_tech", label: "Sở thích & Công nghệ" },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  groupFilter === g.id
                    ? "bg-[var(--accent-secondary)] text-white border-[var(--accent-secondary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-4 space-y-1.5 max-h-[65vh] overflow-y-auto pr-1">
              {filteredStories.map((st) => {
                const customized = userStories.some((u) => u.baseStoryId === st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStoryId(st.id)}
                    className={`w-full text-left p-2.5 rounded border text-xs cursor-pointer ${
                      activeStory?.id === st.id
                        ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[var(--accent-primary)]">{st.groupLabelVi}</span>
                      {customized && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--semantic-ok)]">
                          Đã cá nhân hóa
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-sm mt-0.5">{st.titleVi}</div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8">
              {activeStory && (
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                    <div>
                      <div className="text-xs font-mono-num text-[var(--accent-primary)]">
                        {activeStory.titleEn} | {activeStory.isNarrativeChronological ? "Kể theo trình tự" : "Mô tả đặc điểm + trải nghiệm"}
                      </div>
                      <h2 className="text-lg font-bold">{activeStory.titleVi}</h2>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => setBlindMode((b) => !b)}>
                      {blindMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{blindMode ? "Hiện lại bài mẫu" : "Chế độ tự nói không nhìn mẫu"}</span>
                    </Button>
                  </div>

                  <AlertBanner tone="info">
                    Những chi tiết chưa được bạn xác nhận luôn nằm trong các ô điền cá nhân bên dưới (kèm gợi ý minh họa). Bạn có thể sửa thành chuyện thật của mình để dễ nhớ khi thi.
                  </AlertBanner>

                  {/* Inline Editable Slots */}
                  <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-2.5 text-xs">
                    <div className="font-semibold">Chỉnh sửa chi tiết thật của bạn cho câu chuyện này:</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className="text-[var(--ink-muted)]">Tên gợi nhớ câu chuyện</span>
                        <input
                          type="text"
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                        />
                      </label>
                      {activeStory.editableSlots.map((sl) => (
                        <label key={sl.key} className="space-y-1">
                          <span className="text-[var(--ink-muted)]">{sl.labelVi}</span>
                          <input
                            type="text"
                            data-slot-input="true"
                            value={slotEdits[sl.key] ?? ""}
                            onChange={(e) => setSlotEdits((p) => ({ ...p, [sl.key]: e.target.value }))}
                            placeholder={sl.placeholderVi}
                            className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                          />
                        </label>
                      ))}
                    </div>
                    <Button size="sm" onClick={savePersonalStory}>
                      <Save className="w-3.5 h-3.5" />
                      <span>Lưu câu chuyện cá nhân</span>
                    </Button>
                    {saveMsg && <div className="text-[var(--semantic-ok)] font-medium">{saveMsg}</div>}
                  </div>

                  {/* 1-Minute Outline & Memory Keywords */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1">
                      <div className="font-semibold text-[var(--accent-primary)]">Dàn ý 1 phút chuẩn bị</div>
                      <ul className="list-disc pl-4 m-0 space-y-0.5">
                        {activeStory.oneMinuteOutlineVi.map((o, i) => (
                          <li key={i}>{o}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1">
                      <div className="font-semibold text-[var(--accent-primary)]">Từ khóa ghi nhớ</div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeStory.memoryKeywords.map((kw) => (
                          <span key={kw.en} className="px-2 py-0.5 rounded bg-[var(--bg-subtle)]">
                            <strong>{kw.en}</strong> ({kw.vi})
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {blindMode ? (
                    <div className="p-3 rounded border border-[var(--accent-primary)] bg-[var(--bg-subtle)] space-y-2 text-xs">
                      <div className="font-bold text-sm">Luyện nói không nhìn văn bản (chỉ bám từ khóa):</div>
                      <ul className="list-disc pl-5 m-0 space-y-1">
                        {activeStory.blindRecallPromptsVi.map((bp, i) => (
                          <li key={i}>{bp}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">Bản tiếng Anh vừa sức &amp; Bản đầy đủ</span>
                        <button
                          type="button"
                          onClick={() => speakEnglishText(activeStory.fullSpeakingVersionEn)}
                          className="inline-flex items-center gap-1 text-xs text-[var(--accent-primary)] cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>Nghe bản đầy đủ</span>
                        </button>
                      </div>
                      <BilingualTextBlock
                        en={activeStory.fullSpeakingVersionEn}
                        vi={activeStory.fullSentences.map((s) => s.vi).join(" ")}
                        sentences={activeStory.fullSentences}
                        mode={bilingualMode}
                        beginnerSupport={beginnerSupport}
                        isSubmitted
                        enableSentenceToggle
                        enClassName="font-editorial text-sm leading-relaxed"
                      />
                    </div>
                  )}

                  <div>
                    <Button variant="ghost" size="sm" onClick={() => setShowFollowUps((v) => !v)}>
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{showFollowUps ? "Ẩn câu hỏi Follow-up" : `Xem ${activeStory.followUpQuestions.length} câu hỏi Follow-up`}</span>
                    </Button>
                    {showFollowUps && (
                      <div className="mt-2 space-y-2 text-xs">
                        {activeStory.followUpQuestions.map((fq, idx) => (
                          <div key={idx} className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
                            <div className="font-semibold">{fq.questionEn} ({fq.questionVi})</div>
                            <div className="font-editorial">{fq.sampleAnswerEn}</div>
                            <div className="text-[var(--ink-secondary)]">{fq.sampleAnswerVi}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === "mapper" && (
        <div className="space-y-3">
          <Card className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Chọn lô Cue Card"
              value={cueBatchIdx}
              onChange={(e) => setCueBatchIdx(Number(e.target.value))}
              className="min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              {masterIndex.cueBatches.map((b, i) => (
                <option key={b} value={i}>
                  Lô Cue Card {i + 1}/{masterIndex.cueBatches.length}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={cueSearch}
              onChange={(e) => setCueSearch(e.target.value)}
              placeholder="Tìm đề cue card (e.g. difficult task, website, person, gift)..."
              className="flex-1 min-w-[200px] min-h-[38px] px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-5 space-y-1.5 max-h-[60vh] overflow-y-auto pr-1">
              {filteredCues.slice(0, 40).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCue(c)}
                  className={`w-full text-left p-2.5 rounded border text-xs cursor-pointer ${
                    selectedCue?.id === c.id
                      ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <div className="font-mono-num text-[var(--accent-primary)]">{c.category} -&gt; {c.primaryStoryId}</div>
                  <div className="font-semibold text-sm mt-0.5">{c.cuePromptEn}</div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7">
              {selectedCue && (
                <Card className="space-y-3 text-sm">
                  <div>
                    <div className="text-xs font-mono-num text-[var(--accent-primary)]">{selectedCue.id} | {selectedCue.category}</div>
                    <h3 className="text-base font-bold mt-0.5">{selectedCue.cuePromptEn}</h3>
                    <div className="text-xs text-[var(--ink-secondary)]">{selectedCue.cuePromptVi}</div>
                  </div>
                  <ul className="list-disc pl-5 text-xs space-y-0.5 m-0">
                    {selectedCue.bulletPointsEn.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                  <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1.5 text-xs">
                    <div className="font-bold text-[var(--accent-primary)]">
                      Câu chuyện gốc phù hợp: {mappedPrimaryStory ? mappedPrimaryStory.titleVi : selectedCue.primaryStoryId}
                    </div>
                    <div><strong>Điều chỉnh trọng tâm thực sự (Focus Shift):</strong> {selectedCue.focusShiftVi}</div>
                    <div>
                      <strong>Câu mở đầu xoay đề:</strong> <span className="font-editorial">{selectedCue.openingPivotEn}</span> ({selectedCue.openingPivotVi})
                    </div>
                    <div>
                      <strong>Cách xoay từng gạch đầu dòng:</strong>
                      <ul className="list-disc pl-4 m-0 mt-0.5">
                        {selectedCue.bulletAdjustmentsVi.map((ba, i) => (
                          <li key={i}>{ba}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="text-[var(--semantic-error)]">
                      <strong>Tránh lệch đề:</strong> {selectedCue.trapToAvoidVi}
                    </div>
                  </div>
                  {mappedPrimaryStory && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSelectedStoryId(mappedPrimaryStory.id);
                        setSubTab("stories");
                      }}
                    >
                      Mở câu chuyện gốc để luyện nói
                    </Button>
                  )}
                </Card>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
