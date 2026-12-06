import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiDelete, apiGet, apiPatch, apiPost } from "../lib/api";
import { AlertBanner, Button, Card, EmptyState } from "../components/ui/Primitives";
import { BilingualModeBar } from "../components/bilingual/BilingualEngine";
import type { LearnerProfile } from "@shared/schemas/user";
import { useAppContext } from "../context/AppContext";

export function StudyHistoryPage() {
  const [history, setHistory] = useState<{
    writing: { id: string; task_id: string; task_type: string; word_count: number; updated_at: string }[];
    reading: { id: string; passage_or_test_id: string; raw_score: number | null; total_questions: number; updated_at: string }[];
    speaking: { id: string; prompt_id: string; part: string; created_at: string }[];
    lessons: { lesson_id: string; skill: string; mastery_score: number; last_practiced_at: string }[];
  } | null>(null);

  useEffect(() => {
    apiGet<typeof history>("/api/user/history").then(setHistory);
  }, []);

  if (!history) return <div className="p-6 text-sm">Đang tải lịch sử học tập...</div>;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold pb-3 border-b border-[var(--border-subtle)]">Lịch sử học tập</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <Card className="space-y-2">
          <h2 className="text-base font-semibold">Writing ({history.writing.length})</h2>
          {history.writing.map((w) => (
            <div key={w.id} className="flex justify-between">
              <Link to={`/writing/workspace/${w.task_type === "writing_task_1" ? "task-1" : "task-2"}/${w.task_id}`} className="text-[var(--accent-primary)] hover:underline">
                {w.task_id}
              </Link>
              <span className="font-mono-num text-xs">{w.word_count} từ</span>
            </div>
          ))}
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-semibold">Reading ({history.reading.length})</h2>
          {history.reading.map((r) => (
            <div key={r.id} className="flex justify-between">
              <Link to={`/reading/workspace/${r.passage_or_test_id}`} className="text-[var(--accent-primary)] hover:underline">
                {r.passage_or_test_id}
              </Link>
              <span className="font-mono-num text-xs">
                {r.raw_score ?? "-"}/{r.total_questions}
              </span>
            </div>
          ))}
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-semibold">Speaking ({history.speaking.length})</h2>
          {history.speaking.map((s) => (
            <div key={s.id} className="flex justify-between">
              <span>{s.prompt_id} ({s.part})</span>
              <span className="font-mono-num text-xs">{s.created_at.slice(0, 10)}</span>
            </div>
          ))}
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-semibold">Grammar Lessons ({history.lessons.length})</h2>
          {history.lessons.map((l) => (
            <div key={l.lesson_id} className="flex justify-between">
              <Link to={`/grammar/${l.lesson_id}`} className="text-[var(--accent-primary)] hover:underline">
                {l.lesson_id}
              </Link>
              <span className="font-mono-num text-xs">{l.mastery_score}%</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

export function BookmarksPage() {
  const [items, setItems] = useState<{ id: string; item_id: string; skill: string; title: string; route: string }[]>([]);

  const load = useCallback(async () => {
    const r = await apiGet<{ items: typeof items }>("/api/user/bookmarks");
    setItems(r.items);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold pb-3 border-b border-[var(--border-subtle)]">Mục đã lưu</h1>
      {items.length === 0 ? (
        <EmptyState title="Chưa có mục nào được lưu" description="Bấm nút Lưu trong bất kỳ bài học, đề Writing hoặc bài đọc Reading nào để truy cập lại nhanh." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          {items.map((b) => (
            <Card key={b.id} className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono-num text-[var(--ink-muted)]">{b.skill}</div>
                <Link to={b.route} className="font-semibold hover:underline text-[var(--accent-primary)]">
                  {b.title}
                </Link>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await apiDelete(`/api/user/bookmarks/${b.id}`);
                  await load();
                }}
              >
                Bỏ lưu
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function PersonalNotesPage() {
  const [notes, setNotes] = useState<{ id: string; title: string; content: string; updated_at: string }[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const load = useCallback(async () => {
    const r = await apiGet<{ items: typeof notes }>("/api/user/notes");
    setNotes(r.items);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    await apiPost("/api/user/notes", { title: title || "Ghi chú học tập", content });
    setTitle("");
    setContent("");
    await load();
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <h1 className="text-2xl font-bold pb-3 border-b border-[var(--border-subtle)]">Ghi chú cá nhân</h1>
      <Card>
        <form onSubmit={saveNote} className="space-y-3 text-sm">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiêu đề ghi chú..."
            className="w-full px-3 py-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          />
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Ghi lại cấu trúc hay, nhận xét từ giáo viên hoặc điểm cần lưu ý..."
            className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          />
          <Button type="submit">Lưu ghi chú</Button>
        </form>
      </Card>
      <div className="space-y-3">
        {notes.map((n) => (
          <Card key={n.id} className="space-y-1 text-sm">
            <div className="flex items-center justify-between">
              <strong>{n.title}</strong>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await apiDelete(`/api/user/notes/${n.id}`);
                  await load();
                }}
              >
                Xóa
              </Button>
            </div>
            <p className="whitespace-pre-line text-[var(--ink-secondary)]">{n.content}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SearchPage() {
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [skill, setSkill] = useState("all");
  const [results, setResults] = useState<{ id: string; skill: string; topic: string; difficulty: string; title: string; snippet: string; route?: string }[]>([]);

  const runSearch = useCallback(async (qStr: string, sk: string) => {
    if (!qStr.trim()) {
      setResults([]);
      return;
    }
    const r = await apiGet<{ items: typeof results }>(
      `/api/content/search?q=${encodeURIComponent(qStr)}&skill=${sk}`,
    );
    setResults(r.items);
  }, []);

  useEffect(() => {
    const initial = params.get("q") ?? "";
    if (initial) {
      setQuery(initial);
      runSearch(initial, skill);
    }
  }, [params, runSearch, skill]);

  function resolveRoute(item: { id: string; skill: string; route?: string }): string {
    switch (item.skill) {
      case "grammar":
        return `/grammar/${item.id}`;
      case "writing_task_1":
        return `/writing/workspace/task-1/${item.id}`;
      case "writing_task_2":
        return `/writing/workspace/task-2/${item.id}`;
      case "reading":
        return `/reading/workspace/${item.id}`;
      case "topics":
        return `/topics/${item.id}`;
      case "vocabulary":
        return "/vocabulary";
      case "playbook":
        return "/playbook";
      case "video":
        return `/discover/video/${item.id}`;
      case "story":
        return `/discover/story/${item.id}`;
      case "serial":
        return `/discover/serial/${item.id}/1`;
      case "discover_world":
        return `/discover/world/${item.id}`;
      case "what_if":
        return `/discover/what-if/${item.id}`;
      case "phrase":
        return "/discover/phrases";
      case "collection":
        return "/discover/collections";
      default:
        return item.route || "/";
    }
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <h1 className="text-2xl font-bold pb-3 border-b border-[var(--border-subtle)]">
        Tìm kiếm toàn hệ thống (SQLite FTS5)
      </h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(query, skill);
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập từ khóa tiếng Anh hoặc tiếng Việt..."
          className="flex-1 min-w-[220px] px-3 py-2 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        />
        <select
          aria-label="Lọc kỹ năng tìm kiếm"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          className="px-3 py-2 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        >
          <option value="all">Tất cả</option>
          <option value="grammar">Grammar</option>
          <option value="vocabulary">Vocabulary</option>
          <option value="writing_task_1">Writing Task 1</option>
          <option value="writing_task_2">Writing Task 2</option>
          <option value="reading">Reading</option>
          <option value="topics">Topic Encyclopedia</option>
          <option value="playbook">My IELTS Playbook</option>
          <option value="video">Video giáo dục</option>
          <option value="story">Truyện ngắn tiếng Anh</option>
          <option value="serial">Truyện nhiều chương</option>
          <option value="discover_world">Discover the World</option>
          <option value="what_if">What If? English Edition</option>
          <option value="phrase">Cụm từ theo ngữ cảnh</option>
          <option value="saved">Đã lưu của tôi</option>
        </select>
        <Button type="submit">Tìm kiếm</Button>
      </form>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          "học viết mở bài",
          "agree disagree",
          "truyện bí ẩn dễ đọc",
          "video khoa học",
          "câu chuyện về lập trình",
          "cụm từ chỉ nguyên nhân",
          "bài chưa đọc",
        ].map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => {
              setQuery(chip);
              runSearch(chip, skill);
            }}
            className="px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] cursor-pointer"
          >
            {chip}
          </button>
        ))}
      </div>

      <div className="space-y-2.5 text-sm">
        {results.map((r) => (
          <Card key={`${r.skill}-${r.id}`} className="space-y-1">
            <div className="text-xs font-mono-num text-[var(--ink-muted)]">
              {r.skill} | Band {r.difficulty}
            </div>
            <Link to={resolveRoute(r)} className="text-base font-bold text-[var(--accent-primary)] hover:underline">
              {r.title}
            </Link>
            <div className="text-xs text-[var(--ink-secondary)]">{r.snippet}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SettingsPage() {
  const {
    refreshProfile,
    toggleTheme,
    theme,
    bilingualMode,
    beginnerSupport,
    setBilingualMode,
    setBeginnerSupport,
  } = useAppContext();
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [aiStatus, setAiStatus] = useState<{
    hasServerKey: boolean;
    liveEnabled: boolean;
    cloudManaged?: boolean;
    monthlyCalls: number;
    monthlyCostUsd: number;
    monthlyBudgetUsd: number;
  } | null>(null);
  const [syncStatus, setSyncStatus] = useState<{
    mode: string;
    persistentCloud: boolean;
  } | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [budgetInput, setBudgetInput] = useState("5");
  const [statusMsg, setStatusMsg] = useState("");

  const load = useCallback(async () => {
    const res = await apiGet<{
      profile: LearnerProfile;
      aiStatus: typeof aiStatus;
      syncStatus?: typeof syncStatus;
    }>("/api/user/profile");
    setProfile(res.profile);
    setAiStatus(res.aiStatus);
    setSyncStatus(res.syncStatus ?? null);
    setBudgetInput(String(res.profile.aiBudgetMonthlyUsd));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveProfileSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    await apiPatch("/api/user/profile", {
      displayName: profile.displayName,
      targetOverallBand: profile.targetOverallBand,
      aiBudgetMonthlyUsd: Number(budgetInput),
      aiLiveEnabled: profile.aiLiveEnabled,
    });
    await refreshProfile();
    setStatusMsg("Đã lưu cài đặt hồ sơ.");
  }

  async function saveGeminiKey() {
    await apiPost("/api/user/ai-key", { apiKey: apiKeyInput.trim() || null });
    setApiKeyInput("");
    await load();
    setStatusMsg("Đã cập nhật khóa Gemini API phía server.");
  }

  async function exportBackup() {
    const bundle = await apiGet("/api/user/backup/export");
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ielts-pathway-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await apiPost<{ restoredRows: number }>("/api/user/backup/import", JSON.parse(text));
    setStatusMsg(`Đã khôi phục ${res.restoredRows} bản ghi từ bản sao lưu.`);
    await load();
  }

  if (!profile) return <div className="p-6 text-sm">Đang tải cài đặt...</div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-bold pb-3 border-b border-[var(--border-subtle)]">Cài đặt hệ thống</h1>

      {statusMsg && <AlertBanner tone="ok">{statusMsg}</AlertBanner>}

      <Card className="space-y-4 text-sm">
        <h2 className="text-lg font-semibold">Hồ sơ mục tiêu và giao diện</h2>
        <form onSubmit={saveProfileSettings} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs font-semibold block">Tên hiển thị</span>
              <input
                type="text"
                value={profile.displayName}
                onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold block">Mục tiêu Overall Band</span>
              <input
                type="number"
                step="0.5"
                min="5.5"
                max="9.0"
                value={profile.targetOverallBand}
                onChange={(e) => setProfile({ ...profile, targetOverallBand: Number(e.target.value) })}
                className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span>Giao diện hiện tại: {theme === "light" ? "Sáng (Giấy ngà)" : "Tối"}</span>
            <Button variant="secondary" size="sm" onClick={toggleTheme}>
              Đổi giao diện
            </Button>
          </div>

          <Button type="submit">Lưu cài đặt</Button>
        </form>
      </Card>

      <Card className="space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Hỗ trợ song ngữ Anh Việt và nền tảng</h2>
        <p className="text-xs text-[var(--ink-secondary)]">
          Chọn cách hiển thị dịch nghĩa mặc định trên toàn bộ bài Reading, Writing, Speaking và Grammar. Tùy chọn này được đồng bộ giữa điện thoại và máy tính và có trong bản sao lưu.
        </p>
        <BilingualModeBar
          mode={bilingualMode}
          onModeChange={(m) => {
            void setBilingualMode(m);
            setStatusMsg("Đã cập nhật chế độ hiển thị song ngữ.");
          }}
          beginnerSupport={beginnerSupport}
          onBeginnerSupportChange={(b) => {
            void setBeginnerSupport(b);
            setStatusMsg("Đã cập nhật tùy chọn hỗ trợ nền tảng.");
          }}
        />
      </Card>

      <Card className="space-y-4 text-sm">
        <h2 className="text-lg font-semibold">Cấu hình Gemini API (tùy chọn, lưu phía server)</h2>
        <AlertBanner tone="info">
          Gói Google AI Ultra trên web không mặc định miễn phí Gemini API. API key chỉ được lưu trong file riêng tư phía server, không bao giờ gửi xuống trình duyệt. Mọi tính năng học vẫn hoạt động đầy đủ hoặc qua chế độ Gemini Ultra thủ công khi chưa nhập key.
        </AlertBanner>
        {aiStatus && (
          <div className="text-xs font-mono-num text-[var(--ink-secondary)]">
            Trạng thái key server: {aiStatus.hasServerKey ? "Đã có key" : "Chưa cấu hình"} | Chi phí tháng này: ${aiStatus.monthlyCostUsd.toFixed(4)} / ${aiStatus.monthlyBudgetUsd.toFixed(2)} ({aiStatus.monthlyCalls} lượt gọi)
          </div>
        )}
        {aiStatus?.cloudManaged ? (
          <div className="p-3 rounded bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)]">
            Trên bản cloud, API key không thể ghi xuống ổ đĩa tạm. Nếu muốn bật Gemini API sau này, hãy thêm biến bí mật GEMINI_API_KEY trong phần Environment trên Render rồi bật công tắc bên dưới.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Nhập Gemini API key (hoặc để trống để xóa key)"
              className="flex-1 min-w-[240px] px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
            <Button variant="secondary" size="sm" onClick={saveGeminiKey}>
              Cập nhật key server
            </Button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={profile.aiLiveEnabled}
              onChange={(e) => setProfile({ ...profile, aiLiveEnabled: e.target.checked })}
            />
            <span>Cho phép gọi Gemini API trực tiếp khi làm bài</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <span>Giới hạn ngân sách tháng (USD):</span>
            <input
              type="number"
              min="0"
              max="200"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="w-20 px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-num"
            />
          </label>
        </div>
      </Card>

      <Card className="space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Sao lưu và đồng bộ dữ liệu cá nhân</h2>
        {syncStatus && (
          <AlertBanner tone={syncStatus.persistentCloud ? "ok" : "info"}>
            {syncStatus.persistentCloud
              ? "Đang chạy trên Cloudflare D1 Cloud Database. Hồ sơ, bài viết, FSRS, sổ lỗi sai, điểm Reading và transcript Speaking được đồng bộ giữa điện thoại, máy tính bảng và máy tính. Bản thu âm micro lưu cục bộ trong IndexedDB của từng trình duyệt."
              : "Đang chạy ở chế độ SQLite Local trên máy tính. Bạn có thể xuất tệp sao lưu JSON rồi nhập sang bản cloud để chuyển toàn bộ tiến độ."}
          </AlertBanner>
        )}
        <p className="text-xs text-[var(--ink-secondary)]">
          Xuất toàn bộ tiến độ, nháp bài viết, lịch sử FSRS và Sổ lỗi sai ra tệp JSON để sao lưu hoặc chuyển máy.
        </p>
        <div className="flex flex-wrap gap-3 items-center">
          <Button variant="secondary" size="sm" onClick={exportBackup}>
            Xuất bản sao lưu JSON
          </Button>
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-sm cursor-pointer">
            <span>Nhập bản sao lưu JSON</span>
            <input type="file" accept="application/json" onChange={importBackup} className="sr-only" />
          </label>
        </div>
      </Card>
    </div>
  );
}
