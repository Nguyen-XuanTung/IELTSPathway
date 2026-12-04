import { useState } from "react";

export function LazyVisualImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="p-4 rounded border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs text-[var(--ink-muted)]">
        {alt}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`w-full h-auto rounded border border-[var(--border-subtle)] bg-white ${className}`}
    />
  );
}
