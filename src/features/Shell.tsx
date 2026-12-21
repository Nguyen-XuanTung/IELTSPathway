import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { BookA, ClipboardList, Compass, RotateCcw, Search, Settings } from "lucide-react";
import { isDue } from "@shared/domain/cards";
import { useCards } from "@/lib/cards";
import { storageBackend, useWriteError } from "@/lib/store";
import { SearchDialog } from "./Search";

/** Máy tính thấy hết sáu kỹ năng. Điện thoại có bốn ô, ô đầu mở trang chủ với sáu kỹ năng. */
const NAV = [
  { to: "/listening", label: "Listening" },
  { to: "/reading", label: "Reading" },
  { to: "/writing", label: "Writing" },
  { to: "/speaking", label: "Speaking" },
  { to: "/vocabulary", label: "Từ vựng" },
  { to: "/grammar", label: "Ngữ pháp" },
  { to: "/tests", label: "Thi thử" },
  { to: "/review", label: "Ôn tập" },
].map((n) => ({ ...n, match: new RegExp(`^${n.to}(/|$)${n.to === "/review" ? "|^/saved" : ""}`) }));
const PHONE = [
  { to: "/", label: "Luyện tập", icon: Compass, match: /^\/($|listening|reading|writing|speaking|grammar|topics|explore)/ },
  { to: "/vocabulary", label: "Từ vựng", icon: BookA, match: /^\/vocabulary/ },
  { to: "/tests", label: "Thi thử", icon: ClipboardList, match: /^\/tests/ },
  { to: "/review", label: "Ôn tập", icon: RotateCcw, match: /^\/(review|saved)/ },
];

export function Shell({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const [searching, setSearching] = useState(false);
  const due = useCards().filter((c) => isDue(c.value)).length;
  const writeError = useWriteError();

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const badge = due > 0 ? <span className="ml-1 rounded-full bg-mark px-1.5 text-sm leading-5 text-mark-ink" aria-label={`${due} mục đến hạn`}>{due > 99 ? "99+" : due}</span> : null;
  return (
    <div className="min-h-dvh">
      <a href="#main" className="btn btn-main sr-only z-50 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Tới nội dung chính</a>
      <header className="sticky top-0 z-30 border-b border-line bg-page">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-1 px-4 sm:px-6">
          <Link to="/" aria-label="IELTSPathway, về trang chủ" className="mr-auto shrink-0 lg:mr-5"><span aria-hidden className="flex items-baseline"><span className="font-head text-[1.45rem] font-extrabold tracking-tight">IELTS</span><span className="hand -ml-0.5 text-[1.12rem] leading-none text-accent">pathway</span></span></Link>
          <nav aria-label="Chính" className="mr-auto hidden h-full lg:block">
            <ul className="flex h-full">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} aria-current={n.match.test(pathname) ? "page" : undefined} className={`flex h-full items-center border-b-[3px] px-2.5 font-semibold xl:px-3.5 ${n.match.test(pathname) ? "border-accent text-accent" : "border-transparent text-soft hover:border-line hover:text-ink"}`}>
                    {n.label}{n.to === "/review" ? badge : null}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <button type="button" onClick={() => setSearching(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-soft hover:bg-sunken hover:text-ink" aria-label="Tìm kiếm" aria-keyshortcuts="Control+K">
            <Search size={20} aria-hidden /> <span className="hidden sm:inline lg:hidden xl:inline">Tìm kiếm</span>
          </button>
          <Link to="/settings" aria-label="Cài đặt" className="-mr-2 inline-flex size-11 items-center justify-center rounded-lg text-soft hover:bg-sunken hover:text-ink"><Settings size={20} aria-hidden /></Link>
        </div>
      </header>
      {storageBackend() === "memory" || writeError ? (
        <p role="alert" className="bg-bad-soft px-4 py-2 text-center text-bad">
          {writeError ? "Máy vừa từ chối lưu dữ liệu, có thể do hết dung lượng." : "Trình duyệt đang chặn lưu trữ, tiến độ sẽ mất khi đóng trang."}{" "}
          <Link className="link text-bad" to="/settings#backup">Xuất bản sao lưu</Link>
        </p>
      ) : null}
      {children}
      <nav aria-label="Chính" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {PHONE.map((n) => {
            const on = n.match.test(pathname);
            return (
              <li key={n.to} className="flex-1">
                <Link to={n.to} aria-current={on ? "page" : undefined} className={`relative flex min-h-15 flex-col items-center justify-center gap-0.5 text-[0.82rem] font-semibold ${on ? "text-accent" : "text-soft"}`}>
                  <n.icon size={22} strokeWidth={on ? 2.4 : 1.9} aria-hidden />
                  {n.label}
                  {n.to === "/review" && due ? <span className="absolute right-[18%] top-1">{badge}</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {searching ? <SearchDialog onClose={() => setSearching(false)} /> : null}
    </div>
  );
}
