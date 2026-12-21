import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowLeft, Pause, Play, Volume2, X } from "lucide-react";
import type { Cue } from "@shared/schemas/learn";
import { MissingError, OfflineError, type Loaded } from "@/lib/data";
import { pause, play, speakWithDevice, stop, usePlayer } from "@/lib/player";

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <main id="main" className={`mx-auto w-full px-4 pb-28 pt-5 sm:px-6 md:pt-8 lg:pb-16 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>{children}</main>;
}

export function useTitle(title: string | undefined): void {
  useEffect(() => {
    document.title = title ? `${title} · IELTSPathway` : "IELTSPathway";
  }, [title]);
}

export function Back({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="mb-4 inline-flex min-h-9 items-center gap-1.5 text-soft hover:text-accent">
      <ArrowLeft size={17} aria-hidden /> {children}
    </Link>
  );
}

export function Head({ title, children }: { title: string; children?: ReactNode }) {
  useTitle(title);
  return (
    <header className="mb-6">
      <span aria-hidden className="mb-4 block h-1 w-10 rounded-full bg-[var(--sk,var(--accent))]" />
      <h1 className="text-4xl md:text-5xl">{title}</h1>
      {children ? <div className="mt-2 max-w-2xl text-soft">{children}</div> : null}
    </header>
  );
}

export function Loading() {
  return (
    <div role="status" className="space-y-3 py-6" aria-label="Đang tải">
      <div className="skeleton h-8 w-2/3 rounded-md" />
      <div className="skeleton h-4 w-full rounded" />
      <div className="skeleton h-4 w-11/12 rounded" />
      <div className="skeleton h-4 w-4/5 rounded" />
    </div>
  );
}

export function Missing() {
  return (
    <div role="alert" className="py-6">
      <h1 className="text-3xl">Không có nội dung này</h1>
      <p className="mt-2 text-lg">Địa chỉ có thể đã đổi hoặc gõ nhầm. <Link className="link" to="/">Về trang luyện tập</Link></p>
    </div>
  );
}

export function LoadProblem({ state }: { state: Loaded<unknown> }) {
  if (!state.error) return <Loading />;
  if (state.error instanceof MissingError) return <Missing />;
  const offline = state.error instanceof OfflineError || !navigator.onLine;
  return (
    <div role="alert" className="py-8">
      <p className="font-semibold">{offline ? "Bạn đang mất mạng và phần này chưa được lưu trên máy." : "Chưa tải được nội dung này."}</p>
      <p className="mt-1 text-soft">
        {offline ? "Những bài đã mở trước đây vẫn học được. " : "Thử lại một lần nữa nhé. "}
        {offline ? <Link className="link" to="/settings#offline">Tải sẵn để học khi mất mạng</Link> : null}
      </p>
      <button type="button" className="btn btn-line mt-4" onClick={state.retry}>Thử lại</button>
    </div>
  );
}

export function Tabs({ items }: { items: { to: string; label: string; end?: boolean }[] }) {
  return (
    <nav aria-label="Mục con" className="-mx-4 mb-7 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="tabs w-max sm:w-full">
        {items.map((i) => (
          <li key={i.to}>
            <NavLink to={i.to} end={i.end ?? false} className="tab">
              {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Nhóm lựa chọn một trong nhiều, dùng cho bộ lọc và cài đặt. */
export function Choice<T extends string>({ label, value, options, onChange, hideLabel = false }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; hideLabel?: boolean }) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLabel ? "sr-only" : "mb-1.5 font-semibold"}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className={`inline-flex min-h-11 cursor-pointer items-center rounded-lg border-[1.5px] px-3.5 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-accent ${value === o.value ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-soft hover:text-ink"}`}>
            <input type="radio" className="sr-only" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const playing = (s: string) => s === "playing" || s === "waiting" || s === "loading";

export function Eq() {
  return <span className="eq" aria-hidden><i /><i /><i /></span>;
}

/** Nút nghe một câu. Không có file âm thanh thì dùng giọng máy và nói rõ điều đó. */
/** Nút nghe một từ hoặc câu. Có âm thanh thu sẵn thì phát đoạn đó, không thì dùng giọng thiết bị, theo accent nếu có. */
export function Say({ text, src, t, label, size = "md", accent }: { text: string; src?: string; t?: Cue; label?: string; size?: "sm" | "md"; accent?: "uk" | "us" }) {
  const p = usePlayer();
  const tag = `${src ?? `tts${accent ?? ""}`}#${t?.[0] ?? ""}${t ? "" : text}`;
  const on = p.tag === tag && playing(p.status);
  const failed = p.tag === tag && p.status === "error";
  const dim = size === "sm" ? "size-9" : "size-11";
  return (
    <button
      type="button"
      className={`inline-flex ${dim} shrink-0 items-center justify-center rounded-full text-accent hover:bg-accent-soft ${on ? "bg-accent-soft" : ""}`}
      aria-label={on ? "Dừng" : `${label ?? "Nghe"}: ${text}`}
      title={failed ? "Không tải được âm thanh, bấm để nghe giọng máy" : src ? undefined : "Giọng máy của thiết bị"}
      onClick={() => {
        if (on) stop();
        else if (src && t && !failed) void play(src, [t], { tag });
        else speakWithDevice(text, tag, accent);
      }}
    >
      {on ? <Eq /> : <Volume2 size={size === "sm" ? 18 : 20} aria-hidden />}
    </button>
  );
}

export function PlayButton({ tag, onPlay, label, className = "btn btn-main", ariaLabel }: { tag: string; onPlay: () => void; label: string; className?: string; ariaLabel?: string }) {
  const p = usePlayer();
  const mine = p.tag === tag;
  const on = mine && playing(p.status);
  return (
    <button type="button" className={className} aria-label={ariaLabel ? (on ? "Dừng" : ariaLabel) : undefined} onClick={() => (on ? (p.status === "waiting" ? stop() : pause()) : onPlay())}>
      {on ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
      {ariaLabel ? null : on ? "Dừng" : label}
    </button>
  );
}

/** Bảng nổi: từ dưới lên trên điện thoại, góc phải trên máy tính. Luôn nằm trong màn hình. */
export function Sheet({ title, onClose, children, label }: { title?: ReactNode; label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest(".w")) close.current();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  return (
    <div ref={ref} role="dialog" aria-label={label} tabIndex={-1} className="sheet-in fixed inset-x-0 bottom-0 z-50 max-h-[70dvh] overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-lift outline-none md:inset-x-auto md:bottom-6 md:right-6 md:w-96 md:rounded-2xl">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">{title}</div>
        <button type="button" onClick={onClose} aria-label="Đóng" className="-mr-2 -mt-2 inline-flex size-11 items-center justify-center rounded-full text-soft hover:bg-sunken hover:text-ink">
          <X size={20} aria-hidden />
        </button>
      </div>
      {children}
    </div>
  );
}

/** Ô nhập tự lưu: gõ tới đâu lưu tới đó, rời trang cũng không mất. */
export function AutosaveText({ value, onSave, rows = 4, label, placeholder, english = true, className = "" }: { className?: string; value: string; onSave: (v: string) => void; rows?: number; label: string; placeholder?: string; english?: boolean }) {
  const [text, setText] = useState(value);
  const latest = useRef({ text, saved: value, onSave });
  latest.current.text = text;
  latest.current.onSave = onSave;
  useEffect(() => {
    if (value !== latest.current.saved) {
      latest.current.saved = value;
      setText(value);
    }
  }, [value]);
  const save = useCallback(() => {
    const l = latest.current;
    if (l.text !== l.saved) {
      l.saved = l.text;
      l.onSave(l.text);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(save, 500);
    const hide = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [text, save]);
  useEffect(() => save, [save]);
  return (
    <textarea
      className={`field resize-y ${english ? "en" : ""} ${className}`}
      rows={rows}
      aria-label={label}
      placeholder={placeholder}
      value={text}
      spellCheck={english}
      lang={english ? "en" : "vi"}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
    />
  );
}
