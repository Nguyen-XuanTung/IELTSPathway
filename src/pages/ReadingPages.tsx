import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiGet } from "../lib/api";
import type { ReadingFullTest, ReadingPassage } from "@shared/schemas/content";
import type { ReadingDrillTranslation } from "@shared/schemas/bilingual";
import type { ReadingSkillDrill } from "@shared/schemas/visuals";
import { normalizeAnswer } from "@shared/utils/text";
import { Button, Card, DifficultyTag, Tabs } from "../components/ui/Primitives";
import { ReadingSplitWorkspace } from "../components/reading/ReadingSplitWorkspace";
import { useAppContext } from "../context/AppContext";
import { useItemTranslation } from "../lib/translations";
import { BilingualModeBar, BilingualTextBlock } from "../components/bilingual/BilingualEngine";

const READING_TYPE_GUIDES: Record<
  string,
  { titleVi: string; identifyVi: string; stepsVi: string; trapVi: string; exampleVi: string }
> = {
  tfng: {
    titleVi: "True / False / Not Given",
    identifyVi: "Xác định nhận định thông tin thực tế đúng, sai hay không nhắc tới.",
    stepsVi: "1) Gạch từ khóa định vị. 2) Đọc kỹ cả câu chứa thông tin trong bài. 3) Kiểm tra xem bài phủ nhận (FALSE) hay chỉ thiếu dữ kiện (NOT GIVEN).",
    trapVi: "Thấy chữ quen nhưng thiếu vế so sánh hoặc đối tượng hỏi, hay bị lừa bằng chữ only, always, all.",
    exampleVi: "Bài: 'Bikes reduced morning delays.' Hỏi: 'Bikes solved all traffic problems.' -> FALSE (all đối lập).",
  },
  ynng: {
    titleVi: "Yes / No / Not Given",
    identifyVi: "Hỏi quan điểm hoặc thái độ của tác giả thay vì sự kiện đơn thuần.",
    stepsVi: "1) Tìm tên riêng hoặc đoạn tác giả nhận xét. 2) Chú ý động từ thái độ như claim, doubt, warn. 3) Đối chiếu đúng hướng quan điểm.",
    trapVi: "Nhầm quan điểm người được trích dẫn với quan điểm của chính tác giả bài viết.",
    exampleVi: "Bài dẫn một nhóm ủng hộ rồi tác giả viết 'However, the evidence stays thin' -> Tác giả chưa đồng ý.",
  },
  matching_headings: {
    titleVi: "Matching Headings",
    identifyVi: "Chọn tiêu đề khái quát cho từng đoạn A, B, C.",
    stepsVi: "1) Đọc câu đầu, chuyển tiếp và câu cuối đoạn. 2) Tự tóm ý chính bằng 3 từ tiếng Việt. 3) Mới nhìn danh sách headings.",
    trapVi: "Heading nhiễu hay lặp lại y nguyên một từ nằm trong ví dụ nhỏ giữa đoạn.",
    exampleVi: "Đoạn nêu 1 ví dụ trường học để chứng minh chi phí ngân sách tăng -> Ý chính là ngân sách, không phải trường học.",
  },
  matching_information: {
    titleVi: "Matching Information",
    identifyVi: "Tìm đoạn nào chứa một chi tiết hoặc ví dụ cụ thể.",
    stepsVi: "1) Gạch danh từ cụ thể và loại thông tin (example, reason, warning). 2) Scan tên riêng/số trước. 3) Làm cuối cùng sau khi đã đọc kỹ bài.",
    trapVi: "Một đoạn có thể là đáp án cho hơn một câu hỏi, hoặc từ hỏi được paraphrase hoàn toàn.",
    exampleVi: "Câu hỏi tìm 'financial obstacle' tương ứng cụm 'shortfall in public funding' ở đoạn D.",
  },
  matching_features: {
    titleVi: "Matching Features",
    identifyVi: "Nối nhận định với tên nhà nghiên cứu, quốc gia hoặc mốc thời gian.",
    stepsVi: "1) Khoanh tròn toàn bộ tên riêng trong bài trước. 2) Đọc vùng xung quanh từng tên. 3) Đối chiếu câu nhận định gần nhất.",
    trapVi: "Một nhân vật phát biểu nhiều câu rải rác hoặc tên người bị thay bằng đại từ he/she.",
    exampleVi: "Đoạn nói 'Dr Patel argued...' và câu sau viết 'She doubted...' -> Vẫn là phát biểu của Dr Patel.",
  },
  matching_sentence_endings: {
    titleVi: "Matching Sentence Endings",
    identifyVi: "Nối nửa đầu câu với nửa cuối phù hợp về nghĩa và ngữ pháp.",
    stepsVi: "1) Định vị vế đầu trong bài. 2) Dự đoán loại ý cần nối. 3) Kiểm tra vừa đúng ngữ pháp vừa khớp ý bài đọc.",
    trapVi: "Chọn vế nối có nghĩa nghe hợp lý theo kiến thức ngoài nhưng trái dữ kiện trong bài.",
    exampleVi: "Vế đầu số nhiều phải nối vế có động từ khớp thì/số và đúng mối quan hệ nguyên nhân.",
  },
  multiple_choice: {
    titleVi: "Multiple Choice",
    identifyVi: "Chọn 1 đáp án đúng nhất trong 4 lựa chọn A, B, C, D.",
    stepsVi: "1) Định vị đúng đoạn chứa câu hỏi. 2) Loại trừ các lựa chọn chứa thông tin bịa thêm hoặc quá tuyệt đối. 3) Chọn ý sát paraphrase.",
    trapVi: "Lựa chọn nhiễu thường ghép 2 sự thật có thật trong bài thành 1 quan hệ nhân quả sai.",
    exampleVi: "Đoạn nhắc cả công nghệ mới và chi phí giảm nhưng lý do thực sự là quy định thuế.",
  },
  sentence_completion: {
    titleVi: "Sentence Completion",
    identifyVi: "Lấy đúng từ nguyên văn trong bài điền vào chỗ trống câu.",
    stepsVi: "1) Đọc kỹ giới hạn số từ. 2) Xác định từ loại cần điền (danh từ/động từ). 3) Chép nguyên chính tả từ trong bài.",
    trapVi: "Viết thừa mạo từ a/the khiến vượt quá số từ quy định hoặc tự đổi thì của từ gốc.",
    exampleVi: "ONE WORD ONLY: chỗ trống đứng sau 'a lack of' -> điền danh từ gốc 'funding'.",
  },
  summary_completion: {
    titleVi: "Summary Completion",
    identifyVi: "Điền đoạn tóm tắt có thể lấy từ bài hoặc chọn từ bảng từ cho sẵn.",
    stepsVi: "1) Đọc cả đoạn tóm tắt để định vị 1 đến 2 đoạn bài đọc tương ứng. 2) Dự đoán từ loại. 3) Kiểm tra mạch nghĩa toàn câu.",
    trapVi: "Chọn từ đúng chủ đề nhưng sai từ loại (danh từ vs tính từ) khi đưa vào câu tóm tắt.",
    exampleVi: "Sau 'became increasingly' thường cần tính từ hoặc phân từ, không điền danh từ.",
  },
  note_completion: {
    titleVi: "Note Completion",
    identifyVi: "Hoàn thành ghi chú gạch đầu dòng theo trình tự bài đọc.",
    stepsVi: "1) Dùng tiêu đề mục note để nhảy tới đúng đoạn. 2) Soi cặp từ khóa trước và sau chỗ trống. 3) Bám sát giới hạn từ.",
    trapVi: "Bỏ qua tiêu đề phụ của note làm tìm nhầm đoạn văn.",
    exampleVi: "Mục 'Early Challenges' nằm ngay ở phần đầu bài đọc.",
  },
  table_completion: {
    titleVi: "Table Completion",
    identifyVi: "Điền thông tin còn thiếu vào các ô trong bảng so sánh.",
    stepsVi: "1) Đọc hàng tiêu đề và cột đầu tiên để định vị vùng đọc. 2) Dự đoán loại giá trị (năm, tên, lý do). 3) Bám sát giới hạn từ.",
    trapVi: "Đọc nhầm hàng hoặc tự chuyển đơn vị làm sai chữ nguyên văn.",
    exampleVi: "Nếu bảng đã ghi sẵn đơn vị (%) ở tiêu đề cột thì chỉ điền con số.",
  },
  flow_chart_completion: {
    titleVi: "Flow Chart Completion",
    identifyVi: "Điền bước còn thiếu trong chuỗi quy trình theo mũi tên.",
    stepsVi: "1) Tìm từ nối trình tự (initially, subsequently, once). 2) Soi từng bước trước và sau ô trống. 3) Chọn từ đúng ngữ pháp.",
    trapVi: "Đảo lộn thứ tự bước khi bài dùng mệnh đề thời gian đảo trước sau.",
    exampleVi: "'Before drying, seeds are washed' -> bước washed xảy ra trước bước drying.",
  },
  diagram_label_completion: {
    titleVi: "Diagram Label Completion",
    identifyVi: "Gắn nhãn bộ phận hoặc cơ chế trên hình vẽ kỹ thuật/sơ đồ.",
    stepsVi: "1) Quan sát vị trí mũi tên và chi tiết lân cận trên hình. 2) Scan đoạn văn mô tả bộ phận đó. 3) Điền đúng từ nguyên văn.",
    trapVi: "Ngại từ vựng kỹ thuật dù đáp án luôn nằm nguyên văn cạnh mô tả hình dạng/vị trí.",
    exampleVi: "'Upper chamber connected to valve' -> định vị phần phía trên nối với van.",
  },
  short_answer: {
    titleVi: "Short Answer Questions",
    identifyVi: "Trả lời ngắn câu hỏi bắt đầu bằng Who, What, Where, How many...",
    stepsVi: "1) Khoanh từ để hỏi và giới hạn từ. 2) Tìm đoạn văn theo thứ tự bài. 3) Rút gọn thành cụm từ nguyên văn ngắn nhất đủ ý.",
    trapVi: "Viết cả câu dài vượt giới hạn từ thay vì cụm danh từ ngắn.",
    exampleVi: "Hỏi 'Which material lasted longest?' (NO MORE THAN TWO WORDS) -> 'stainless steel'.",
  },
};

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
          <SkillsBilingualHeader />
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
                    {skillDrills[activeSkillIdx]!.items.map((item, qIdx) => (
                      <SkillDrillItemCard
                        key={item.id}
                        drillId={skillDrills[activeSkillIdx]!.id}
                        item={item}
                        qIdx={qIdx}
                        ans={drillAnswers[`${skillDrills[activeSkillIdx]!.id}-${item.id}`] ?? ""}
                        isChecked={drillChecked[`${skillDrills[activeSkillIdx]!.id}-${item.id}`] ?? false}
                        onAnswer={(val) =>
                          setDrillAnswers((p) => ({
                            ...p,
                            [`${skillDrills[activeSkillIdx]!.id}-${item.id}`]: val,
                          }))
                        }
                        onCheck={() =>
                          setDrillChecked((p) => ({
                            ...p,
                            [`${skillDrills[activeSkillIdx]!.id}-${item.id}`]: true,
                          }))
                        }
                      />
                    ))}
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
                className={`min-h-[36px] px-2.5 py-1 text-xs rounded border cursor-pointer ${
                  qType === t
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                {t === "all" ? "Tất cả dạng câu hỏi" : t}
              </button>
            ))}
          </div>

          {qType !== "all" && READING_TYPE_GUIDES[qType] && (
            <Card className="space-y-2 text-xs border-[var(--accent-primary)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-[var(--accent-primary)]">
                  Hướng dẫn nhanh: {READING_TYPE_GUIDES[qType]!.titleVi}
                </div>
                {passages[0] && (
                  <Link
                    to={`/reading/workspace/${passages[0].id}`}
                    className="min-h-[34px] inline-flex items-center px-3 py-1 rounded bg-[var(--accent-primary)] text-white font-medium"
                  >
                    Luyện dạng này ngay
                  </Link>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div><strong>Cách nhận diện:</strong> {READING_TYPE_GUIDES[qType]!.identifyVi}</div>
                <div><strong>Các bước xử lý:</strong> {READING_TYPE_GUIDES[qType]!.stepsVi}</div>
                <div><strong>Bẫy thường gặp:</strong> {READING_TYPE_GUIDES[qType]!.trapVi}</div>
                <div><strong>Ví dụ ngắn:</strong> {READING_TYPE_GUIDES[qType]!.exampleVi}</div>
              </div>
            </Card>
          )}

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

function SkillsBilingualHeader() {
  const { bilingualMode, setBilingualMode, beginnerSupport, setBeginnerSupport } = useAppContext();
  return (
    <BilingualModeBar
      mode={bilingualMode}
      onModeChange={setBilingualMode}
      beginnerSupport={beginnerSupport}
      onBeginnerSupportChange={setBeginnerSupport}
    />
  );
}

function SkillDrillItemCard({
  drillId,
  item,
  qIdx,
  ans,
  isChecked,
  onAnswer,
  onCheck,
}: {
  drillId: string;
  item: ReadingSkillDrill["items"][number];
  qIdx: number;
  ans: string;
  isChecked: boolean;
  onAnswer: (val: string) => void;
  onCheck: () => void;
}) {
  const { bilingualMode, beginnerSupport } = useAppContext();
  const { data: drillTr } = useItemTranslation<ReadingDrillTranslation>(drillId);
  const itemTr = drillTr?.items.find((it) => it.id === item.id);
  const isOk = item.acceptedAnswers.some((a) => normalizeAnswer(a) === normalizeAnswer(ans));

  return (
    <div className="p-3 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2 text-sm">
      <div className="bg-[var(--bg-surface)] p-2.5 rounded border border-[var(--border-subtle)]">
        <BilingualTextBlock
          en={item.miniTextEn}
          vi={itemTr?.miniTextVi}
          sentences={itemTr?.sentences}
          mode={bilingualMode}
          beginnerSupport={beginnerSupport}
          isSubmitted={isChecked}
          enableSentenceToggle
          contextLabel={`Reading Drill ${drillId}`}
          enClassName="font-editorial leading-relaxed"
        />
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
              onClick={() => onAnswer(opt)}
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
          onChange={(e) => onAnswer(e.target.value)}
          placeholder="Nhập đáp án ngắn..."
          className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
        />
      )}
      <Button variant="secondary" size="sm" onClick={onCheck}>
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
