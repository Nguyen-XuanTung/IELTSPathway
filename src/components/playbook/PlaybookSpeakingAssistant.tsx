import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookMarked, ChevronDown, ChevronUp, Eye, EyeOff, Lock, Sparkles, Volume2 } from "lucide-react";
import { apiGet } from "../../lib/api";
import { speakEnglishText } from "../../lib/speech";
import { useAppContext } from "../../context/AppContext";
import { BilingualTextBlock } from "../bilingual/BilingualEngine";
import { Button, Card } from "../ui/Primitives";
import {
  renderStoryWithSlots,
  type CueCardMapping,
  type EmergencyKits,
  type PersonalStoryBlueprint,
  type PlaybookMasterIndex,
  type PlaybookTemplate,
  type UserPersonalStoryItem,
} from "./playbookTypes";

function matchStoryFromBatches(
  promptId: string,
  questionEn: string,
  cues: CueCardMapping[],
  stories: PersonalStoryBlueprint[],
): { cue: CueCardMapping | null; story: PersonalStoryBlueprint | null } {
  if (stories.length === 0) return { cue: null, story: null };
  const exactCue = cues.find((c) => c.sourcePart2Id === promptId) ?? null;
  if (exactCue) {
    return {
      cue: exactCue,
      story: stories.find((s) => s.id === exactCue.primaryStoryId) ?? stories[0] ?? null,
    };
  }
  const tokens = questionEn
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);
  let bestCue: CueCardMapping | null = null;
  let bestScore = -1;
  for (const c of cues) {
    const hay = `${c.cuePromptEn} ${c.category}`.toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (hay.includes(t)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCue = c;
    }
  }
  const chosenStory =
    (bestCue ? stories.find((s) => s.id === bestCue.primaryStoryId) : null) ??
    stories.find((s) => {
      const q = questionEn.toLowerCase();
      if (/\bperson\b|\bfriend\b|\bteacher\b|\bfamily\b/.test(q)) return s.group === "people";
      if (/\bplace\b|\bcity\b|\bcafe\b|\bpark\b|\bbuilding\b/.test(q)) return s.group === "places";
      if (/\bobject\b|\bbook\b|\bapp\b|\bgift\b|\bdevice\b/.test(q)) return s.group === "objects";
      return s.group === "experiences";
    }) ??
    stories[0] ??
    null;
  return { cue: bestCue, story: chosenStory };
}

export function PlaybookSpeakingAssistant({
  part,
  promptId,
  questionEn,
  mode,
  isSubmitted,
  onInsertKeywordsToNotes,
}: {
  part: "part_1" | "part_2" | "part_3";
  promptId: string;
  questionEn: string;
  mode: "study" | "exam";
  isSubmitted: boolean;
  onInsertKeywordsToNotes?: (notesText: string) => void;
}) {
  const { bilingualMode, beginnerSupport } = useAppContext();
  const [open, setOpen] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState<1 | 2 | 3>(2);
  const [templates, setTemplates] = useState<PlaybookTemplate[]>([]);
  const [stories, setStories] = useState<PersonalStoryBlueprint[]>([]);
  const [userStories, setUserStories] = useState<UserPersonalStoryItem[]>([]);
  const [cues, setCues] = useState<CueCardMapping[]>([]);
  const [kits, setKits] = useState<EmergencyKits | null>(null);
  const [showSampleStoryText, setShowSampleStoryText] = useState(false);

  const isLocked = mode === "exam" && !isSubmitted;

  useEffect(() => {
    if (isLocked || !open) return;
    const tplFile =
      part === "part_1"
        ? "speaking-part1-templates.json"
        : part === "part_2"
          ? "speaking-part2-templates.json"
          : "speaking-part3-templates.json";

    apiGet<PlaybookTemplate[]>(`/api/playbook/pack/${tplFile}`)
      .then(setTemplates)
      .catch(() => setTemplates([]));

    if (!kits) {
      apiGet<EmergencyKits>("/api/playbook/pack/emergency-kits.json")
        .then(setKits)
        .catch(() => undefined);
    }

    if (part === "part_2" && stories.length === 0) {
      apiGet<{ index: PlaybookMasterIndex }>("/api/playbook/index")
        .then(async (idxRes) => {
          const [storyBatches, cueBatches, savedRes] = await Promise.all([
            Promise.all(idxRes.index.storyBatches.map((b) => apiGet<PersonalStoryBlueprint[]>(`/api/playbook/pack/${b}`))),
            Promise.all(idxRes.index.cueBatches.slice(0, 2).map((b) => apiGet<CueCardMapping[]>(`/api/playbook/pack/${b}`))),
            apiGet<{ items: UserPersonalStoryItem[] }>("/api/playbook/personal-stories"),
          ]);
          setStories(storyBatches.flat());
          setCues(cueBatches.flat());
          setUserStories(savedRes.items ?? []);
        })
        .catch(() => undefined);
    }
  }, [isLocked, open, part, kits, stories.length]);

  useEffect(() => {
    setShowSampleStoryText(false);
  }, [promptId, part]);

  if (isLocked) {
    return (
      <div
        data-testid="playbook-speaking-locked"
        className="p-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] flex items-center gap-2"
      >
        <Lock className="w-4 h-4 shrink-0 text-[var(--ink-muted)]" />
        <span>
          <strong>My Playbook đã khóa trong chế độ thi:</strong> Khung trả lời, câu chuyện cá nhân và bài mẫu sẽ mở sau khi bạn hoàn thành và lưu đánh giá.
        </span>
      </div>
    );
  }

  const activeTemplate =
    templates.find((t) => t.level === selectedLevel && t.isRecommendedDefault) ??
    templates.find((t) => t.level === selectedLevel) ??
    templates[0] ??
    null;

  const { cue, story } =
    part === "part_2" ? matchStoryFromBatches(promptId, questionEn, cues, stories) : { cue: null, story: null };
  const userStoryOverride = story
    ? userStories.find((u) => u.baseStoryId === story.id || u.id === story.id)
    : undefined;
  const renderedStoryText =
    story && userStoryOverride
      ? renderStoryWithSlots(story.accessibleVersionEn, userStoryOverride.slotValues)
      : story
        ? renderStoryWithSlots(
            story.accessibleVersionEn,
            Object.fromEntries(story.editableSlots.map((sl) => [sl.key, sl.illustrativeDefaultEn])),
          )
        : "";

  return (
    <Card className="space-y-3 border-[var(--accent-primary)]/40" data-testid="playbook-speaking-assistant">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-2 text-sm font-bold text-[var(--accent-primary)] cursor-pointer"
        >
          <BookMarked className="w-4 h-4" />
          <span>{part === "part_2" ? "Xem khung trả lời & Tìm câu chuyện phù hợp" : "Xem khung trả lời & Cụm cứu nguy"}</span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        <Link
          to={part === "part_2" ? "/playbook/stories" : "/playbook/speaking"}
          className="text-xs px-2.5 py-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
        >
          Mở trong Playbook
        </Link>
      </div>

      {open && (
        <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">Chọn mức khung trả lời:</span>
            <div className="flex gap-1">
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
                  Cấp {lv}
                </button>
              ))}
            </div>
          </div>

          {activeTemplate && (
            <div className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-2">
              <div className="font-semibold text-[var(--ink-primary)]">{activeTemplate.groupTitleVi}</div>
              {activeTemplate.sections.map((sec) => (
                <div key={sec.key} className="p-2 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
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
          )}

          {part === "part_2" && story && (
            <div className="p-3 rounded border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-[var(--accent-primary)] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>Câu chuyện phù hợp: {userStoryOverride?.title ?? story.titleVi}</span>
                </div>
                {onInsertKeywordsToNotes && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      onInsertKeywordsToNotes(
                        `${userStoryOverride?.title ?? story.titleVi} | Từ khóa: ${story.memoryKeywords.map((k) => k.en).join(", ")}`,
                      )
                    }
                  >
                    Đưa từ khóa vào ghi chú 1 phút
                  </Button>
                )}
              </div>

              {cue && (
                <div className="p-2 rounded bg-[var(--bg-subtle)] space-y-1">
                  <div><strong>Cách xoay hướng đề:</strong> {cue.focusShiftVi}</div>
                  <div><strong>Câu mở đầu gợi ý:</strong> {cue.openingPivotEn}</div>
                </div>
              )}

              <div>
                <strong>Từ khóa ghi nhớ nhanh:</strong>{" "}
                {story.memoryKeywords.map((k) => `${k.en} (${k.vi})`).join(" | ")}
              </div>
              <div>
                <strong>Dàn ý 1 phút:</strong> {story.oneMinuteOutlineVi.join(" -> ")}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="ghost" size="sm" onClick={() => setShowSampleStoryText((v) => !v)}>
                  {showSampleStoryText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showSampleStoryText ? "Ẩn bài nói tham khảo" : "Xem bài nói tham khảo"}</span>
                </Button>
                <Button variant="ghost" size="sm" onClick={() => speakEnglishText(renderedStoryText)}>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Nghe phát âm mẫu</span>
                </Button>
              </div>

              {showSampleStoryText && (
                <div className="p-2.5 rounded bg-[var(--bg-subtle)] font-editorial text-xs leading-relaxed">
                  {renderedStoryText}
                </div>
              )}
            </div>
          )}

          {kits && (
            <div className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1.5">
              <div className="font-semibold">Cụm cứu nguy nhanh khi bí ý hoặc quên từ:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {kits.speakingKit.slice(0, 4).map((sit) => {
                  const first = sit.phrases[0];
                  if (!first) return null;
                  return (
                    <div key={sit.id} className="p-2 rounded bg-[var(--bg-subtle)]">
                      <div className="font-semibold text-[var(--accent-primary)]">{sit.titleVi}</div>
                      <div className="font-editorial">{first.en}</div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">{first.vi}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
