import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, ArrowRight } from "lucide-react";
import type { WritingTask2IdeaMap } from "@shared/schemas/visuals";
import { IdeaMapSvg } from "../visuals/IdeaMapSvg";
import { Button, Card } from "../ui/Primitives";
import { InteractiveEnglishText } from "../bilingual/BilingualEngine";

type Branch = WritingTask2IdeaMap["branches"][number];

export function IdeaBuilderPanel({
  initialMap,
  onInsertToEssay,
}: {
  initialMap: WritingTask2IdeaMap;
  onInsertToEssay: (snippet: string) => void;
}) {
  const [mapState, setMapState] = useState<WritingTask2IdeaMap>(initialMap);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [newClaimVi, setNewClaimVi] = useState("");
  const [newReasonVi, setNewReasonVi] = useState("");
  const [newStance, setNewStance] = useState<Branch["stance"]>("supporting");
  const [bridgeInputVi, setBridgeInputVi] = useState(initialMap.vietToEnBridge.simpleIdeaVi);
  const [bridgeSentenceEn, setBridgeSentenceEn] = useState(initialMap.vietToEnBridge.clearSentenceEn);
  const [bridgeParagraphEn, setBridgeParagraphEn] = useState(initialMap.vietToEnBridge.developedParagraphEn);

  useEffect(() => {
    setMapState(initialMap);
    setBridgeInputVi(initialMap.vietToEnBridge.simpleIdeaVi);
    setBridgeSentenceEn(initialMap.vietToEnBridge.clearSentenceEn);
    setBridgeParagraphEn(initialMap.vietToEnBridge.developedParagraphEn);
  }, [initialMap]);

  function addBranch() {
    if (!newClaimVi.trim() || !newReasonVi.trim()) return;
    const next: Branch = {
      id: `custom-${Date.now()}`,
      stance: newStance,
      claimVi: newClaimVi.trim(),
      claimEn: newClaimVi.trim(),
      reasonVi: newReasonVi.trim(),
      explanationEn: newReasonVi.trim(),
      exampleKind: "hypothetical",
      exampleEn: "For instance, governments could pilot this policy in one city first.",
      resultEn: "This helps verify real outcomes before scaling nationwide.",
    };
    setMapState((m) => ({ ...m, branches: [...m.branches, next] }));
    setNewClaimVi("");
    setNewReasonVi("");
  }

  function moveBranch(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= mapState.branches.length) return;
    setMapState((m) => {
      const next = [...m.branches];
      const tmp = next[idx]!;
      next[idx] = next[target]!;
      next[target] = tmp;
      return { ...m, branches: next };
    });
  }

  function removeBranch(id: string) {
    if (mapState.branches.length <= 1) return;
    setMapState((m) => ({ ...m, branches: m.branches.filter((b) => b.id !== id) }));
  }

  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <div className="text-sm font-semibold text-[var(--accent-primary)]">
          Phân tích đề và xây dựng ý tưởng (Idea Builder)
        </div>
        <div className="text-xs text-[var(--ink-secondary)]">
          <strong>Từ khóa:</strong> {mapState.keywords.join(", ")} |{" "}
          <strong>Phạm vi:</strong> {mapState.scopeVi}
        </div>
        <div className="text-xs text-[var(--ink-secondary)]">
          <strong>Yêu cầu trả lời:</strong> {mapState.requirementVi} |{" "}
          <strong>Hướng viết:</strong> {mapState.recommendedApproachVi}
        </div>
      </div>

      {/* Fast path for blocked writers: Practical angles + Vietnamese-to-English bridge upfront */}
      <div className="space-y-2">
        <div className="text-xs font-semibold">Bí ý tưởng? Chọn nhanh 1 hướng suy nghĩ thực tế:</div>
        <div className="space-y-1.5">
          {mapState.branches.slice(0, 3).map((br, idx) => (
            <div
              key={br.id}
              className="p-2.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <span className="font-semibold text-[var(--accent-primary)]">
                  Hướng {idx + 1} ({br.stance}): {br.claimVi}
                </span>
                <div className="text-[var(--ink-secondary)]">{br.claimEn}</div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  onInsertToEssay(`${br.claimEn} ${br.explanationEn} ${br.exampleEn}`)
                }
              >
                <span>Chèn hướng này</span>
                <ArrowRight className="w-3 h-3" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="p-3 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs space-y-2">
        <div className="font-semibold text-[var(--accent-primary)]">
          Chuyển ý tiếng Việt sang câu tiếng Anh rõ ràng
        </div>
        <div>
          <label htmlFor="bridge-vi" className="block text-[var(--ink-muted)] mb-1">Ý tiếng Việt:</label>
          <input
            id="bridge-vi"
            type="text"
            value={bridgeInputVi}
            onChange={(e) => setBridgeInputVi(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
          />
        </div>
        <div>
          <label htmlFor="bridge-en" className="block text-[var(--ink-muted)] mb-1">Câu tiếng Anh rõ nghĩa (chỉnh sửa tự do):</label>
          <input
            id="bridge-en"
            type="text"
            value={bridgeSentenceEn}
            onChange={(e) => setBridgeSentenceEn(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => onInsertToEssay(bridgeSentenceEn)}>
            Chèn câu tiếng Anh vào bài
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowAdvanced((v) => !v)}>
            {showAdvanced ? "Thu gọn sơ đồ nhánh" : "Mở rộng sơ đồ và tùy chỉnh nhánh"}
          </Button>
        </div>
      </div>

      {showAdvanced && (
        <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
          <IdeaMapSvg map={mapState} />
          <div className="space-y-2">
            <div className="text-xs font-semibold">Danh sách đầy đủ và đổi thứ tự đoạn</div>
            {mapState.branches.map((br, idx) => (
              <div
                key={br.id}
                className="p-2.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--accent-primary)]">
                    Nhánh {idx + 1} ({br.stance}): {br.claimVi}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Đưa nhánh lên"
                      onClick={() => moveBranch(idx, -1)}
                      className="p-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Đưa nhánh xuống"
                      onClick={() => moveBranch(idx, 1)}
                      className="p-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Xóa nhánh"
                      onClick={() => removeBranch(br.id)}
                      className="p-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--semantic-error)] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="text-[var(--ink-secondary)] space-y-1">
                  <div>
                    <strong>Giải thích:</strong>{" "}
                    <InteractiveEnglishText
                      text={br.explanationEn}
                      contextLabel="Idea Builder"
                      className="inline"
                    />
                  </div>
                  <div>
                    <strong>Ví dụ:</strong>{" "}
                    <InteractiveEnglishText
                      text={br.exampleEn}
                      contextLabel="Idea Builder Ví dụ"
                      className="inline"
                    />
                  </div>
                </div>
              </div>
            ))}

            <div className="p-2.5 rounded border border-dashed border-[var(--border-strong)] space-y-2 text-xs">
              <div className="font-medium">Thêm ý tưởng riêng của bạn</div>
              <div className="grid sm:grid-cols-3 gap-2">
                <select
                  value={newStance}
                  onChange={(e) => setNewStance(e.target.value as Branch["stance"])}
                  className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                >
                  <option value="supporting">Ủng hộ</option>
                  <option value="opposing">Phản đối</option>
                  <option value="balanced">Cân bằng</option>
                  <option value="cause">Nguyên nhân</option>
                  <option value="effect">Hệ quả</option>
                  <option value="solution">Giải pháp</option>
                </select>
                <input
                  type="text"
                  value={newClaimVi}
                  onChange={(e) => setNewClaimVi(e.target.value)}
                  placeholder="Luận điểm ngắn..."
                  className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] sm:col-span-2"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newReasonVi}
                  onChange={(e) => setNewReasonVi(e.target.value)}
                  placeholder="Lý do hoặc ví dụ cụ thể..."
                  className="flex-1 px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                />
                <Button variant="secondary" size="sm" onClick={addBranch}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm nhánh</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <label htmlFor="bridge-para" className="block text-[var(--ink-muted)]">
              Đoạn phát triển tham khảo (dùng để tham khảo cách giải thích, không học thuộc):
            </label>
            <textarea
              id="bridge-para"
              rows={3}
              value={bridgeParagraphEn}
              onChange={(e) => setBridgeParagraphEn(e.target.value)}
              className="w-full p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            />
            <div className="text-[var(--ink-muted)]">
              <strong>Từ vựng chủ đề gợi ý (bấm vào từ để tra nghĩa & lưu):</strong>{" "}
              <InteractiveEnglishText
                text={mapState.topicVocabulary.join(", ")}
                contextLabel="Topic Vocabulary Idea Builder"
                className="inline"
              />
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
