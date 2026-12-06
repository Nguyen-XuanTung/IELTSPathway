import { useEffect, useState } from "react";
import { Bookmark, Check, Edit3, Eye, EyeOff, Play, Volume2 } from "lucide-react";
import type { BilingualMode } from "@shared/schemas/bilingual";
import { apiGet } from "../../lib/api";
import { speakEnglishText } from "../../lib/speech";
import { BilingualTextBlock } from "../bilingual/BilingualEngine";
import { Button, Card } from "../ui/Primitives";
import {
  renderTemplateWithSlots,
  type PlaybookItemStateRecord,
  type PlaybookSpeakingPart1Sample,
  type PlaybookSpeakingPart3Sample,
  type PlaybookTemplate,
  type UserTemplateItem,
} from "./playbookTypes";

export function SpeakingPlaybookSection({
  bilingualMode,
  beginnerSupport,
  statesMap,
  userTemplates,
  recommendedLevel,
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
  const [part, setPart] = useState<"part1" | "part2" | "part3">("part1");
  const [sp1Templates, setSp1Templates] = useState<PlaybookTemplate[]>([]);
  const [sp2Templates, setSp2Templates] = useState<PlaybookTemplate[]>([]);
  const [sp3Templates, setSp3Templates] = useState<PlaybookTemplate[]>([]);
  const [sp1Samples, setSp1Samples] = useState<PlaybookSpeakingPart1Sample[]>([]);
  const [sp3Samples, setSp3Samples] = useState<PlaybookSpeakingPart3Sample[]>([]);
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<1 | 2 | 3>(recommendedLevel);
  const [showSamples, setShowSamples] = useState(false);

  useEffect(() => {
    Promise.all([
      apiGet<PlaybookTemplate[]>("/api/playbook/pack/speaking-part1-templates.json"),
      apiGet<PlaybookTemplate[]>("/api/playbook/pack/speaking-part2-templates.json"),
      apiGet<PlaybookTemplate[]>("/api/playbook/pack/speaking-part3-templates.json"),
    ])
      .then(([p1, p2, p3]) => {
        setSp1Templates(p1);
        setSp2Templates(p2);
        setSp3Templates(p3);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (part === "part1" && sp1Samples.length === 0) {
      Promise.all([
        apiGet<PlaybookSpeakingPart1Sample[]>("/api/playbook/pack/speaking-part1-samples/batch-01.json"),
        apiGet<PlaybookSpeakingPart1Sample[]>("/api/playbook/pack/speaking-part1-samples/batch-02.json"),
        apiGet<PlaybookSpeakingPart1Sample[]>("/api/playbook/pack/speaking-part1-samples/batch-03.json"),
      ])
        .then((batches) => setSp1Samples(batches.flat()))
        .catch(() => undefined);
    }
    if (part === "part3" && sp3Samples.length === 0) {
      Promise.all([
        apiGet<PlaybookSpeakingPart3Sample[]>("/api/playbook/pack/speaking-part3-samples/batch-01.json"),
        apiGet<PlaybookSpeakingPart3Sample[]>("/api/playbook/pack/speaking-part3-samples/batch-02.json"),
      ])
        .then((batches) => setSp3Samples(batches.flat()))
        .catch(() => undefined);
    }
  }, [part, sp1Samples.length, sp3Samples.length]);

  const templates = part === "part1" ? sp1Templates : part === "part2" ? sp2Templates : sp3Templates;
  const groups = Array.from(
    new Map(templates.map((t) => [t.groupKey, { key: t.groupKey, titleVi: t.groupTitleVi }])).values(),
  );
  const currentGroupKey = groups.some((g) => g.key === selectedGroup) ? selectedGroup : groups[0]?.key ?? "";
  const activeTpl =
    templates.find((t) => t.groupKey === currentGroupKey && t.level === selectedLevel) ??
    templates.find((t) => t.groupKey === currentGroupKey && t.isRecommendedDefault) ??
    templates.find((t) => t.groupKey === currentGroupKey);

  const activeState = activeTpl ? statesMap.get(`template:${activeTpl.id}`) : undefined;
  const matchedSp1 = sp1Samples.filter((s) => s.groupKey === currentGroupKey).slice(0, 10);
  const matchedSp3 = sp3Samples.filter((s) => s.groupKey === currentGroupKey).slice(0, 8);
  const customForPart = userTemplates.filter(
    (u) => u.skill === (part === "part1" ? "speaking_part_1" : part === "part2" ? "speaking_part_2" : "speaking_part_3"),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          { id: "part1", label: "Speaking Part 1 (6 khung trả lời nhanh)" },
          { id: "part2", label: "Speaking Part 2 (4 khung kể & mô tả)" },
          { id: "part3", label: "Speaking Part 3 (7 khung thảo luận)" },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPart(p.id as typeof part);
              setSelectedGroup("");
              setShowSamples(false);
            }}
            className={`min-h-[38px] px-3 py-1.5 rounded-md border font-medium cursor-pointer ${
              part === p.id
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--ink-secondary)]"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 space-y-2">
          {groups.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => {
                setSelectedGroup(g.key);
                setShowSamples(false);
              }}
              className={`w-full text-left p-3 rounded-md border cursor-pointer ${
                g.key === currentGroupKey
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="font-semibold text-sm">{g.titleVi}</div>
            </button>
          ))}

          {customForPart.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">Khung riêng của bạn</div>
              {customForPart.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onEditUserTemplate(u)}
                  className="w-full text-left p-2.5 rounded border border-[var(--accent-secondary)] bg-[var(--bg-subtle)] text-xs cursor-pointer"
                >
                  <div className="font-semibold">{u.title}</div>
                  <div className="text-[var(--ink-muted)]">v{u.currentVersion} | Bấm để sửa</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {activeTpl && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="text-xs font-mono-num text-[var(--accent-primary)]">{activeTpl.levelLabelVi}</div>
                  <h2 className="text-lg font-bold">{activeTpl.groupTitleVi}</h2>
                  <p className="text-xs text-[var(--ink-secondary)] mt-1">{activeTpl.explanationVi}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {([1, 2, 3] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedLevel(lvl)}
                      className={`min-h-[34px] px-2.5 py-1 rounded border cursor-pointer ${
                        selectedLevel === lvl
                          ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                          : "bg-[var(--bg-canvas)] border-[var(--border-strong)]"
                      }`}
                    >
                      Cấp {lvl}
                    </button>
                  ))}
                </div>
              </div>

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
                    <span>{activeState?.roleTag === "default" ? "Khung mặc định" : "Chọn làm mặc định"}</span>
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
                    <span>Tùy chỉnh khung</span>
                  </Button>
                </div>
                <Button size="sm" onClick={() => onStartPracticeTemplate(activeTpl)}>
                  <Play className="w-3.5 h-3.5" />
                  <span>Luyện biến tấu</span>
                </Button>
              </div>

              <div className="space-y-2">
                {activeTpl.sections.map((sec, idx) => (
                  <div key={sec.key} className="p-3 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--accent-primary)]">
                        {idx + 1}. {sec.labelVi}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakEnglishText(sec.templateEn.replace(/\[[^\]]+\]/g, "something"))}
                        aria-label={`Nghe mẫu ${sec.labelVi}`}
                        className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="font-editorial text-sm sm:text-base">{renderTemplateWithSlots(sec.templateEn)}</div>
                    {bilingualMode !== "independent" && bilingualMode !== "exam" && (
                      <div className="text-xs text-[var(--ink-secondary)]">{sec.translationVi}</div>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <strong className="text-[var(--semantic-ok)]">Khi nào dùng:</strong> {activeTpl.whenToUseVi}
                </div>
                <div className="p-2.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <strong className="text-[var(--semantic-error)]">Tránh lạm dụng:</strong> {activeTpl.whenNotToUseVi}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                <Button variant="secondary" size="sm" onClick={() => setShowSamples((s) => !s)}>
                  {showSamples ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  <span>{showSamples ? "Ẩn câu trả lời tham khảo" : "Mở ví dụ & câu trả lời tự nhiên"}</span>
                </Button>

                {showSamples && (
                  <div className="space-y-3 p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">Câu hỏi ví dụ: {activeTpl.appliedExample.promptEn}</span>
                      <button
                        type="button"
                        onClick={() => speakEnglishText(activeTpl.appliedExample.filledOutputEn)}
                        aria-label="Nghe câu trả lời mẫu"
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                    <BilingualTextBlock
                      en={activeTpl.appliedExample.filledOutputEn}
                      vi={activeTpl.appliedExample.filledSentences.map((s) => s.vi).join(" ")}
                      sentences={activeTpl.appliedExample.filledSentences}
                      mode={bilingualMode}
                      beginnerSupport={beginnerSupport}
                      isSubmitted
                      enableSentenceToggle
                      enClassName="font-editorial text-sm"
                    />

                    {part === "part1" && matchedSp1.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                        <div className="text-xs font-semibold text-[var(--accent-primary)]">
                          Câu trả lời Part 1 cùng dạng ({matchedSp1.length} câu mẫu):
                        </div>
                        {matchedSp1.map((s) => (
                          <div key={s.id} className="p-2.5 rounded bg-[var(--bg-subtle)] text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <strong>{s.questionEn}</strong>
                              <button
                                type="button"
                                onClick={() => speakEnglishText(s.answerEn)}
                                aria-label={`Nghe ${s.questionEn}`}
                                className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="text-[var(--ink-secondary)]">{s.questionVi}</div>
                            <div className="font-editorial text-sm text-[var(--ink-primary)]">{s.answerEn}</div>
                            {bilingualMode !== "independent" && bilingualMode !== "exam" && (
                              <div className="text-[var(--ink-secondary)]">{s.answerVi}</div>
                            )}
                            <div className="text-[var(--ink-muted)]">
                              Phân tách: Trả lời thẳng ({s.breakdown.directVi}) | Lý do ({s.breakdown.reasonVi})
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {part === "part3" && matchedSp3.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                        <div className="text-xs font-semibold text-[var(--accent-primary)]">
                          Câu trả lời Part 3 tự nhiên cùng dạng ({matchedSp3.length} câu):
                        </div>
                        {matchedSp3.map((s) => (
                          <div key={s.id} className="p-2.5 rounded bg-[var(--bg-subtle)] text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <strong>{s.questionEn}</strong>
                              <button
                                type="button"
                                onClick={() => speakEnglishText(s.answerEn)}
                                aria-label={`Nghe ${s.questionEn}`}
                                className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="text-[var(--ink-secondary)]">{s.questionVi}</div>
                            <BilingualTextBlock
                              en={s.answerEn}
                              vi={s.sentences.map((x) => x.vi).join(" ")}
                              sentences={s.sentences}
                              mode={bilingualMode}
                              isSubmitted
                              enableSentenceToggle
                              enClassName="font-editorial text-sm"
                            />
                            <div className="text-[var(--ink-muted)]">
                              Cụm giảm độ tuyệt đối: {s.hedgingPhrases.join(", ")} | Logic: {s.ideaLogicVi}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
