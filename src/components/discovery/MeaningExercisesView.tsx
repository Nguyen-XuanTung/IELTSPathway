import { useMemo, useState } from "react";
import type { DiscoveryVisualAsset, MeaningExerciseItem } from "@shared/schemas/discovery";
import { Button, Card } from "../ui/Primitives";
import { DiscoveryVisualSvg } from "./DiscoveryVisualSvg";

const TYPE_LABELS: Record<string, string> = {
  all: "Tất cả 10 dạng bài hiểu ý",
  picture_matching: "Picture matching (Ghép hình)",
  situation_matching: "Situation matching (Chọn tình huống)",
  paraphrase_matching: "Paraphrase matching (Câu đồng nghĩa)",
  event_ordering: "Event ordering (Thứ tự sự kiện)",
  cause_and_effect: "Cause & effect (Nguyên nhân - kết quả)",
  prediction: "Prediction (Dự đoán diễn biến)",
  inference: "Inference (Suy luận)",
  retelling: "Retelling (Chọn bản kể lại đúng)",
  meaning_recall: "Meaning recall (Nhớ cách diễn đạt)",
  contextual_completion: "Contextual completion (Điền cụm vào ngữ cảnh)",
};

export function MeaningExercisesView({
  exercises,
  visualMap,
}: {
  exercises: MeaningExerciseItem[];
  visualMap: Map<string, DiscoveryVisualAsset>;
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [idx, setIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState("");
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });

  const filtered = useMemo(
    () => (typeFilter === "all" ? exercises : exercises.filter((e) => e.type === typeFilter)),
    [exercises, typeFilter],
  );
  const current = filtered[idx] ?? filtered[0];
  const mainVisual = current?.visualId ? visualMap.get(current.visualId) : undefined;

  function checkAnswer() {
    if (!current || !selectedOpt || checked) return;
    setChecked(true);
    setScore((s) => ({
      correct: s.correct + (selectedOpt === current.correctOptionId ? 1 : 0),
      total: s.total + 1,
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          aria-label="Chọn dạng bài luyện hiểu ý"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setIdx(0);
            setSelectedOpt("");
            setChecked(false);
          }}
          className="min-h-[40px] px-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        >
          {Object.entries(TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>

        <div className="text-xs font-mono-num text-[var(--ink-secondary)]">
          Kết quả phiên hiện tại: {score.correct}/{score.total} | Kho bài: {filtered.length}
        </div>
      </div>

      {current ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span>
              Bài {idx + 1} / {filtered.length} | {TYPE_LABELS[current.type] ?? current.type} | Cấp:{" "}
              {current.level}
            </span>
            <span className="font-medium text-[var(--accent-primary)]">
              Cụm trọng tâm: {current.targetChunkEn}
            </span>
          </div>

          {mainVisual && <DiscoveryVisualSvg visual={mainVisual} />}

          <div className="p-3 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm">
            {current.contextEn}
          </div>

          <div className="space-y-1">
            <div className="font-bold text-base text-[var(--ink-primary)]">{current.promptEn}</div>
            <div className="text-xs text-[var(--ink-secondary)]">{current.promptVi}</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {current.options.map((opt) => {
              const optVis = opt.visualId ? visualMap.get(opt.visualId) : undefined;
              const isSelected = selectedOpt === opt.id;
              const isRight = checked && opt.id === current.correctOptionId;
              const isWrong = checked && isSelected && opt.id !== current.correctOptionId;

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => !checked && setSelectedOpt(opt.id)}
                  className={`text-left p-3 rounded border space-y-2 transition-colors cursor-pointer ${
                    isRight
                      ? "border-[var(--semantic-ok)] bg-[var(--semantic-ok)]/10"
                      : isWrong
                        ? "border-[var(--semantic-error)] bg-[var(--semantic-error)]/10"
                        : isSelected
                          ? "border-[var(--accent-primary)] bg-[var(--bg-subtle)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <div className="text-sm font-medium">
                    <span className="font-mono-num mr-1.5 uppercase">{opt.id}.</span>
                    {opt.textEn}
                  </div>
                  {optVis && <DiscoveryVisualSvg visual={optVis} />}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button size="sm" onClick={checkAnswer} disabled={!selectedOpt || checked}>
              Kiểm tra đáp án
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={idx >= filtered.length - 1}
              onClick={() => {
                setIdx((i) => Math.min(filtered.length - 1, i + 1));
                setSelectedOpt("");
                setChecked(false);
              }}
            >
              Bài tiếp theo
            </Button>
          </div>

          {checked && (
            <div className="p-3 rounded bg-[var(--bg-subtle)] text-sm space-y-1">
              <div className="font-semibold">
                {selectedOpt === current.correctOptionId
                  ? "Chính xác."
                  : `Chưa chính xác (Đáp án đúng: ${current.correctOptionId.toUpperCase()}).`}
              </div>
              <div>{current.explanationSimpleEn}</div>
              <div className="text-xs text-[var(--ink-secondary)]">{current.explanationVi}</div>
            </div>
          )}
        </Card>
      ) : (
        <Card className="p-4 text-sm">Đang tải ngân hàng bài luyện hiểu ngữ cảnh...</Card>
      )}
    </div>
  );
}
