import React, { useEffect, useState } from "react";
import { X, Clock, AlertCircle, CheckCircle2, Info, Bookmark } from "lucide-react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
  const sizes = size === "sm" ? "min-h-[38px] px-3 py-1.5 text-sm" : "min-h-[44px] px-4 py-2 text-sm";
  const variants = {
    primary:
      "bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]",
    secondary:
      "bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-strong)] hover:bg-[var(--border-subtle)]",
    ghost:
      "bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]",
    danger:
      "bg-[var(--semantic-error)] text-white hover:opacity-90",
  };
  return (
    <button
      type={props.type ?? "button"}
      className={`${base} ${sizes} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
  ...rest
}: React.HTMLAttributes<HTMLElement> & {
  children: React.ReactNode;
}) {
  return (
    <section
      {...rest}
      className={`bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md p-4 sm:p-5 ${className}`}
    >
      {children}
    </section>
  );
}

export function BandBadge({
  label,
  band,
  estimated = false,
}: {
  label: string;
  band: number | null;
  estimated?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 rounded-md text-sm">
      <span className="text-[var(--ink-secondary)]">{label}:</span>
      {band !== null ? (
        <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
          {band.toFixed(1)}
        </span>
      ) : (
        <span className="font-medium text-[var(--ink-muted)]">Chưa có</span>
      )}
      {estimated && band !== null && (
        <span className="text-xs text-[var(--ink-muted)]">(ước lượng)</span>
      )}
    </div>
  );
}

export function DifficultyTag({ band }: { band: string }) {
  return (
    <span className="font-mono-num text-xs px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
      Band {band}
    </span>
  );
}

export function MasteryMeter({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: number;
  sublabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-[var(--ink-primary)] font-medium">{label}</span>
        <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
          {clamped}%{sublabel ? ` (${sublabel})` : ""}
        </span>
      </div>
      <div className="h-2 w-full rounded bg-[var(--bg-subtle)] overflow-hidden border border-[var(--border-subtle)]">
        <div
          className="h-full bg-[var(--accent-primary)] transition-[width] duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function AlertBanner({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warn" | "error" | "ok";
  title?: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]",
    warn: "border-[var(--semantic-warn)] bg-[var(--bg-surface)] text-[var(--ink-primary)]",
    error: "border-[var(--semantic-error)] bg-[var(--bg-surface)] text-[var(--ink-primary)]",
    ok: "border-[var(--semantic-ok)] bg-[var(--bg-surface)] text-[var(--ink-primary)]",
  };
  const Icon =
    tone === "error"
      ? AlertCircle
      : tone === "ok"
        ? CheckCircle2
        : tone === "warn"
          ? AlertCircle
          : Info;
  const iconColor =
    tone === "error"
      ? "text-[var(--semantic-error)]"
      : tone === "ok"
        ? "text-[var(--semantic-ok)]"
        : tone === "warn"
          ? "text-[var(--semantic-warn)]"
          : "text-[var(--accent-secondary)]";

  return (
    <div className={`border rounded-md p-3.5 text-sm flex items-start gap-2.5 ${styles[tone]}`}>
      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
      <div className="space-y-1">
        {title && <div className="font-semibold">{title}</div>}
        <div className="text-[var(--ink-secondary)]">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-dashed border-[var(--border-strong)] rounded-md p-8 text-center space-y-3 bg-[var(--bg-surface)]">
      <h3 className="text-lg font-semibold text-[var(--ink-primary)]">{title}</h3>
      <p className="text-sm text-[var(--ink-secondary)] max-w-md mx-auto">{description}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div
      role="tablist"
      className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] pb-2"
    >
      {tabs.map((tab) => {
        const isSelected = tab.id === active;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isSelected}
            onClick={() => onChange(tab.id)}
            className={`px-3 py-1.5 text-sm rounded-md cursor-pointer transition-colors ${
              isSelected
                ? "bg-[var(--accent-primary)] text-white font-medium"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-md w-full max-w-[calc(100vw-1rem)] ${
          wide ? "sm:max-w-3xl" : "sm:max-w-lg"
        } max-h-[90dvh] flex flex-col`}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-subtle)]">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="p-1.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Timer({
  initialSeconds,
  running,
  countDown = true,
  onTick,
  onExpire,
}: {
  initialSeconds: number;
  running: boolean;
  countDown?: boolean;
  onTick?: (seconds: number) => void;
  onExpire?: () => void;
}) {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    setSeconds(initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((prev) => {
        const next = countDown ? Math.max(0, prev - 1) : prev + 1;
        onTick?.(next);
        if (countDown && next === 0 && prev > 0) {
          onExpire?.();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, countDown, onTick, onExpire]);

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const isLow = countDown && seconds <= 120 && seconds > 0;

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-sm font-mono-num ${
        isLow
          ? "border-[var(--semantic-error)] text-[var(--semantic-error)]"
          : "border-[var(--border-subtle)] text-[var(--ink-primary)] bg-[var(--bg-subtle)]"
      }`}
    >
      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
      <span>
        {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
      </span>
    </div>
  );
}

export function BookmarkButton({
  itemId,
  skill,
  title,
  route,
}: {
  itemId: string;
  skill: string;
  title: string;
  route: string;
}) {
  const [saved, setSaved] = useState(false);

  async function toggle() {
    if (saved) {
      await fetch(`/api/user/bookmarks/${encodeURIComponent(itemId)}`, { method: "DELETE" });
      setSaved(false);
    } else {
      await fetch("/api/user/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, skill, title, route }),
      });
      setSaved(true);
    }
  }

  return (
    <Button variant="ghost" size="sm" onClick={toggle} aria-pressed={saved}>
      <Bookmark className={`w-4 h-4 ${saved ? "fill-current text-[var(--accent-primary)]" : ""}`} />
      <span>{saved ? "Đã lưu" : "Lưu"}</span>
    </Button>
  );
}
