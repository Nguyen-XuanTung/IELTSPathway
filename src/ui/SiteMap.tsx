/** Bản đồ cho dạng Map labelling: đường, mốc có tên và các ô chữ cái cần chọn. Tọa độ tính theo phần trăm. */
export interface SiteMapSpec {
  title: string;
  /** Mô tả bằng lời cho người dùng trình đọc màn hình. */
  alt: string;
  paths: { d: [number, number][]; w?: number; kind?: "road" | "water" }[];
  areas?: { x: number; y: number; w: number; h: number; label?: string; kind: "green" | "water" | "building" }[];
  labels: { x: number; y: number; t: string }[];
  spots: { x: number; y: number; k: string }[];
  start: { x: number; y: number; t: string };
}
const FILL = { green: "var(--m-green)", water: "var(--m-water)", building: "var(--m-building)" } as const;

export function SiteMap({ spec }: { spec: SiteMapSpec }) {
  return (
    <figure className="max-w-xl">
      <figcaption className="en mb-2 font-semibold" lang="en">{spec.title}</figcaption>
      <svg viewBox="0 0 100 78" role="img" aria-label={spec.alt} className="w-full rounded-lg border-[1.5px] border-ink bg-surface">
        {spec.areas?.map((a, i) => (
          <g key={i}>
            <rect x={a.x} y={a.y} width={a.w} height={a.h} rx={1.4} fill={FILL[a.kind]} />
            {a.label ? <text x={a.x + a.w / 2} y={a.y + a.h / 2 + 1.1} textAnchor="middle" className="fill-ink" style={{ fontSize: 3.1, fontWeight: 600 }}>{a.label}</text> : null}
          </g>
        ))}
        {spec.paths.map((p, i) => <polyline key={i} points={p.d.map((x) => x.join(",")).join(" ")} fill="none" stroke={p.kind === "water" ? "var(--m-water)" : "var(--m-road)"} strokeWidth={p.w ?? 4} strokeLinejoin="round" strokeLinecap="round" />)}
        {spec.labels.map((l) => <text key={l.t} x={l.x} y={l.y} textAnchor="middle" className="fill-ink" style={{ fontSize: 3.1, fontWeight: 600 }}>{l.t}</text>)}
        {spec.spots.map((s) => (
          <g key={s.k}>
            <rect x={s.x - 4} y={s.y - 3.4} width={8} height={6.8} rx={1} className="fill-surface stroke-ink" strokeWidth={0.5} />
            <text x={s.x} y={s.y + 1.5} textAnchor="middle" className="fill-ink" style={{ fontSize: 4.4, fontWeight: 700 }}>{s.k}</text>
          </g>
        ))}
        <circle cx={spec.start.x} cy={spec.start.y} r={1.5} fill="var(--bad)" />
        <text x={spec.start.x} y={spec.start.y + 5} textAnchor="middle" className="fill-ink" style={{ fontSize: 2.9, fontWeight: 600 }}>{spec.start.t}</text>
      </svg>
    </figure>
  );
}
