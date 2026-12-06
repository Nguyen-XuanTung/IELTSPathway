import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiGet } from "../lib/api";
import type { WritingTask1Item, WritingTask2Item } from "@shared/schemas/content";
import { Card, DifficultyTag, Tabs } from "../components/ui/Primitives";
import { WritingSplitWorkspace } from "../components/writing/WritingSplitWorkspace";

const TASK1_QUICK_GUIDES: Record<
  string,
  { readVi: string; overviewVi: string; groupCompareVi: string; pitfallsVi: string; timingVi: string }
> = {
  line: {
    readVi: "Xác định đơn vị trục tung, mốc đầu và mốc cuối để chọn đúng thì động từ.",
    overviewVi: "Nêu đường nào tăng rõ nhất, đường nào giảm và đối tượng dẫn đầu chung.",
    groupCompareVi: "Body 1 gom nhóm tăng mạnh hoặc cao nhất; Body 2 gom nhóm giảm hoặc giữ ổn định, có điểm giao.",
    pitfallsVi: "Dùng sai thể bị động (was increased), nhầm % với percentage points.",
    timingVi: "2p đọc biểu đồ, 4p Overview, 11p Body 1 và 2, 3p soát lại.",
  },
  bar: {
    readVi: "Phân biệt biểu đồ cột theo thời gian hay cột so sánh tĩnh tại một năm.",
    overviewVi: "Chỉ ra hạng mục cao nhất, thấp nhất và khoảng cách chênh lệch rõ nhất.",
    groupCompareVi: "Nhóm theo bậc giá trị cao/thấp hoặc xếp cặp hai quốc gia tương phản nhau.",
    pitfallsVi: "Tả rời rạc từng cột mà thiếu phép so sánh gấp đôi, cao hơn hay tương đương.",
    timingVi: "2p chọn 30% số tiêu biểu, 4p Overview, 11p thân bài, 3p soát lỗi.",
  },
  pie: {
    readVi: "Kiểm tra xem có 1 năm hay nhiều năm, và ghi nhớ tổng mỗi tròn là 100%.",
    overviewVi: "Gọi tên tỷ trọng lớn nhất, nhỏ nhất và phần nào tăng giảm tỷ lệ nhiều nhất.",
    groupCompareVi: "Body 1 mô tả 2 phần chiếm tỷ trọng lớn nhất; Body 2 gom nhóm nhỏ và thay đổi rõ.",
    pitfallsVi: "Dùng sai giới từ tăng từ 20% lên 35% là 15 percentage points chứ không phải 15%.",
    timingVi: "3p nhóm 2 phần lớn vs nhỏ, 4p Overview, 10p thân bài, 3p soát lỗi.",
  },
  table: {
    readVi: "Đọc tiêu đề cột và đơn vị từng dòng trước khi nhìn vào từng ô số.",
    overviewVi: "Tìm hàng có giá trị cao nhất, hàng thấp nhất và hướng biến động chung qua các cột.",
    groupCompareVi: "Không kể từng ô theo thứ tự ngang dọc; gom các hàng có mẫu hình giống nhau.",
    pitfallsVi: "Kể quá nhiều số lẻ khiến bài dài dòng và rối thông tin.",
    timingVi: "3p khoanh tròn 6 đến 8 con số đắt giá nhất, 14p viết, 3p kiểm tra đơn vị.",
  },
  mixed: {
    readVi: "Tìm mối liên hệ chung giữa hai biểu đồ thay vì tách rời hoàn toàn.",
    overviewVi: "Viết 1 câu cho biểu đồ thứ nhất và 1 câu cho biểu đồ thứ hai trong cùng đoạn Overview.",
    groupCompareVi: "Thân bài 1 dành trọn cho biểu đồ 1, thân bài 2 cho biểu đồ 2 kèm 1 câu liên kết.",
    pitfallsVi: "Quên không viết Overview cho một trong hai biểu đồ.",
    timingVi: "3p phân tích liên hệ, 5p Overview kép, 10p thân bài, 2p rà đơn vị.",
  },
  map: {
    readVi: "Xác định mốc thời gian trước và sau để chia quá khứ đơn, hiện tại hoàn thành hay tương lai.",
    overviewVi: "Nêu mức độ thay đổi tổng thể như hiện đại hóa, mở rộng công nghiệp hay mất mảng xanh.",
    groupCompareVi: "Chia thân bài theo hướng Đông/Tây hoặc Bắc/Nam, mô tả vị trí gắn với động từ thay thế/mở rộng.",
    pitfallsVi: "Quên dùng thì bị động khi công trình được xây mới hoặc phá bỏ.",
    timingVi: "3p đánh dấu 5 thay đổi lớn nhất, 14p viết theo hướng bản đồ, 3p rà thì và bị động.",
  },
  process: {
    readVi: "Đếm tổng số bước và phân biệt quy trình nhân tạo (bị động) hay tự nhiên (chủ động).",
    overviewVi: "Nêu tổng số bước, điểm bắt đầu từ nguyên liệu nào và sản phẩm cuối là gì.",
    groupCompareVi: "Chia đôi quy trình ở bước chuyển giao tự nhiên làm Body 1 và Body 2.",
    pitfallsVi: "Bỏ sót bước nối hoặc dùng lặp mãi một liên từ then, after that.",
    timingVi: "2p xác định bước chia đôi, 3p Overview, 12p ghép câu nối, 3p rà bị động.",
  },
};

export function WritingTask1Page() {
  const [items, setItems] = useState<{ id: string; title: string; chartType: string; difficulty: string; promptEn: string }[]>([]);
  const [chartType, setChartType] = useState("all");
  const [tab, setTab] = useState<"guide" | "bank">("bank");

  useEffect(() => {
    apiGet<{ items: typeof items }>(`/api/content/writing-task-1?chartType=${chartType}`).then((r) =>
      setItems(r.items),
    );
  }, [chartType]);

  const activeGuide = chartType !== "all" ? TASK1_QUICK_GUIDES[chartType] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Writing Task 1 Academy</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {items.length} đề luyện tập có biểu đồ số liệu SVG chính xác, dàn ý, chiến thuật từng dạng và phân tích lỗi người Việt.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/playbook/writing"
            className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)] text-xs font-semibold hover:bg-[var(--bg-subtle)]"
          >
            Bộ khung Task 1 cá nhân
          </Link>
          <Tabs
            tabs={[
              { id: "bank", label: "Ngân hàng đề Task 1" },
              { id: "guide", label: "Giáo trình & lỗi người Việt" },
            ]}
            active={tab}
            onChange={(t) => setTab(t as "guide" | "bank")}
          />
        </div>
      </div>

      {tab === "guide" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <Card className="space-y-2">
            <h2 className="text-lg font-semibold">Cách viết Overview đúng chuẩn</h2>
            <p className="text-[var(--ink-secondary)]">
              Em chưa cần quan tâm đến từng con số. Hãy nhìn xem đối tượng nào tăng, đối tượng nào giảm và có đặc điểm gì nổi bật nhất. Đó là những ý em cần đưa vào Overview. Không ghi số liệu chi tiết trong Overview để tránh lẫn với phần thân bài.
            </p>
          </Card>
          <Card className="space-y-2">
            <h2 className="text-lg font-semibold">Lỗi người Việt hay mắc ở Task 1</h2>
            <ul className="list-disc pl-5 space-y-1 text-[var(--ink-secondary)]">
              <li>
                <strong>by vs to:</strong> Tăng từ 20 lên 35 dùng <code>increased from 20 to 35</code> hoặc <code>increased by 15</code>.
              </li>
              <li>
                <strong>percentage vs percentage point:</strong> Từ 20% lên 25% là tăng 5 <code>percentage points</code> (không phải tăng 5%).
              </li>
              <li>
                <strong>number vs amount:</strong> <code>the number of cars</code> (đếm được) và <code>the amount of water</code> (không đếm được).
              </li>
              <li>
                <strong>Thì của động từ:</strong> Kiểm tra mốc năm trước khi viết để dùng quá khứ đơn hay dự đoán tương lai.
              </li>
            </ul>
          </Card>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {["all", "line", "bar", "pie", "table", "mixed", "map", "process"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setChartType(t)}
                className={`min-h-[38px] px-3 py-1 text-xs rounded border cursor-pointer ${
                  chartType === t
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                {t === "all" ? "Tất cả dạng" : t}
              </button>
            ))}
          </div>

          {activeGuide && (
            <Card className="space-y-2 text-xs border-[var(--accent-primary)]">
              <div className="font-bold text-sm text-[var(--accent-primary)]">
                Chiến thuật nhanh cho dạng {chartType.toUpperCase()}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div><strong>Cách đọc &amp; chọn số:</strong> {activeGuide.readVi}</div>
                <div><strong>Overview:</strong> {activeGuide.overviewVi}</div>
                <div><strong>Nhóm &amp; so sánh:</strong> {activeGuide.groupCompareVi}</div>
                <div><strong>Lỗi mất điểm:</strong> {activeGuide.pitfallsVi}</div>
              </div>
              <div className="text-[var(--ink-muted)]"><strong>Quản lý 20 phút:</strong> {activeGuide.timingVi}</div>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((it) => (
              <Card key={it.id} className="flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-num uppercase text-[var(--accent-primary)]">
                      {it.chartType}
                    </span>
                    <DifficultyTag band={it.difficulty} />
                  </div>
                  <h2 className="text-base font-bold">{it.title}</h2>
                  <p className="text-xs text-[var(--ink-secondary)] line-clamp-3">{it.promptEn}</p>
                </div>
                <Link
                  to={`/writing/workspace/task-1/${it.id}`}
                  className="block text-center py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm font-medium"
                >
                  Mở phòng viết Task 1
                </Link>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function WritingTask2Page() {
  const [items, setItems] = useState<{ id: string; title: string; questionType: string; topic: string; difficulty: string; promptEn: string }[]>([]);
  const [qType, setQType] = useState("all");
  const [tab, setTab] = useState<"bank" | "idea_bank">("bank");

  useEffect(() => {
    apiGet<{ items: typeof items }>(`/api/content/writing-task-2?questionType=${qType}`).then((r) =>
      setItems(r.items),
    );
  }, [qType]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Writing Task 2 Academy</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {items.length} đề luận bao phủ toàn bộ 10 dạng câu hỏi Task 2 (chiếm trọng số gấp đôi Task 1).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/playbook/writing"
            className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--accent-primary)] text-[var(--accent-primary)] text-xs font-semibold hover:bg-[var(--bg-subtle)]"
          >
            Bộ khung Task 2 & Idea Bank
          </Link>
          <Tabs
            tabs={[
              { id: "bank", label: "Ngân hàng đề Task 2" },
              { id: "idea_bank", label: "Idea Bank & cách lập luận" },
            ]}
            active={tab}
            onChange={(t) => setTab(t as "bank" | "idea_bank")}
          />
        </div>
      </div>

      {tab === "idea_bank" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <Card className="space-y-2">
            <h2 className="text-lg font-semibold">Khắc phục lỗi viết chung chung ở mức 5.5</h2>
            <p className="text-[var(--ink-secondary)]">
              Người học ở mức 5.5 thường viết câu khẳng định mà thiếu chuỗi giải thích "vì sao" và "dẫn tới hệ quả gì". Mỗi đoạn thân bài chỉ cần một luận điểm rõ ràng, giải thích cơ chế bằng 2 câu rồi mới đưa ví dụ cụ thể.
            </p>
            <Link to="/topics" className="text-[var(--accent-primary)] font-medium hover:underline inline-block">
              Mở Topic Encyclopedia để học kho ý tưởng 40 chủ đề
            </Link>
          </Card>
          <Card className="space-y-2">
            <h2 className="text-lg font-semibold">Không dùng một khuôn mẫu cho mọi dạng đề</h2>
            <ul className="list-disc pl-5 space-y-1 text-[var(--ink-secondary)]">
              <li><strong>Discuss both views:</strong> Trình bày công bằng hai phía và lồng quan điểm rõ ở mở bài, thân bài hoặc kết luận.</li>
              <li><strong>Outweigh:</strong> So sánh trực tiếp lý do vì sao bên này nặng ký hơn bên kia, không liệt kê rời rạc.</li>
              <li><strong>Two-part:</strong> Trả lời cân xứng cả hai câu hỏi trong đề để tránh mất điểm Task Response.</li>
            </ul>
          </Card>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {[
              "all",
              "opinion",
              "agree_disagree",
              "discuss_both_views",
              "advantages_disadvantages",
              "outweigh",
              "problems_solutions",
              "causes_effects",
              "two_part",
              "positive_negative",
              "mixed_type",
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
                {t === "all" ? "Tất cả dạng" : t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((it) => (
              <Card key={it.id} className="flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-num text-[var(--accent-primary)]">
                      {it.questionType}
                    </span>
                    <DifficultyTag band={it.difficulty} />
                  </div>
                  <h2 className="text-base font-bold">{it.title}</h2>
                  <p className="text-xs text-[var(--ink-secondary)] line-clamp-3">{it.promptEn}</p>
                </div>
                <Link
                  to={`/writing/workspace/task-2/${it.id}`}
                  className="block text-center py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm font-medium"
                >
                  Mở phòng viết Task 2
                </Link>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function WritingWorkspacePage() {
  const { taskType, id } = useParams<{ taskType: string; id: string }>();
  const [item, setItem] = useState<WritingTask1Item | WritingTask2Item | null>(null);

  useEffect(() => {
    if (!id) return;
    const endpoint =
      taskType === "task-1" ? `/api/content/writing-task-1/${id}` : `/api/content/writing-task-2/${id}`;
    apiGet<WritingTask1Item | WritingTask2Item>(endpoint).then(setItem);
  }, [taskType, id]);

  if (!item) return <div className="p-6 text-sm">Đang tải không gian viết...</div>;
  return <WritingSplitWorkspace item={item} />;
}

export function WritingReviewPage() {
  const [drafts, setDrafts] = useState<{ id: string; task_id: string; task_type: string; word_count: number; updated_at: string }[]>([]);

  useEffect(() => {
    apiGet<{ writing: typeof drafts }>("/api/user/history").then((r) => setDrafts(r.writing));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Xem lại bài viết đã lưu</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {drafts.map((d) => (
          <Card key={d.id} className="flex items-center justify-between">
            <div>
              <div className="font-semibold">{d.task_id}</div>
              <div className="text-xs text-[var(--ink-secondary)]">
                {d.task_type} | {d.word_count} từ
              </div>
            </div>
            <Link
              to={`/writing/workspace/${d.task_type === "writing_task_1" ? "task-1" : "task-2"}/${d.task_id}`}
              className="px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm"
            >
              Mở lại bài
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
