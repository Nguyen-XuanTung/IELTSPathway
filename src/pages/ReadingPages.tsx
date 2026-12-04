import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiGet } from "../lib/api";
import type { ReadingFullTest, ReadingPassage } from "@shared/schemas/content";
import type { ReadingSkillDrill } from "@shared/schemas/visuals";
import { normalizeAnswer } from "@shared/utils/text";
import { Button, Card, DifficultyTag, Tabs } from "../components/ui/Primitives";
import { ReadingSplitWorkspace } from "../components/reading/ReadingSplitWorkspace";

export function ReadingAcademyPage() {
  const [passages, setPassages] = useState<
    {
      id: string;
      title: string;
      subtitle: string;
      difficulty: string;
      questionCount: number;
      questionTypes: string[];
    }[]
  >([]);
  const [tests, setTests] = useState<ReadingFullTest[]>([]);
  const [skillDrills, setSkillDrills] = useState<ReadingSkillDrill[]>([]);
  const [activeSkillIdx, setActiveSkillIdx] = useState(0);
  const [drillAnswers, setDrillAnswers] = useState<Record<string, string>>({});
  const [drillChecked, setDrillChecked] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<"passages" | "tests" | "skills" | "guide">("passages");
  const [qType, setQType] = useState("all");

  useEffect(() => {
    apiGet<{ items: typeof passages; tests: ReadingFullTest[] }>(
      `/api/content/reading?questionType=${qType}`,
    ).then((r) => {
      setPassages(r.items);
      setTests(r.tests);
    });
  }, [qType]);

  useEffect(() => {
    apiGet<{ items: ReadingSkillDrill[] }>("/api/content/reading-skills")
      .then((r) => setSkillDrills(r.items ?? []))
      .catch(() => setSkillDrills([]));
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Reading Academy</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {passages.length} bài đọc độc lập và {tests.length} bộ Full Test 40 câu (60 phút), bao phủ toàn bộ 14 dạng câu hỏi IELTS Academic Reading.
          </p>
        </div>

        <Tabs
          tabs={[
            { id: "passages", label: `Bài đọc đơn (${passages.length})` },
            { id: "tests", label: `Full Test 40 câu (${tests.length})` },
            { id: "skills", label: `Kỹ năng đọc hiểu nền tảng (${skillDrills.length})` },
            { id: "guide", label: "Chiến thuật & TFNG" },
          ]}
          active={tab}
          onChange={(t) => setTab(t as "passages" | "tests" | "skills" | "guide")}
        />
      </div>

      {tab === "skills" && (
        <div className="space-y-4">
          {skillDrills.length === 0 ? (
            <div className="text-sm text-[var(--ink-muted)]">Đang tải 10 bài luyện kỹ năng đọc hiểu nền tảng...</div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {skillDrills.map((sk, idx) => (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => setActiveSkillIdx(idx)}
                    className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                      idx === activeSkillIdx
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {idx + 1}. {sk.title}
                  </button>
                ))}
              </div>
              {skillDrills[activeSkillIdx] && (
                <Card className="space-y-4">
                  <div>
                    <h2 className="text-lg font-bold">{skillDrills[activeSkillIdx]!.title}</h2>
                    <p className="text-sm text-[var(--ink-primary)] mt-1">
                      {skillDrills[activeSkillIdx]!.explanationVi}
                    </p>
                    <div className="text-xs text-[var(--semantic-warn)] mt-1.5">
                      <strong>Bẫy hay gặp ở band 5.5:</strong> {skillDrills[activeSkillIdx]!.pitfallVi}
                    </div>
                  </div>
                  <div className="space-y-3">
                    {skillDrills[activeSkillIdx]!.items.map((item, qIdx) => {
                      const key = `${skillDrills[activeSkillIdx]!.id}-${item.id}`;
                      const ans = drillAnswers[key] ?? "";
                      const isChecked = drillChecked[key] ?? false;
                      const isOk = item.acceptedAnswers.some(
                        (a) => normalizeAnswer(a) === normalizeAnswer(ans),
                      );
                      return (
                        <div key={item.id} className="p-3 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2 text-sm">
                          <div className="font-editorial leading-relaxed bg-[var(--bg-surface)] p-2.5 rounded border border-[var(--border-subtle)]">
                            {item.miniTextEn}
                          </div>
                          <div className="font-medium">
                            Bài {qIdx + 1}: {item.questionPrompt}
                          </div>
                          {item.options ? (
                            <div className="flex flex-wrap gap-2">
                              {item.options.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setDrillAnswers((p) => ({ ...p, [key]: opt }))}
                                  className={`px-2.5 py-1 rounded border text-xs cursor-pointer ${
                                    ans === opt
                                      ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                                      : "bg-[var(--bg-canvas)] border-[var(--border-strong)]"
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <input
                              type="text"
                              value={ans}
                              onChange={(e) => setDrillAnswers((p) => ({ ...p, [key]: e.target.value }))}
                              placeholder="Nhập đáp án ngắn..."
                              className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                            />
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setDrillChecked((p) => ({ ...p, [key]: true }))}
                          >
                            Kiểm tra câu {qIdx + 1}
                          </Button>
                          {isChecked && (
                            <div className={`text-xs ${isOk ? "text-[var(--semantic-ok)]" : "text-[var(--semantic-error)]"}`}>
                              {isOk ? "Chính xác. " : `Đáp án đúng: ${item.acceptedAnswers[0]}. `}
                              {item.explanationVi}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {tab === "guide" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <Card className="space-y-2">
            <h2 className="text-lg font-semibold">Phân biệt chuẩn True / False / Not Given</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[var(--ink-secondary)]">
              <li><strong>TRUE:</strong> Ý trong bài đọc xác nhận trùng khớp với nhận định của câu hỏi (thường diễn đạt bằng paraphrase).</li>
              <li><strong>FALSE:</strong> Bài đọc có thông tin đối lập trực tiếp hoặc phủ định nhận định trong câu hỏi.</li>
              <li><strong>NOT GIVEN:</strong> Bài đọc không cung cấp đủ thông tin để khẳng định đúng hay sai; không tự suy diễn theo kiến thức bên ngoài.</li>
            </ul>
          </Card>
          <Card className="space-y-2">
            <h2 className="text-lg font-semibold">Quy trình Skimming, Scanning và soi bằng chứng</h2>
            <p className="text-[var(--ink-secondary)]">
              Đọc nhanh tiêu đề và câu đầu mỗi đoạn để lập bản đồ vị trí (Skimming), dùng từ khóa cố định như tên riêng/năm/số để định vị đoạn chứa thông tin (Scanning), rồi đọc kỹ từng từ giới hạn (only, always, most) để tránh bẫy distractor.
            </p>
          </Card>
        </div>
      )}

      {tab === "passages" && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {[
              "all",
              "tfng",
              "ynng",
              "multiple_choice",
              "matching_headings",
              "matching_information",
              "matching_features",
              "matching_sentence_endings",
              "sentence_completion",
              "summary_completion",
              "note_completion",
              "table_completion",
              "flow_chart_completion",
              "diagram_label_completion",
              "short_answer",
            ].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setQType(t)}
                className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                  qType === t
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                {t === "all" ? "Tất cả dạng câu hỏi" : t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {passages.map((p) => (
              <Card key={p.id} className="flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                      {p.questionCount} câu
                    </span>
                    <DifficultyTag band={p.difficulty} />
                  </div>
                  <h2 className="text-base font-bold">{p.title}</h2>
                  <p className="text-xs text-[var(--ink-secondary)]">{p.subtitle}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {p.questionTypes.map((qt) => (
                      <span
                        key={qt}
                        className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                      >
                        {qt}
                      </span>
                    ))}
                  </div>
                </div>
                <Link
                  to={`/reading/workspace/${p.id}`}
                  className="block text-center py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm font-medium"
                >
                  Mở phòng luyện Reading
                </Link>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === "tests" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tests.map((test) => (
            <Card key={test.id} className="flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono-num">
                    {test.totalQuestions} câu | {test.durationMinutes} phút
                  </span>
                  <DifficultyTag band={test.difficulty} />
                </div>
                <h2 className="text-base font-bold">{test.title}</h2>
              </div>
              <Link
                to={`/reading/workspace/${test.id}`}
                className="block text-center py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm font-medium"
              >
                Bắt đầu làm Full Test
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReadingWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [payload, setPayload] = useState<
    | { kind: "passage"; passage: ReadingPassage }
    | { kind: "full_test"; test: ReadingFullTest; passages: ReadingPassage[] }
    | {
        kind: "unseen_readiness";
        test: { id: string; title: string; durationMinutes: number; heldOutNoticeVi?: string };
        passages: ReadingPassage[];
      }
    | null
  >(null);

  useEffect(() => {
    if (!id) return;
    if (id === "unseen-rt-01") {
      apiGet<{
        kind: "unseen_readiness";
        test: { id: string; title: string; durationMinutes: number; heldOutNoticeVi?: string };
        passages: ReadingPassage[];
      }>("/api/reading/unseen").then(setPayload);
      return;
    }
    apiGet<
      | { kind: "passage"; passage: ReadingPassage }
      | { kind: "full_test"; test: ReadingFullTest; passages: ReadingPassage[] }
    >(`/api/content/reading/${id}`).then(setPayload);
  }, [id]);

  if (!payload) return <div className="p-6 text-sm">Đang tải bài đọc...</div>;

  if (payload.kind === "unseen_readiness") {
    return (
      <ReadingSplitWorkspace
        passages={payload.passages}
        targetId={payload.test.id}
        title={payload.test.title}
        kind="full_test"
        durationMinutes={payload.test.durationMinutes}
        submitPath="/api/reading/unseen/submit"
        heldOutNoticeVi={payload.test.heldOutNoticeVi}
      />
    );
  }

  if (payload.kind === "full_test") {
    return (
      <ReadingSplitWorkspace
        passages={payload.passages}
        targetId={payload.test.id}
        title={payload.test.title}
        kind="full_test"
        durationMinutes={payload.test.durationMinutes}
      />
    );
  }

  return (
    <ReadingSplitWorkspace
      passages={[payload.passage]}
      targetId={payload.passage.id}
      title={payload.passage.title}
      kind="passage"
      durationMinutes={payload.passage.recommendedMinutes}
    />
  );
}
