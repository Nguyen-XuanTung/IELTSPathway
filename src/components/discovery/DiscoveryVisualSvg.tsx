import type { DiscoveryVisualAsset } from "@shared/schemas/discovery";

export function DiscoveryVisualSvg({
  visual,
  className = "",
}: {
  visual: DiscoveryVisualAsset;
  className?: string;
}) {
  return (
    <figure
      className={`rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2 ${className}`}
    >
      <img
        src={visual.svgPath}
        alt={visual.altEn}
        loading="lazy"
        className="w-full h-auto max-h-64 object-contain rounded bg-[#FDFCF9]"
      />
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
        <span>{visual.captionEn}</span>
        <span className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
          {visual.isFictionalIllustration ? "Minh họa tình huống" : "Sơ đồ kiến thức"} |{" "}
          {visual.license}
        </span>
      </figcaption>
    </figure>
  );
}
