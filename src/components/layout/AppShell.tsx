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
} from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import { ContextualAiTutorDrawer } from "../tutor/ContextualAiTutorDrawer";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Tổng quan",
    items: [
      { to: "/", label: "Bảng điều khiển", icon: LayoutDashboard },
      { to: "/study-plan", label: "Lộ trình 24 tuần", icon: CalendarRange },
      { to: "/diagnostic", label: "Kiểm tra đầu vào", icon: ClipboardCheck },
    ],
  },
  {
    title: "Kỹ năng chính",
    items: [
      { to: "/writing/task-1", label: "Writing Task 1", icon: PenTool },
      { to: "/writing/task-2", label: "Writing Task 2", icon: FileText },
      { to: "/writing/sentence-lab", label: "Luyện câu & đoạn", icon: PenTool },
      { to: "/reading", label: "Reading Academy", icon: BookOpen },
      { to: "/speaking/part-1", label: "Speaking Part 1", icon: Mic },
      { to: "/speaking/part-2", label: "Speaking Part 2", icon: Mic },
      { to: "/speaking/part-3", label: "Speaking Part 3", icon: Mic },
      { to: "/speaking/studio", label: "Speaking Studio", icon: Mic },
      { to: "/speaking/pronunciation", label: "Pronunciation Lab", icon: Volume2 },
    ],
  },
  {
    title: "Nền tảng & Chủ đề",
    items: [
      { to: "/grammar", label: "Grammar Academy", icon: BookMarked },
      { to: "/vocabulary", label: "Vocabulary Academy", icon: Layers },
      { to: "/flashcards", label: "Flashcards FSRS", icon: Layers },
      { to: "/topics", label: "Topic Encyclopedia", icon: Globe2 },
      { to: "/practice", label: "Ngân hàng bài tập", icon: Target },
    ],
  },
  {
    title: "Thi thử & Ôn tập",
    items: [
      { to: "/mock-tests", label: "Thi thử IELTS", icon: Timer },
      { to: "/ai-tutor", label: "AI Tutor", icon: Bot },
      { to: "/errors", label: "Sổ lỗi sai", icon: AlertTriangle },
      { to: "/analytics", label: "Phân tích tiến độ", icon: BarChart3 },
      { to: "/history", label: "Lịch sử học", icon: History },
      { to: "/bookmarks", label: "Đã lưu", icon: Bookmark },
      { to: "/notes", label: "Ghi chú cá nhân", icon: StickyNote },
      { to: "/search", label: "Tìm kiếm", icon: Search },
      { to: "/settings", label: "Cài đặt", icon: Settings },
    ],
  },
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
  }

  const sidebarContent = (
    <nav aria-label="Điều hướng chính" className="p-4 space-y-5 text-sm">
      <div className="pb-3 border-b border-[var(--border-subtle)]">
        <div className="font-editorial text-lg font-bold text-[var(--ink-primary)]">
          IELTS Pathway 7.5
        </div>
        <div className="text-xs text-[var(--ink-muted)] mt-0.5">
          Lộ trình thực chiến 5.5 lên 7.5+
        </div>
      </div>
      {NAV_GROUPS.map((group) => (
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
                      `flex items-center gap-2.5 px-2.5 py-1.5 rounded-md transition-colors ${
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
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {!focusMode && (
        <aside className="hidden lg:block w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-y-auto max-h-screen sticky top-0">
          {sidebarContent}
        </aside>
      )}

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 bg-[var(--bg-surface)] border-r border-[var(--border-strong)] overflow-y-auto h-full">
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Đóng menu"
                className="p-2 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
          <div
            className="flex-1 bg-black/40"
            role="presentation"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-4 lg:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden p-2 rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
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
                  placeholder="Tìm từ vựng, chủ đề, dạng bài (Ctrl+K)"
                  className="pl-8 pr-3 py-1.5 text-sm rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] w-64 md:w-80"
                />
              </div>
            </form>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openTutor()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] cursor-pointer"
            >
              <Bot className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="hidden sm:inline">Gia sư AI</span>
            </button>
            <button
              type="button"
              onClick={() => setFocusMode(!focusMode)}
              aria-label={focusMode ? "Hiện thanh điều hướng" : "Chế độ tập trung"}
              title={focusMode ? "Hiện thanh điều hướng" : "Chế độ tập trung"}
              className="p-2 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] cursor-pointer"
            >
              {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Chuyển sang giao diện tối" : "Chuyển sang giao diện sáng"}
              className="p-2 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] cursor-pointer"
            >
              {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            {authStatus.authRequired && authStatus.authenticated && (
              <button
                type="button"
                onClick={logout}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span className="hidden md:inline">Đăng xuất</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile bottom quick navigation (max 5 items) */}
        <nav
          aria-label="Điều hướng nhanh trên di động"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] grid grid-cols-5 text-xs pb-[env(safe-area-inset-bottom)]"
        >
          {[
            { to: "/", label: "Hôm nay", icon: LayoutDashboard },
            { to: "/flashcards", label: "Từ vựng", icon: Layers },
            { to: "/reading", label: "Reading", icon: BookOpen },
            { to: "/speaking/studio", label: "Speaking", icon: Mic },
            { to: "/errors", label: "Sổ lỗi", icon: AlertTriangle },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center min-h-[52px] py-2 gap-0.5 ${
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
