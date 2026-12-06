import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Volume2, Plus, Trash2, Eye, EyeOff, RefreshCw } from "lucide-react";
import { apiDelete, apiGet, apiPost } from "../lib/api";
import type {
  PronunciationLesson,
  SpeakingPart1Group,
  SpeakingPart2Card,
  SpeakingPart3Question,
} from "@shared/schemas/content";
import type { PronunciationVisualSpec, VisualSpeakingScenario } from "@shared/schemas/visuals";
import type { SpeakingReviewPayload } from "@shared/schemas/ai";
import type {
  PronunciationTranslation,
  SpeakingPart1Translation,
  SpeakingPart2Translation,
  SpeakingPart3Translation,
} from "@shared/schemas/bilingual";
import { AlertBanner, BandBadge, Button, Card, DifficultyTag, Tabs, Timer } from "../components/ui/Primitives";
import { SpeakingRecorder } from "../components/speaking/SpeakingRecorder";
import { VisualSpeakingSceneSvg } from "../components/visuals/VisualSpeakingSceneSvg";
import { PronunciationVisualSvg } from "../components/visuals/PronunciationVisualSvg";
import { speakEnglishText } from "../lib/speech";
import { useAppContext } from "../context/AppContext";
import { useItemTranslation } from "../lib/translations";
import {
  BilingualModeBar,
  BilingualTextBlock,
  TopErrorList,
} from "../components/bilingual/BilingualEngine";
import { PlaybookSpeakingAssistant } from "../components/playbook/PlaybookSpeakingAssistant";

interface StoryItem {
  id: string;
  category: string;
  title: string;
  storyNotesVi: string;
  englishKeywords: string[];
  linkedCueCards: string[];
  updatedAt: string;
}

const SPEAKING_8_GUIDED_STEPS = [
  "1. Hiểu câu hỏi",
  "2. Nghĩ ý nhanh",
  "3. Trả lời thẳng",
  "4. Giải thích lý do",
  "5. Đưa ví dụ thật",
  "6. Mở rộng tự nhiên",
  "7. Cứu khi bí từ",
  "8. Sửa và nói lại",
];

function Speaking8StepGuideBar() {
  return (
    <div className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs space-y-1.5">
      <div className="font-semibold text-[var(--accent-primary)]">
        Khung 8 bước luyện nói tự nhiên (không học vẹt)
      </div>
      <div className="flex flex-wrap gap-1.5">
        {SPEAKING_8_GUIDED_STEPS.map((st) => (
          <span
            key={st}
            className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-secondary)]"
          >
            {st}
          </span>
        ))}
      </div>
    </div>
  );
}

const SPEAKING_11_SKILLS: { title: string; guideVi: string; exampleEn: string }[] = [
  { title: "1. Trả lời thẳng câu hỏi rồi mới mở rộng", guideVi: "Nói ngay câu trả lời chính trong 1 câu đầu tiên ở Part 1, sau đó thêm 1 câu lý do hoặc ví dụ ngắn.", exampleEn: "Yes, I quite enjoy cooking at home because it lets me control the ingredients." },
  { title: "2. Mở rộng theo cặp Lý do + Hệ quả", guideVi: "Tránh trả lời một từ (Yes/No) nhưng cũng không lan man 1 phút cho câu hỏi Part 1.", exampleEn: "So overall, cycling to work helps me save money while keeping fit." },
  { title: "3. Tự sửa lỗi mượt mà trong khi nói", guideVi: "Nếu lỡ chia sai thì hoặc nhầm từ, sửa nhẹ bằng 'sorry, I mean...' hoặc 'actually...' thay vì im lặng hoảng hốt.", exampleEn: "Last weekend I go... sorry, I went to a quiet bookstore near my house." },
  { title: "4. Câu giờ tự nhiên không học vẹt", guideVi: "Dùng cụm suy nghĩ thật thay vì 'That is an interesting question' lặp lại ở mọi câu.", exampleEn: "Let me think for a second about how things used to be when I was younger." },
  { title: "5. Lập dàn ý Part 2 trong 60 giây bằng từ khóa", guideVi: "Chỉ ghi 6 đến 8 cụm từ ngắn theo trình tự Quá khứ - Hiện tại - Cảm nghĩ để còn nhìn giám khảo và giữ mạch tự nhiên.", exampleEn: "2022 / Da Nang / rain / helpful local host / calmer mindset" },
  { title: "6. Tái sử dụng câu chuyện thật cho nhiều đề Part 2", guideVi: "Một kỷ niệm thật có thể xoay thành: một chuyến đi, một người tử tế, một lần gặp rắc rối, hoặc một bài học đáng nhớ.", exampleEn: "Adjust the opening frame to match the prompt while keeping the vivid middle details." },
  { title: "7. Giảm mức tuyệt đối trong Part 3 (Hedging)", guideVi: "Tránh khẳng định cực đoan kiểu 'all people' hay 'always'; dùng 'tend to', 'in many cases', 'generally speaking'.", exampleEn: "Generally speaking, older generations tend to prefer face-to-face service." },
  { title: "8. So sánh đối tượng hoặc bối cảnh rõ ràng", guideVi: "Khi Part 3 hỏi về xã hội, tách theo độ tuổi, thành thị vs nông thôn, hoặc trước đây vs hiện tại.", exampleEn: "In major cities public transit is convenient, whereas rural areas still rely on private bikes." },
  { title: "9. Nhượng bộ cân bằng hai mặt vấn đề", guideVi: "Thừa nhận mặt còn lại trước khi giữ lập trường của em giúp bài nói Part 3 trưởng thành hơn.", exampleEn: "Although automation creates short-term job pressure, it also removes repetitive manual work." },
  { title: "10. Ngắt cụm ý (Chunking) và nhấn từ mang nghĩa", guideVi: "Ngắt nhịp ở cuối mỗi cụm nghĩa để người nghe dễ theo dõi, tránh nói một hơi dài không ngắt.", exampleEn: "When I first moved to Hanoi / the traffic felt overwhelming / yet I gradually adapted." },
  { title: "11. Xoay sở khi bí từ vựng (Paraphrasing on the fly)", guideVi: "Quên một danh từ khó thì mô tả chức năng hoặc đưa ví dụ cụ thể thay vì đứng hình im lặng.", exampleEn: "A small kitchen machine that blends vegetables quickly." },
];

export function SpeakingPart1Page() {
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();
  const [groups, setGroups] = useState<SpeakingPart1Group[]>([]);
  const [selected, setSelected] = useState<SpeakingPart1Group | null>(null);
  const [openModels, setOpenModels] = useState<Record<string, boolean>>({});
  const { data: groupTr } = useItemTranslation<SpeakingPart1Translation>(selected?.id);

  useEffect(() => {
    apiGet<{ items: SpeakingPart1Group[] }>("/api/content/speaking/part-1").then((r) => {
      setGroups(r.items);
      if (r.items[0]) setSelected(r.items[0]);
    });
  }, []);

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Speaking Part 1 Academy</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {groups.length} nhóm chủ đề giao tiếp tự nhiên: trả lời trực diện, thêm lý do hoặc ví dụ ngắn mà không học vẹt.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/playbook/speaking" className="px-3 py-1.5 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)] text-sm">
            Khung Speaking
          </Link>
          <Link to="/speaking/studio" className="px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm">
            Mở Speaking Studio
          </Link>
        </div>
      </div>

      <Speaking8StepGuideBar />

      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-2 max-h-[70vh] overflow-y-auto">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelected(g)}
              className={`w-full text-left p-3 rounded border cursor-pointer ${
                selected?.id === g.id
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="font-semibold text-sm">{g.title}</div>
              <div className="text-xs text-[var(--ink-muted)]">{g.questions.length} câu hỏi</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {selected &&
            selected.questions.map((q) => {
              const qTr = groupTr?.questions.find((tq) => tq.id === q.id);
              return (
                <Card key={q.id} className="space-y-2.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <BilingualTextBlock
                        en={q.questionEn}
                        vi={qTr?.questionVi}
                        mode={bilingualMode}
                        beginnerSupport={beginnerSupport}
                        annotations={groupTr?.usefulPhrases}
                        contextLabel={`Speaking Part 1: ${selected.title}`}
                        enClassName="font-semibold text-base"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglishText(q.questionEn)}
                      aria-label="Nghe câu hỏi"
                      className="p-1.5 rounded hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-[var(--ink-secondary)]">
                    <strong>Chiến thuật:</strong> {q.strategyVi}
                  </div>
                  <div className="text-xs text-[var(--ink-secondary)]">
                    <strong>Gợi ý triển khai ý:</strong> {q.sampleIdeaPointsVi.join(" | ")}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Link
                      to={`/speaking/studio?part=part_1&id=${encodeURIComponent(q.id)}`}
                      className="min-h-[36px] inline-flex items-center px-3 py-1 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
                    >
                      Nói và thu âm ngay
                    </Link>
                    <button
                      type="button"
                      onClick={() => setOpenModels((p) => ({ ...p, [q.id]: !p[q.id] }))}
                      className="text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      {openModels[q.id] ? "Ẩn tham khảo" : "Xem tham khảo sau khi nói"}
                    </button>
                  </div>
                  {openModels[q.id] && (
                    <div className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1.5">
                      <div className="text-xs font-semibold">Câu trả lời tham khảo:</div>
                      <BilingualTextBlock
                        en={q.naturalModelEn}
                        vi={qTr?.sampleAnswerVi}
                        sentences={qTr?.sampleSentences}
                        mode={bilingualMode === "exam" ? "bilingual" : bilingualMode}
                        beginnerSupport={beginnerSupport}
                        annotations={groupTr?.usefulPhrases}
                        isSubmitted
                        enableSentenceToggle
                        contextLabel={`Mẫu Part 1: ${q.id}`}
                        enClassName="font-editorial text-sm"
                      />
                    </div>
                  )}
                </Card>
              );
            })}
        </div>
      </div>
    </div>
  );
}

export function SpeakingPart2Page() {
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();
  const [cards, setCards] = useState<SpeakingPart2Card[]>([]);
  const [selected, setSelected] = useState<SpeakingPart2Card | null>(null);
  const [prepRunning, setPrepRunning] = useState(false);
  const [notes, setNotes] = useState("");
  const [showPart2Model, setShowPart2Model] = useState(false);
  const { data: cardTr } = useItemTranslation<SpeakingPart2Translation>(selected?.id);

  useEffect(() => {
    apiGet<{ items: SpeakingPart2Card[] }>("/api/content/speaking/part-2").then((r) => {
      setCards(r.items);
      if (r.items[0]) setSelected(r.items[0]);
    });
  }, []);

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Speaking Part 2 Cue Cards</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {cards.length} cue cards luyện kỹ năng ghi chú 1 phút, kể chuyện mạch lạc và tái sử dụng trải nghiệm thật linh hoạt.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/playbook/stories" className="px-3 py-1.5 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)] text-sm">
            Story Bank & Cue Mapper
          </Link>
          <Link to="/speaking/studio" className="px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm">
            Thu âm tại Speaking Studio
          </Link>
        </div>
      </div>

      <Speaking8StepGuideBar />

      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-2 max-h-[70vh] overflow-y-auto">
          {cards.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelected(c)}
              className={`w-full text-left p-3 rounded border cursor-pointer ${
                selected?.id === c.id
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="text-xs font-mono-num text-[var(--accent-primary)]">{c.category}</div>
              <div className="font-semibold text-sm">{c.title}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8">
          {selected && (
            <Card className="space-y-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex-1 min-w-[200px]">
                  <BilingualTextBlock
                    en={selected.cuePromptEn}
                    vi={cardTr?.topicVi}
                    mode={bilingualMode}
                    beginnerSupport={beginnerSupport}
                    annotations={cardTr?.usefulExpressions}
                    contextLabel={`Part 2: ${selected.title}`}
                    enClassName="text-lg font-bold"
                  />
                </div>
                <DifficultyTag band={selected.difficulty} />
              </div>
              <ul className="list-disc pl-5 space-y-2 font-editorial">
                {selected.bulletPointsEn.map((b, bIdx) => (
                  <li key={b}>
                    <BilingualTextBlock
                      en={b}
                      vi={cardTr?.bulletsVi[bIdx]}
                      mode={bilingualMode}
                      beginnerSupport={beginnerSupport}
                      contextLabel={`Part 2 Ý ${bIdx + 1}`}
                      enClassName="font-editorial text-sm"
                    />
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <Timer initialSeconds={60} running={prepRunning} />
                <Button variant="secondary" size="sm" onClick={() => setPrepRunning((r) => !r)}>
                  {prepRunning ? "Dừng đồng hồ 1 phút" : "Bắt đầu 1 phút ghi chú"}
                </Button>
              </div>

              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú từ khóa theo 4 ý trên thẻ (không viết thành câu dài)..."
                className="w-full p-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              />

              <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1">
                <div className="font-semibold">Cách kể chuyện và tái sử dụng trải nghiệm:</div>
                <div>{selected.storytellingGuideVi}</div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  Góc chuyển đề linh hoạt: {selected.reusableStoryAnglesVi.join(" | ")}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/speaking/studio?part=part_2&id=${encodeURIComponent(selected.id)}`}
                  className="min-h-[38px] inline-flex items-center px-3.5 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
                >
                  Mở câu này trong Speaking Studio
                </Link>
                <Button variant="ghost" size="sm" onClick={() => setShowPart2Model((v) => !v)}>
                  {showPart2Model ? "Ẩn bài mẫu" : "Xem tham khảo sau khi nói"}
                </Button>
              </div>
              {showPart2Model && (
                <div className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2">
                  <div className="font-semibold">Bài nói tham khảo tự nhiên:</div>
                  <BilingualTextBlock
                    en={selected.naturalModelEn}
                    vi={cardTr?.sampleAnswerVi}
                    sentences={cardTr?.sampleSentences}
                    mode={bilingualMode === "exam" ? "bilingual" : bilingualMode}
                    beginnerSupport={beginnerSupport}
                    annotations={cardTr?.usefulExpressions}
                    isSubmitted
                    enableSentenceToggle
                    contextLabel={`Mẫu Part 2: ${selected.id}`}
                    enClassName="font-editorial whitespace-pre-line text-sm"
                  />
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export function SpeakingPart3Page() {
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();
  const [items, setItems] = useState<SpeakingPart3Question[]>([]);
  const [level, setLevel] = useState("all");
  const [openModels, setOpenModels] = useState<Record<string, boolean>>({});

  useEffect(() => {
    apiGet<{ items: SpeakingPart3Question[] }>(`/api/content/speaking/part-3?level=${level}`).then((r) =>
      setItems(r.items),
    );
  }, [level]);

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Speaking Part 3 Thảo luận chuyên sâu</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {items.length} câu hỏi phân tầng từ cụ thể đến phân tích và trừu tượng để luyện lập luận tự nhiên.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/playbook/speaking" className="px-2.5 py-1 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)] text-xs font-medium">
            Khung Part 3
          </Link>
          <Tabs
            tabs={[
              { id: "all", label: "Tất cả cấp độ" },
              { id: "concrete", label: "Cụ thể" },
              { id: "analytical", label: "Phân tích" },
              { id: "abstract", label: "Trừu tượng" },
            ]}
            active={level}
            onChange={setLevel}
          />
        </div>
      </div>

      <Speaking8StepGuideBar />

      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.slice(0, 40).map((q) => (
          <Part3QuestionCard
            key={q.id}
            q={q}
            modelOpen={Boolean(openModels[q.id])}
            onToggleModel={() => setOpenModels((p) => ({ ...p, [q.id]: !p[q.id] }))}
          />
        ))}
      </div>
    </div>
  );
}

function Part3QuestionCard({
  q,
  modelOpen,
  onToggleModel,
}: {
  q: SpeakingPart3Question;
  modelOpen: boolean;
  onToggleModel: () => void;
}) {
  const { bilingualMode, beginnerSupport } = useAppContext();
  const { data: qTr } = useItemTranslation<SpeakingPart3Translation>(q.id);

  return (
    <Card className="space-y-2 text-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono-num text-[var(--accent-primary)]">
          {q.abstractionLevel} | {q.topic}
        </span>
        <DifficultyTag band={q.difficulty} />
      </div>
      <BilingualTextBlock
        en={q.questionEn}
        vi={qTr?.questionVi}
        mode={bilingualMode}
        beginnerSupport={beginnerSupport}
        annotations={qTr?.usefulPhrases}
        contextLabel={`Speaking Part 3: ${q.topic}`}
        enClassName="font-semibold text-base"
      />
      <div className="text-xs text-[var(--ink-secondary)]">
        <strong>Hướng phát triển:</strong> {q.structureAdviceVi}
      </div>
      <div className="text-xs text-[var(--ink-secondary)]">
        <strong>Các góc nhìn:</strong> {q.thinkingAnglesVi.join(" | ")}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Link
          to={`/speaking/studio?part=part_3&id=${encodeURIComponent(q.id)}`}
          className="min-h-[36px] inline-flex items-center px-3 py-1 rounded bg-[var(--accent-primary)] text-white text-xs font-medium"
        >
          Trả lời câu này ngay
        </Link>
        <button
          type="button"
          onClick={onToggleModel}
          className="text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
        >
          {modelOpen ? "Ẩn tham khảo" : "Xem tham khảo sau khi nói"}
        </button>
      </div>
      {modelOpen && (
        <div className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
          <div className="text-xs font-semibold">Gợi ý trả lời tham khảo:</div>
          <BilingualTextBlock
            en={q.naturalModelEn}
            vi={qTr?.sampleAnswerVi}
            sentences={qTr?.sampleSentences}
            mode={bilingualMode === "exam" ? "bilingual" : bilingualMode}
            beginnerSupport={beginnerSupport}
            annotations={qTr?.usefulPhrases}
            isSubmitted
            enableSentenceToggle
            contextLabel={`Mẫu Part 3: ${q.id}`}
            enClassName="font-editorial text-xs"
          />
        </div>
      )}
    </Card>
  );
}

export function SpeakingStudioPage() {
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();
  const [searchParams] = useSearchParams();
  const initialPartParam = searchParams.get("part");
  const initialIdParam = searchParams.get("id");
  const initialModeParam = searchParams.get("mode");

  const [studioTab, setStudioTab] = useState<"studio" | "story_builder" | "visual_speaking" | "masterclass">("studio");
  const [part, setPart] = useState<"part_1" | "part_2" | "part_3">(
    initialPartParam === "part_2" || initialPartParam === "part_3" ? initialPartParam : "part_1",
  );
  const [mode, setMode] = useState<"study" | "exam">(initialModeParam === "exam" ? "exam" : "study");
  const [promptId, setPromptId] = useState(initialIdParam || "sp1-01-q1");
  const [translationItemId, setTranslationItemId] = useState("sp1-01");
  const { data: studioTr } = useItemTranslation<
    SpeakingPart1Translation | SpeakingPart2Translation | SpeakingPart3Translation
  >(translationItemId);
  const [questionEn, setQuestionEn] = useState("Do you work or are you a student at the moment?");
  const [ideaPointsVi, setIdeaPointsVi] = useState<string[]>([
    "Nêu rõ công việc hoặc ngành học hiện tại ngay ở câu đầu tiên",
    "Thêm 1 lý do hoặc cảm nhận thực tế hàng ngày",
  ]);
  const [usefulPhrases, setUsefulPhrases] = useState<string[]>([
    "I am currently working as...",
    "What I enjoy most about it is...",
  ]);
  const [modelEn, setModelEn] = useState("");
  const [showSampleModel, setShowSampleModel] = useState(false);
  const [notes, setNotes] = useState("");
  const [review, setReview] = useState<SpeakingReviewPayload | null>(null);
  const [attemptStage, setAttemptStage] = useState<"first" | "respeak">("first");
  const [firstAttempt, setFirstAttempt] = useState<{
    transcript: string;
    wordCount: number;
    review: SpeakingReviewPayload;
  } | null>(null);
  const [secondAttempt, setSecondAttempt] = useState<{
    transcript: string;
    wordCount: number;
    review: SpeakingReviewPayload;
  } | null>(null);
  const [selfFixGoal, setSelfFixGoal] = useState("");
  const [recorderReset, setRecorderReset] = useState(0);
  const [history, setHistory] = useState<{ id: string; prompt_id?: string; part: string; transcript: string; created_at: string }[]>([]);

  const [stories, setStories] = useState<StoryItem[]>([]);
  const [storyTitle, setStoryTitle] = useState("");
  const [storyCategory, setStoryCategory] = useState("person_place_event");
  const [storyNotes, setStoryNotes] = useState("");
  const [storyKeywords, setStoryKeywords] = useState("");
  const [storyCueCards, setStoryCueCards] = useState("");

  const [visualScenarios, setVisualScenarios] = useState<VisualSpeakingScenario[]>([]);
  const [visualTheme, setVisualTheme] = useState("all");
  const [visualIdx, setVisualIdx] = useState(0);
  const [showVisualModel, setShowVisualModel] = useState(false);

  useEffect(() => {
    apiGet<{ items: typeof history }>("/api/speaking/attempts").then((r) => setHistory(r.items));
    apiGet<{ items: StoryItem[] }>("/api/speaking/stories")
      .then((r) => setStories(r.items ?? []))
      .catch(() => setStories([]));
  }, []);

  useEffect(() => {
    apiGet<{ items: VisualSpeakingScenario[] }>(`/api/content/speaking/visual?theme=${encodeURIComponent(visualTheme)}&limit=50`)
      .then((r) => {
        setVisualScenarios(r.items ?? []);
        setVisualIdx(0);
        setShowVisualModel(false);
      })
      .catch(() => setVisualScenarios([]));
  }, [visualTheme]);

  async function saveStory() {
    if (!storyTitle.trim() || !storyNotes.trim()) return;
    await apiPost("/api/speaking/stories", {
      category: storyCategory,
      title: storyTitle.trim(),
      storyNotesVi: storyNotes.trim(),
      englishKeywords: storyKeywords
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      linkedCueCards: storyCueCards
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    });
    const r = await apiGet<{ items: StoryItem[] }>("/api/speaking/stories");
    setStories(r.items ?? []);
    setStoryTitle("");
    setStoryNotes("");
    setStoryKeywords("");
    setStoryCueCards("");
  }

  async function removeStory(id: string) {
    await apiDelete(`/api/speaking/stories/${id}`);
    setStories((prev) => prev.filter((s) => s.id !== id));
  }

  async function loadSampleQuestion(
    selectedPart: "part_1" | "part_2" | "part_3",
    targetPromptId?: string,
    pickNext = false,
  ) {
    setPart(selectedPart);
    setReview(null);
    setShowSampleModel(false);
    setAttemptStage("first");
    setFirstAttempt(null);
    setSecondAttempt(null);
    setSelfFixGoal("");
    setRecorderReset((n) => n + 1);

    if (selectedPart === "part_1") {
      const r = await apiGet<{ items: SpeakingPart1Group[] }>("/api/content/speaking/part-1");
      const flat = r.items.flatMap((g) => g.questions);
      const curIdx = flat.findIndex((q) => q.id === promptId);
      const picked = targetPromptId
        ? flat.find((q) => q.id === targetPromptId) ?? flat[0]
        : pickNext
          ? flat[(curIdx + 1) % Math.max(1, flat.length)]
          : flat[0];
      if (picked) {
        const ownerGroup = r.items.find((g) => g.questions.some((q) => q.id === picked.id));
        setPromptId(picked.id);
        setTranslationItemId(ownerGroup?.id ?? picked.id);
        setQuestionEn(picked.questionEn);
        setIdeaPointsVi(picked.sampleIdeaPointsVi ?? []);
        setUsefulPhrases(picked.usefulPhrases ?? []);
        setModelEn(picked.naturalModelEn ?? "");
      }
    } else if (selectedPart === "part_2") {
      const r = await apiGet<{ items: SpeakingPart2Card[] }>("/api/content/speaking/part-2");
      const curIdx = r.items.findIndex((c) => c.id === promptId);
      const picked = targetPromptId
        ? r.items.find((c) => c.id === targetPromptId) ?? r.items[0]
        : pickNext
          ? r.items[(curIdx + 1) % Math.max(1, r.items.length)]
          : r.items[0];
      if (picked) {
        setPromptId(picked.id);
        setTranslationItemId(picked.id);
        setQuestionEn(`${picked.cuePromptEn} (${picked.bulletPointsEn.join("; ")})`);
        setIdeaPointsVi(picked.reusableStoryAnglesVi ?? []);
        setUsefulPhrases([]);
        setModelEn(picked.naturalModelEn ?? "");
      }
    } else {
      const r = await apiGet<{ items: SpeakingPart3Question[] }>("/api/content/speaking/part-3");
      const curIdx = r.items.findIndex((q) => q.id === promptId);
      const picked = targetPromptId
        ? r.items.find((q) => q.id === targetPromptId) ?? r.items[0]
        : pickNext
          ? r.items[(curIdx + 1) % Math.max(1, r.items.length)]
          : r.items[0];
      if (picked) {
        setPromptId(picked.id);
        setTranslationItemId(picked.id);
        setQuestionEn(picked.questionEn);
        setIdeaPointsVi(picked.thinkingAnglesVi ?? []);
        setUsefulPhrases([]);
        setModelEn(picked.naturalModelEn ?? "");
      }
    }
  }

  useEffect(() => {
    const p: "part_1" | "part_2" | "part_3" =
      initialPartParam === "part_2" || initialPartParam === "part_3" ? initialPartParam : "part_1";
    loadSampleQuestion(p, initialIdParam ?? undefined, false).catch(() => undefined);
    // Load initial prompt from query params once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPartParam, initialIdParam]);

  async function handleSave(payload: {
    transcript: string;
    audioKey: string | null;
    durationSeconds: number;
  }) {
    const res = await apiPost<{ review: SpeakingReviewPayload }>("/api/speaking/evaluate", {
      promptId,
      part,
      mode,
      questionEn,
      transcript: payload.transcript,
      notes: attemptStage === "respeak" && selfFixGoal.trim() ? `${notes}\n[Self-fix]: ${selfFixGoal.trim()}` : notes,
      audioKey: payload.audioKey,
      durationSeconds: payload.durationSeconds,
    });
    const wc = payload.transcript.trim().split(/\s+/).filter(Boolean).length;
    setReview(res.review);
    if (attemptStage === "first" || !firstAttempt) {
      setFirstAttempt({ transcript: payload.transcript, wordCount: wc, review: res.review });
      setSecondAttempt(null);
    } else {
      setSecondAttempt({ transcript: payload.transcript, wordCount: wc, review: res.review });
    }
    const updated = await apiGet<{ items: typeof history }>("/api/speaking/attempts");
    setHistory(updated.items);
  }

  function startRespeakLoop() {
    setAttemptStage("respeak");
    setRecorderReset((n) => n + 1);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Speaking Studio</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Thu âm riêng tư trên trình duyệt (IndexedDB), sửa transcript, đếm giờ và nhận phản hồi. Không bao giờ tự tạo điểm phát âm giả từ văn bản.
          </p>
        </div>

        <Tabs
          tabs={[
            { id: "study", label: "Chế độ học (phản hồi ngay)" },
            { id: "exam", label: "Chế độ thi (không ngắt lời)" },
          ]}
          active={mode}
          onChange={(m) => setMode(m as "study" | "exam")}
        />
      </div>

      <Tabs
        tabs={[
          { id: "studio", label: "Phòng thu âm IELTS (Part 1, 2, 3)" },
          { id: "story_builder", label: `Kho câu chuyện cá nhân (${stories.length})` },
          { id: "visual_speaking", label: `Phản xạ qua hình ảnh (${visualScenarios.length})` },
          { id: "masterclass", label: "11 kỹ năng Speaking cốt lõi" },
        ]}
        active={studioTab}
        onChange={(t) => setStudioTab(t as typeof studioTab)}
      />

      {studioTab === "studio" && (
        <BilingualModeBar
          mode={bilingualMode}
          onModeChange={setBilingualMode}
          beginnerSupport={beginnerSupport}
          onBeginnerSupportChange={setBeginnerSupport}
          lockExamMode={mode === "exam"}
        />
      )}

      {studioTab === "story_builder" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-5 space-y-3 text-sm">
            <h2 className="text-base font-bold">Thêm trải nghiệm thật để tái sử dụng cho Part 2</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Thay vì học thuộc lòng 60 bài mẫu rời rạc, hãy chuẩn bị 6 đến 8 câu chuyện thật của chính bạn và ghép với nhiều cue cards khác nhau.
            </p>
            <input
              type="text"
              value={storyTitle}
              onChange={(e) => setStoryTitle(e.target.value)}
              placeholder="Tên câu chuyện (ví dụ: Chuyến đi Đà Lạt một mình)"
              className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
            <select
              value={storyCategory}
              onChange={(e) => setStoryCategory(e.target.value)}
              className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            >
              <option value="person_place_event">Sự kiện / Chuyến đi đa năng</option>
              <option value="person">Con người truyền cảm hứng</option>
              <option value="object_skill">Đồ vật / Kỹ năng tự học</option>
              <option value="challenge">Thử thách / Sự cố đã vượt qua</option>
            </select>
            <textarea
              rows={3}
              value={storyNotes}
              onChange={(e) => setStoryNotes(e.target.value)}
              placeholder="Diễn biến chính: Lúc nào, ở đâu, chuyện gì xảy ra, bạn cảm thấy sao..."
              className="w-full p-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
            <input
              type="text"
              value={storyKeywords}
              onChange={(e) => setStoryKeywords(e.target.value)}
              placeholder="Từ khóa tiếng Anh (cách nhau dấu phẩy): misty morning, missed the bus, helpful stranger"
              className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
            <input
              type="text"
              value={storyCueCards}
              onChange={(e) => setStoryCueCards(e.target.value)}
              placeholder="Dùng được cho các đề (cách nhau dấu phẩy): Chuyến đi đáng nhớ, Người giúp đỡ bạn, Sự cố bất ngờ"
              className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
            <Button onClick={saveStory}>
              <Plus className="w-4 h-4" />
              <span>Lưu vào kho câu chuyện</span>
            </Button>
          </Card>

          <div className="lg:col-span-7 space-y-3">
            {stories.length === 0 ? (
              <AlertBanner tone="info">
                Bạn chưa lưu câu chuyện cá nhân nào. Hãy viết 1 kỷ niệm thật ở khung bên trái để luyện chuyển hướng cho nhiều đề Part 2.
              </AlertBanner>
            ) : (
              stories.map((st) => (
                <Card key={st.id} className="space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono-num text-[var(--accent-primary)]">{st.category}</div>
                      <h3 className="font-bold text-base">{st.title}</h3>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => removeStory(st.id)}>
                      <Trash2 className="w-4 h-4 text-[var(--semantic-error)]" />
                    </Button>
                  </div>
                  <p className="text-[var(--ink-primary)]">{st.storyNotesVi}</p>
                  {st.englishKeywords.length > 0 && (
                    <div className="text-xs text-[var(--ink-secondary)]">
                      <strong>Từ khóa tiếng Anh:</strong> {st.englishKeywords.join(", ")}
                    </div>
                  )}
                  {st.linkedCueCards.length > 0 && (
                    <div className="text-xs text-[var(--ink-secondary)]">
                      <strong>Ghép được với các đề Part 2:</strong> {st.linkedCueCards.join(" | ")}
                    </div>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setPart("part_2");
                      setNotes(`${st.title}: ${st.englishKeywords.join(", ")}`);
                      setStudioTab("studio");
                    }}
                  >
                    Đưa vào ghi chú Part 2 để tập nói ngay
                  </Button>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {studioTab === "visual_speaking" && (
        <div className="space-y-4">
          <AlertBanner tone="info" title="Lưu ý minh bạch về định dạng thi">
            {visualScenarios[visualIdx]?.disclaimerVi ??
              "Hoạt động luyện phản xạ nói qua hình ảnh tình huống giúp bạn suy nghĩ trực tiếp bằng tiếng Anh mà không cần dịch từng chữ (đây không phải dạng đề mô tả tranh trong kỳ thi IELTS chính thức)."}
          </AlertBanner>
          <div className="flex flex-wrap gap-1.5">
            {[
              "all",
              "daily_life",
              "story_sequence",
              "dialogue",
              "place",
              "work",
              "education",
              "travel",
              "technology",
              "environment",
              "social_issue",
            ].map((th) => (
              <button
                key={th}
                type="button"
                onClick={() => setVisualTheme(th)}
                className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                  visualTheme === th
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                {th === "all" ? "Tất cả tình huống" : th}
              </button>
            ))}
          </div>

          {visualScenarios[visualIdx] && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <Card className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-num text-[var(--accent-primary)]">
                    Tình huống {visualIdx + 1}/{visualScenarios.length} ({visualScenarios[visualIdx]!.theme})
                  </span>
                  <DifficultyTag band={visualScenarios[visualIdx]!.difficulty} />
                </div>
                <VisualSpeakingSceneSvg scenario={visualScenarios[visualIdx]!} />
                <div className="text-sm text-[var(--ink-primary)]">{visualScenarios[visualIdx]!.situationVi}</div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={visualIdx <= 0}
                    onClick={() => {
                      setVisualIdx((i) => Math.max(0, i - 1));
                      setShowVisualModel(false);
                    }}
                  >
                    Tình huống trước
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={visualIdx >= visualScenarios.length - 1}
                    onClick={() => {
                      setVisualIdx((i) => Math.min(visualScenarios.length - 1, i + 1));
                      setShowVisualModel(false);
                    }}
                  >
                    Tình huống tiếp theo
                  </Button>
                </div>
              </Card>

              <Card className="lg:col-span-6 space-y-3 text-sm">
                <div className="font-semibold">Câu hỏi gợi mở phản xạ bằng tiếng Anh:</div>
                <ul className="list-disc pl-5 space-y-1">
                  {visualScenarios[visualIdx]!.guidedQuestionsEn.map((q) => (
                    <li key={q} className="flex items-center justify-between gap-2">
                      <span>{q}</span>
                      <button
                        type="button"
                        aria-label={`Nghe câu ${q}`}
                        onClick={() => speakEnglishText(q)}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="text-xs text-[var(--ink-secondary)]">
                  <strong>Cụm từ tự nhiên nên dùng:</strong> {visualScenarios[visualIdx]!.usefulPhrases.join(" | ")}
                </div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  <strong>Khi bí từ hãy cứu tình huống bằng:</strong> {visualScenarios[visualIdx]!.recoveryPhrasesEn.join(" / ")}
                </div>
                <SpeakingRecorder
                  promptId={visualScenarios[visualIdx]!.id}
                  questionText={visualScenarios[visualIdx]!.guidedQuestionsEn[0] ?? visualScenarios[visualIdx]!.title}
                  onSaveTranscript={handleSave}
                />
                <Button variant="ghost" size="sm" onClick={() => setShowVisualModel((s) => !s)}>
                  {showVisualModel ? "Ẩn câu trả lời tham khảo" : "Xem câu trả lời tham khảo tự nhiên"}
                </Button>
                {showVisualModel && (
                  <div className="p-3 rounded bg-[var(--bg-subtle)] font-editorial text-xs">
                    {visualScenarios[visualIdx]!.modelResponseEn}
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      )}

      {studioTab === "masterclass" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SPEAKING_11_SKILLS.map((sk) => (
            <Card key={sk.title} className="space-y-2 text-sm">
              <h2 className="font-bold text-[var(--accent-primary)]">{sk.title}</h2>
              <p className="text-[var(--ink-primary)]">{sk.guideVi}</p>
              <div className="p-2 rounded bg-[var(--bg-subtle)] font-editorial text-xs text-[var(--ink-secondary)]">
                {sk.exampleEn}
              </div>
            </Card>
          ))}
        </div>
      )}

      {studioTab === "studio" && (
        <>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant={part === "part_1" ? "primary" : "secondary"} size="sm" onClick={() => loadSampleQuestion("part_1")}>
            Part 1: 1 câu nhanh
          </Button>
          <Button variant={part === "part_2" ? "primary" : "secondary"} size="sm" onClick={() => loadSampleQuestion("part_2")}>
            Part 2: Cue card 2 phút
          </Button>
          <Button variant={part === "part_3" ? "primary" : "secondary"} size="sm" onClick={() => loadSampleQuestion("part_3")}>
            Part 3: Thảo luận
          </Button>
        </div>
        <Button variant="ghost" size="sm" onClick={() => loadSampleQuestion(part, undefined, true)}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Đổi câu hỏi khác</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono-num uppercase text-[var(--accent-primary)]">{part}</span>
              <Timer initialSeconds={part === "part_2" ? 120 : 45} running={false} />
            </div>
            {(() => {
              const p1Match =
                part === "part_1" && studioTr && "questions" in studioTr
                  ? studioTr.questions.find((q) => q.id === promptId)
                  : undefined;
              const promptVi =
                part === "part_1"
                  ? p1Match?.questionVi
                  : part === "part_2" && studioTr && "topicVi" in studioTr
                    ? [studioTr.topicVi, ...studioTr.bulletsVi].join(" | ")
                    : studioTr && "questionVi" in studioTr
                      ? studioTr.questionVi
                      : undefined;
              const modelVi =
                part === "part_1"
                  ? p1Match?.sampleAnswerVi
                  : studioTr && "sampleAnswerVi" in studioTr
                    ? studioTr.sampleAnswerVi
                    : undefined;
              const modelSentences =
                part === "part_1"
                  ? p1Match?.sampleSentences
                  : studioTr && "sampleSentences" in studioTr
                    ? studioTr.sampleSentences
                    : undefined;
              const studioAnn =
                studioTr && "usefulPhrases" in studioTr
                  ? studioTr.usefulPhrases
                  : studioTr && "usefulExpressions" in studioTr
                    ? studioTr.usefulExpressions
                    : undefined;
              return (
                <>
                  <BilingualTextBlock
                    en={questionEn}
                    vi={promptVi}
                    mode={bilingualMode}
                    beginnerSupport={beginnerSupport}
                    isSubmitted={Boolean(review)}
                    lockExamMode={mode === "exam"}
                    annotations={studioAnn}
                    contextLabel={`Speaking Studio ${promptId}`}
                    enClassName="font-editorial text-lg font-semibold"
                  />

                  {mode === "study" && (ideaPointsVi.length > 0 || usefulPhrases.length > 0) && (
                    <div className="p-3 rounded bg-[var(--bg-subtle)] text-xs space-y-1.5">
                      {ideaPointsVi.length > 0 && (
                        <div>
                          <strong>Gợi ý ý ngắn:</strong> {ideaPointsVi.slice(0, 3).join(" | ")}
                        </div>
                      )}
                      {usefulPhrases.length > 0 && (
                        <div>
                          <strong>Cụm từ hữu ích:</strong> {usefulPhrases.slice(0, 4).join(" | ")}
                        </div>
                      )}
                    </div>
                  )}

                  {part === "part_2" && (
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ghi chú từ khóa 1 phút cho Cue Card..."
                      className="w-full p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
                    />
                  )}

                  <SpeakingRecorder
                    promptId={promptId}
                    questionText={questionEn}
                    onSaveTranscript={handleSave}
                    resetSignal={recorderReset}
                  />

                  {modelEn && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                      <Button variant="ghost" size="sm" onClick={() => setShowSampleModel((v) => !v)}>
                        {showSampleModel ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        <span>{showSampleModel ? "Ẩn tham khảo" : "Xem tham khảo sau khi tự nói"}</span>
                      </Button>
                      {showSampleModel && (
                        <div className="p-3 rounded bg-[var(--bg-subtle)]">
                          <BilingualTextBlock
                            en={modelEn}
                            vi={modelVi}
                            sentences={modelSentences}
                            mode={bilingualMode === "exam" ? "bilingual" : bilingualMode}
                            beginnerSupport={beginnerSupport}
                            annotations={studioAnn}
                            isSubmitted
                            enableSentenceToggle
                            contextLabel={`Mẫu Speaking ${promptId}`}
                            enClassName="font-editorial text-xs leading-relaxed"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </>
              );
            })()}
          </Card>

          <Speaking8StepGuideBar />

          <PlaybookSpeakingAssistant
            part={part}
            promptId={promptId}
            questionEn={questionEn}
            mode={mode}
            isSubmitted={Boolean(review)}
            onInsertKeywordsToNotes={(txt) => {
              setPart("part_2");
              setNotes(txt);
            }}
          />

          {review && (
            <Card className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">
                  {attemptStage === "respeak" && secondAttempt
                    ? "Đánh giá lượt Nói lại (Lần 2)"
                    : "Đánh giá lượt trả lời Speaking (Lần 1)"}
                </h2>
                <BandBadge label="Điểm ước lượng" band={review.estimatedBand} estimated />
              </div>

              <AlertBanner tone="warn" title="Minh bạch đánh giá Speaking">
                {review.disclaimerVi} {review.pronunciationNoteVi}
              </AlertBanner>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded bg-[var(--bg-subtle)]">
                  <div className="text-xs text-[var(--ink-muted)]">Fluency &amp; Coherence</div>
                  <div className="font-mono-num font-bold">
                    {review.criteria.fluencyCoherence !== null
                      ? review.criteria.fluencyCoherence.toFixed(1)
                      : "Chưa chấm (offline)"}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[var(--bg-subtle)]">
                  <div className="text-xs text-[var(--ink-muted)]">Lexical Resource</div>
                  <div className="font-mono-num font-bold">
                    {review.criteria.lexicalResource !== null
                      ? review.criteria.lexicalResource.toFixed(1)
                      : "Chưa chấm (offline)"}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[var(--bg-subtle)]">
                  <div className="text-xs text-[var(--ink-muted)]">Grammatical Range</div>
                  <div className="font-mono-num font-bold">
                    {review.criteria.grammaticalRange !== null
                      ? review.criteria.grammaticalRange.toFixed(1)
                      : "Chưa chấm (offline)"}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[var(--bg-subtle)]">
                  <div className="text-xs text-[var(--ink-muted)]">Pronunciation</div>
                  <div className="font-mono-num font-bold text-[var(--ink-muted)]">
                    {review.criteria.pronunciation !== null
                      ? review.criteria.pronunciation.toFixed(1)
                      : "Chưa đánh giá"}
                  </div>
                </div>
              </div>

              <div>
                <strong>Điểm tốt:</strong> {review.strengthsVi.join(" ")}
              </div>
              <div>
                <strong>Cần cải thiện:</strong> {review.improvementsVi.join(" ")}
              </div>

              {review.topErrors && review.topErrors.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="font-semibold text-[var(--semantic-error)]">
                    Lỗi cụ thể phát hiện trên transcript:
                  </div>
                  <TopErrorList errors={review.topErrors} />
                </div>
              )}

              {review.recoverySuggestionsEn && review.recoverySuggestionsEn.length > 0 && (
                <div className="p-2.5 rounded bg-[var(--bg-subtle)] text-xs space-y-1">
                  <strong>Cụm cứu nguy khi bí từ hoặc vấp ý:</strong>
                  <ul className="list-disc pl-5 m-0">
                    {review.recoverySuggestionsEn.map((phrase) => (
                      <li key={phrase} className="font-editorial">{phrase}</li>
                    ))}
                  </ul>
                </div>
              )}

              {firstAttempt && !secondAttempt && (
                <div className="p-3 rounded border border-[var(--accent-primary)] bg-[var(--bg-canvas)] space-y-2.5">
                  <div className="font-semibold text-[var(--accent-primary)]">
                    Vòng luyện Speaking: Nói -&gt; Nhận xét -&gt; Tự sửa -&gt; Nói lại
                  </div>
                  {review.selfFixChecklistVi && review.selfFixChecklistVi.length > 0 && (
                    <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] m-0">
                      {review.selfFixChecklistVi.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  <input
                    type="text"
                    value={selfFixGoal}
                    onChange={(e) => setSelfFixGoal(e.target.value)}
                    placeholder="Ghi ngắn 1 điều bạn sẽ sửa ngay ở lần nói lại (ví dụ: thêm 1 ví dụ thật, dùng because)..."
                    className="w-full px-3 py-1.5 text-xs rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
                  />
                  <Button size="sm" onClick={startRespeakLoop}>
                    Nói lại lần 2 để so sánh tiến bộ
                  </Button>
                </div>
              )}

              {firstAttempt && secondAttempt && (
                <div className="p-3 rounded border border-[var(--semantic-ok)] bg-[var(--bg-canvas)] space-y-2 text-xs">
                  <div className="font-semibold text-[var(--semantic-ok)]">
                    So sánh trực tiếp Lần 1 vs Lần 2
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-2 rounded bg-[var(--bg-subtle)]">
                      <div className="font-mono-num font-semibold mb-1">
                        Lần 1 ({firstAttempt.wordCount} từ | {firstAttempt.review.topErrors.length} lỗi cần mở rộng)
                      </div>
                      <p className="m-0 text-[var(--ink-secondary)]">{firstAttempt.transcript}</p>
                    </div>
                    <div className="p-2 rounded bg-[var(--bg-subtle)]">
                      <div className="font-mono-num font-semibold mb-1 text-[var(--semantic-ok)]">
                        Lần 2 ({secondAttempt.wordCount} từ | {secondAttempt.review.topErrors.length} lỗi cần mở rộng)
                      </div>
                      <p className="m-0 text-[var(--ink-primary)]">{secondAttempt.transcript}</p>
                    </div>
                  </div>
                  {selfFixGoal && (
                    <div className="text-[var(--ink-secondary)]">
                      <strong>Mục tiêu tự sửa đã đặt:</strong> {selfFixGoal}
                    </div>
                  )}
                </div>
              )}

              <div className="p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                <div className="text-xs text-[var(--ink-muted)]">Câu hỏi nối tiếp từ giám khảo:</div>
                <div className="font-medium mt-0.5">{review.followUpQuestionEn}</div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    setQuestionEn(review.followUpQuestionEn);
                    setReview(null);
                    setAttemptStage("first");
                    setFirstAttempt(null);
                    setSecondAttempt(null);
                    setRecorderReset((n) => n + 1);
                  }}
                >
                  Trả lời câu nối tiếp này
                </Button>
              </div>
            </Card>
          )}
        </div>

        <div className="lg:col-span-5">
          <Card className="space-y-3">
            <h2 className="text-base font-semibold">Lịch sử và so sánh các lần thu âm Speaking ({history.length})</h2>
            <div className="space-y-2 max-h-[60vh] overflow-y-auto text-xs">
              {history.map((h, idx) => (
                <div key={h.id} className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1">
                  <div className="font-mono-num text-[var(--ink-muted)]">
                    Lần {history.length - idx} | {h.part}
                  </div>
                  <div>{h.transcript}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
        </>
      )}
    </div>
  );
}

export function PronunciationLabPage() {
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();
  const [lessons, setLessons] = useState<PronunciationLesson[]>([]);
  const [selected, setSelected] = useState<PronunciationLesson | null>(null);
  const [visuals, setVisuals] = useState<PronunciationVisualSpec[]>([]);
  const { data: pronTr } = useItemTranslation<PronunciationTranslation>(selected?.id);

  useEffect(() => {
    apiGet<{ items: PronunciationLesson[] }>("/api/content/pronunciation").then((r) => {
      setLessons(r.items);
      if (r.items[0]) setSelected(r.items[0]);
    });
  }, []);

  useEffect(() => {
    if (!selected) return;
    apiGet<{ items: PronunciationVisualSpec[] }>(
      `/api/content/visuals/pronunciation?lessonId=${encodeURIComponent(selected.id)}`,
    )
      .then((r) => setVisuals(r.items ?? []))
      .catch(() => setVisuals([]));
  }, [selected]);

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-[var(--border-subtle)] space-y-1">
        <h1 className="text-2xl font-bold">Pronunciation Lab cho người Việt</h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Tập trung vào độ rõ ràng và khả năng truyền đạt qua sơ đồ khẩu hình, nhịp trọng âm, nối âm và ngữ điệu (hệ thống không tự tạo điểm phát âm giả từ văn bản).
        </p>
      </div>

      <BilingualModeBar
        mode={bilingualMode}
        onModeChange={setBilingualMode}
        beginnerSupport={beginnerSupport}
        onBeginnerSupportChange={setBeginnerSupport}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-2">
          {lessons.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setSelected(l)}
              className={`w-full text-left p-3 rounded border cursor-pointer ${
                selected?.id === l.id
                  ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="text-xs font-mono-num text-[var(--accent-primary)]">{l.focusType}</div>
              <div className="font-semibold text-sm">{l.title}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {selected && (
            <Card className="space-y-4 text-sm">
              <h2 className="text-xl font-bold">{selected.title}</h2>
              <p>{selected.explanationVi}</p>
              <AlertBanner tone="info" title="Thói quen người Việt hay gặp">
                {selected.vietnameseHabitNoteVi}
              </AlertBanner>

              {visuals.length > 0 && (
                <div className="space-y-3">
                  <div className="font-semibold text-sm text-[var(--accent-primary)]">
                    Sơ đồ khẩu hình và ngữ điệu cho bài học này ({visuals.length} sơ đồ)
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {visuals.map((vis) => (
                      <PronunciationVisualSvg key={vis.id} spec={vis} />
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {selected.drills.map((d, dIdx) => {
                  const sentTr = pronTr?.drillSentences[dIdx];
                  const pairVi = pronTr?.minimalPairsVi?.[d.focusText];
                  return (
                    <div key={d.id} className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-base">{d.focusText}</strong>{" "}
                          {pairVi && (
                            <span className="text-xs text-[var(--accent-primary)] font-medium">
                              ({pairVi}){" "}
                            </span>
                          )}
                          <span className="font-mono-num text-xs text-[var(--ink-muted)]">{d.ipa}</span>
                          {d.contrastText && (
                            <span className="text-xs text-[var(--ink-secondary)]"> | Đối chiếu: {d.contrastText}</span>
                          )}
                        </div>
                        <Button variant="secondary" size="sm" onClick={() => speakEnglishText(d.sentenceEn, 0.9)}>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Nghe câu mẫu</span>
                        </Button>
                      </div>
                      <BilingualTextBlock
                        en={d.sentenceEn}
                        vi={sentTr?.vi}
                        mode={bilingualMode}
                        beginnerSupport={beginnerSupport}
                        contextLabel={`Phát âm ${selected.title}`}
                        enClassName="font-editorial text-sm"
                      />
                      <div className="text-xs text-[var(--ink-secondary)]">{d.tipVi}</div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
