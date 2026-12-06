import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarRange,
  ClipboardCheck,
  PenTool,
  FileText,
  BookOpen,
  Mic,
  Volume2,
  BookMarked,
  Layers,
  Globe2,
  Target,
  Timer,
  Bot,
  AlertTriangle,
  BarChart3,
  History,
  Bookmark,
  StickyNote,
  Search,
  Settings,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
  Menu,
  X,
  LogOut,
  Zap,
  ChevronDown,
  Compass,
  User,
} from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import { ContextualAiTutorDrawer } from "../tutor/ContextualAiTutorDrawer";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Hôm nay",
    items: [
      { to: "/", label: "Hôm nay", icon: LayoutDashboard },
      { to: "/train", label: "Luyện đề thông minh", icon: Target },
    ],
  },
  {
    title: "Luyện thi IELTS",
    items: [
      { to: "/exam-prep", label: "Trung tâm Luyện thi", icon: ClipboardCheck },
      { to: "/playbook", label: "My Playbook (Bộ khung)", icon: BookMarked },
      { to: "/reading", label: "Reading", icon: BookOpen },
      { to: "/writing/task-1", label: "Writing Task 1", icon: PenTool },
      { to: "/writing/task-2", label: "Writing Task 2", icon: FileText },
      { to: "/speaking/studio", label: "Speaking Studio", icon: Mic },
      { to: "/mock-tests", label: "Thi thử IELTS", icon: Timer },
      { to: "/band-booster", label: "Band Booster", icon: Zap },
    ],
  },
  {
    title: "Khám phá tiếng Anh",
    items: [
      { to: "/discover", label: "Khám phá tổng hợp", icon: Compass },
      { to: "/discover/videos", label: "Watch & Speak (Video)", icon: Globe2 },
      { to: "/discover/stories", label: "Story Library (Truyện)", icon: BookOpen },
      { to: "/discover/world", label: "Discover the World", icon: Globe2 },
      { to: "/discover/what-if", label: "What If? English", icon: Zap },
      { to: "/discover/think", label: "Hiểu trực tiếp (Context)", icon: Target },
      { to: "/discover/shadowing", label: "Shadowing & Kể lại", icon: Volume2 },
    ],
  },
  {
    title: "Của tôi",
    items: [
      { to: "/me", label: "Góc học tập của tôi", icon: User },
      { to: "/errors", label: "Ôn lỗi sai", icon: AlertTriangle },
      { to: "/flashcards", label: "Từ & Cụm từ (FSRS)", icon: Layers },
      { to: "/analytics", label: "Tiến độ và Readiness", icon: BarChart3 },
    ],
  },
];

const REFERENCE_NAV_ITEMS: NavItem[] = [
  { to: "/discover/serials", label: "Truyện nhiều chương", icon: BookOpen },
  { to: "/discover/phrases", label: "Cụm từ theo ngữ cảnh", icon: Layers },
  { to: "/discover/collections", label: "Narrow Reading", icon: Globe2 },
  { to: "/writing/sentence-lab", label: "Luyện câu và đoạn", icon: PenTool },
  { to: "/grammar", label: "Grammar Academy", icon: BookMarked },
  { to: "/vocabulary", label: "Vocabulary Academy", icon: Layers },
  { to: "/speaking/part-1", label: "Speaking Part 1", icon: Mic },
  { to: "/speaking/part-2", label: "Speaking Part 2", icon: Mic },
  { to: "/speaking/part-3", label: "Speaking Part 3", icon: Mic },
  { to: "/speaking/pronunciation", label: "Pronunciation Lab", icon: Volume2 },
  { to: "/topics", label: "Topic Encyclopedia", icon: Globe2 },
  { to: "/practice", label: "Ngân hàng bài tập và PDF", icon: Target },
  { to: "/study-plan", label: "Lộ trình 24 tuần", icon: CalendarRange },
  { to: "/diagnostic", label: "Kiểm tra đầu vào", icon: ClipboardCheck },
  { to: "/ai-tutor", label: "Gia sư AI", icon: Bot },
  { to: "/history", label: "Lịch sử học", icon: History },
  { to: "/bookmarks", label: "Đã lưu", icon: Bookmark },
  { to: "/notes", label: "Ghi chú cá nhân", icon: StickyNote },
  { to: "/search", label: "Tìm kiếm toàn hệ thống", icon: Search },
  { to: "/settings", label: "Cài đặt & Backup", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { authStatus, logout, theme, toggleTheme, focusMode, setFocusMode, openTutor } =
    useAppContext();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        navigate("/search");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    if (quickQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(quickQuery.trim())}`);
    } else {
      navigate("/search");
    }
    setMobileNavOpen(false);
  }

  function renderNavContent(mobileTouch = false) {
    const itemPad = mobileTouch ? "min-h-[44px] py-2.5 text-sm" : "py-1.5 text-sm";
    return (
      <nav aria-label="Điều hướng chính" className="p-4 space-y-5">
        <div className="pb-3 border-b border-[var(--border-subtle)]">
          <div className="font-editorial text-lg font-bold text-[var(--ink-primary)]">
            IELTS Pathway 7.5
          </div>
          <div className="text-xs text-[var(--ink-muted)] mt-0.5">
            Luyện đề, sửa lỗi, tăng band từ 5.5 lên 7.5+
          </div>
        </div>

        {PRIMARY_NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-2.5 text-xs font-semibold text-[var(--ink-muted)]">
              {group.title}
            </div>
            <ul className="space-y-0.5 list-none m-0 p-0">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === "/"}
                      onClick={() => setMobileNavOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-2.5 rounded-md transition-colors ${itemPad} ${
                          isActive
                            ? "bg-[var(--accent-primary)] text-white font-medium"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        <details className="pt-2 border-t border-[var(--border-subtle)]">
          <summary className="px-2.5 py-2 text-xs font-semibold text-[var(--ink-muted)] cursor-pointer flex items-center justify-between list-none">
            <span>Tra cứu và công cụ bổ trợ</span>
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </summary>
          <ul className="space-y-0.5 list-none m-0 p-0 mt-1">
            {REFERENCE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-2.5 rounded-md transition-colors ${itemPad} ${
                        isActive
                          ? "bg-[var(--accent-primary)] text-white font-medium"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </details>
      </nav>
    );
  }

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--ink-primary)] overflow-x-clip">
      {!focusMode && (
        <aside className="hidden lg:block w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-y-auto max-h-screen sticky top-0">
          {renderNavContent(false)}
        </aside>
      )}

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[86vw] max-w-xs bg-[var(--bg-surface)] border-r border-[var(--border-strong)] overflow-y-auto h-full pb-8">
            <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-subtle)]">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">Menu học tập</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Đóng menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-4 pt-3">
              <form onSubmit={handleQuickSearch} className="flex gap-2">
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Tìm đề, từ, lỗi..."
                  className="flex-1 min-h-[40px] px-3 py-1.5 text-sm rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                />
                <button
                  type="submit"
                  aria-label="Tìm kiếm"
                  className="min-w-[44px] min-h-[40px] px-3 rounded-md bg-[var(--accent-primary)] text-white text-xs font-medium cursor-pointer"
                >
                  Tìm
                </button>
              </form>
            </div>
            {renderNavContent(true)}
          </div>
          <div
            className="flex-1 bg-black/40"
            role="presentation"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-3 sm:px-4 lg:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <NavLink to="/" className="lg:hidden font-editorial text-base font-bold truncate">
              IELTS 7.5
            </NavLink>
            <form onSubmit={handleQuickSearch} className="hidden sm:flex items-center">
              <label htmlFor="global-quick-search" className="sr-only">
                Tìm kiếm bài học hoặc từ vựng
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="global-quick-search"
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Tìm đề, lỗi sai, từ vựng (Ctrl+K)"
                  className="pl-8 pr-3 py-1.5 text-sm rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] w-56 md:w-72"
                />
              </div>
            </form>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <NavLink
              to="/search"
              aria-label="Mở tìm kiếm"
              className="sm:hidden min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </NavLink>
            <NavLink
              to="/train"
              className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 text-xs sm:text-sm rounded-md bg-[var(--accent-primary)] text-white font-medium hover:bg-[var(--accent-primary-hover)]"
            >
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Luyện ngay</span>
            </NavLink>
            <button
              type="button"
              onClick={() => openTutor()}
              aria-label="Mở gia sư AI"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 text-sm rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] cursor-pointer"
            >
              <Bot className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="hidden sm:inline">Gia sư</span>
            </button>
            <button
              type="button"
              onClick={() => setFocusMode(!focusMode)}
              aria-label={focusMode ? "Hiện thanh điều hướng" : "Chế độ tập trung"}
              title={focusMode ? "Hiện thanh điều hướng" : "Chế độ tập trung"}
              className="hidden lg:inline-flex p-2 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] cursor-pointer"
            >
              {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Chuyển sang giao diện tối" : "Chuyển sang giao diện sáng"}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] cursor-pointer"
            >
              {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            {authStatus.authRequired && authStatus.authenticated && (
              <button
                type="button"
                onClick={logout}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 text-xs rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span className="hidden md:inline">Đăng xuất</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-4 lg:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile bottom quick navigation (4 focused tabs: Hôm nay, Luyện thi, Khám phá, Của tôi) */}
        <nav
          aria-label="Điều hướng nhanh trên di động"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] grid grid-cols-4 text-xs pb-[env(safe-area-inset-bottom)]"
        >
          {[
            { to: "/", label: "Hôm nay", icon: LayoutDashboard },
            { to: "/exam-prep", label: "Luyện thi", icon: Target },
            { to: "/discover", label: "Khám phá", icon: Compass },
            { to: "/me", label: "Của tôi", icon: User },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center min-h-[56px] py-2 gap-0.5 ${
                    isActive ? "text-[var(--accent-primary)] font-semibold" : "text-[var(--ink-secondary)]"
                  }`
                }
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <ContextualAiTutorDrawer />
    </div>
  );
}
