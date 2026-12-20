import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, RotateCcw } from "lucide-react";
import type { Task1VisualSpec } from "@shared/schemas/content";

/**
 * Hình minh họa đề Writing Task 1: đường, cột, tròn, bảng, kết hợp, bản đồ và quy trình.
 * Mọi con số lấy thẳng từ học liệu, không làm tròn. Bảng số liệu luôn mở được để đối chiếu.
 */
type Spec<K extends Task1VisualSpec["kind"]> = Extract<Task1VisualSpec, { kind: K }>;

const color = (i: number) => `var(--c${(i % 6) + 1})`;
const num = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 });
const short = (unit: string) => (unit.length <= 3 ? unit : "");

function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)));
    ro.observe(el);
    setW(Math.round(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Các mốc trục tròn số, bắt đầu từ 0. */
function ticks(max: number): number[] {
  const raw = max / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * mag >= raw)! * mag;
  const out: number[] = [];
  for (let v = 0; v < max + step * 0.999; v += step) out.push(Number(v.toFixed(6)));
  return out;
}

function wrap(text: string, chars: number): string[] {
  const lines: string[] = [];
  for (const w of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && (last + " " + w).length <= chars) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  return lines;
}

function Legend({ names }: { names: string[] }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.92rem]">
      {names.map((n, i) => <li key={n} className="inline-flex items-center gap-1.5"><span className="size-3 shrink-0 rounded-[3px]" style={{ background: color(i) }} aria-hidden />{n}</li>)}
    </ul>
  );
}

function Tip({ x, w, title, rows }: { x: number; w: number; title: string; rows: [string, string, number][] }) {
  return (
    <div className="pointer-events-none absolute top-1 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-[0.88rem] shadow-lift" style={x > w / 2 ? { right: w - x + 10 } : { left: x + 10 }}>
      <p className="font-semibold">{title}</p>
      {rows.map(([n, v, i]) => <p key={n} className="flex items-center gap-1.5 whitespace-nowrap"><span className="size-2.5 rounded-[2px]" style={{ background: color(i) }} aria-hidden /><strong>{v}</strong> <span className="text-soft">{n}</span></p>)}
    </div>
  );
}

function Line({ s }: { s: Spec<"line"> }) {
  const [ref, w] = useWidth();
  const [at, setAt] = useState<number | null>(null);
  const h = 300;
  const max = Math.max(...s.series.flatMap((x) => x.values));
  const ys = ticks(max);
  const top = ys.at(-1)!;
  const L = 14 + Math.max(...ys.map((y) => num(y).length)) * 7.5;
  const R = 16;
  const B = 30;
  const T = 10;
  const X = (i: number) => L + (i / Math.max(1, s.xCategories.length - 1)) * (w - L - R);
  const Y = (v: number) => T + (1 - v / top) * (h - T - B);
  const every = Math.ceil((s.xCategories.length * 46) / Math.max(1, w - L));
  return (
    <div>
      {s.series.length > 1 ? <Legend names={s.series.map((x) => x.name)} /> : null}
      <div ref={ref} className="relative" onPointerLeave={() => setAt(null)}>
        {w ? (
          <svg
            width={w} height={h} role="img" aria-label={`${s.title}. Số liệu đầy đủ ở bảng bên dưới.`} className="block touch-pan-y"
            onPointerMove={(e) => setAt(Math.max(0, Math.min(s.xCategories.length - 1, Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left - L) / (w - L - R)) * (s.xCategories.length - 1)))))}
            onPointerDown={(e) => setAt(Math.max(0, Math.min(s.xCategories.length - 1, Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left - L) / (w - L - R)) * (s.xCategories.length - 1)))))}
          >
            {ys.map((y) => <g key={y}><line x1={L} x2={w - R} y1={Y(y)} y2={Y(y)} className="stroke-line" /><text x={L - 8} y={Y(y) + 4} textAnchor="end" className="fill-soft text-[13px]">{num(y)}</text></g>)}
            {s.xCategories.map((c, i) => (i % every === 0 || i === s.xCategories.length - 1 ? <text key={c} x={X(i)} y={h - 8} textAnchor={i === 0 ? "start" : i === s.xCategories.length - 1 ? "end" : "middle"} className="fill-soft text-[13px]">{c}</text> : null))}
            {at !== null ? <line x1={X(at)} x2={X(at)} y1={T} y2={h - B} className="stroke-soft" strokeDasharray="3 3" /> : null}
            {s.series.map((x, i) => (
              <g key={x.name}>
                <polyline points={x.values.map((v, k) => `${X(k)},${Y(v)}`).join(" ")} fill="none" stroke={color(i)} strokeWidth={2.25} strokeLinejoin="round" />
                {x.values.map((v, k) => <circle key={k} cx={X(k)} cy={Y(v)} r={4.2} fill={color(i)} className="stroke-surface" strokeWidth={2} />)}
              </g>
            ))}
          </svg>
        ) : <div style={{ height: h }} />}
        {at !== null ? <Tip x={X(at)} w={w} title={s.xCategories[at]!} rows={s.series.map((x, i): [string, string, number] => [x.name, num(x.values[at]!) + short(s.unit), i]).sort((a, b) => parseFloat(b[1]) - parseFloat(a[1]))} /> : null}
      </div>
    </div>
  );
}

function Bars({ s }: { s: Spec<"bar"> }) {
  const [ref, w] = useWidth();
  const [at, setAt] = useState<number | null>(null);
  const n = s.series.length;
  const max = s.stacked ? Math.max(...s.categories.map((_, k) => s.series.reduce((a, x) => a + (x.values[k] ?? 0), 0))) : Math.max(...s.series.flatMap((x) => x.values));
  const ys = ticks(max);
  const top = ys.at(-1)!;
  const tip = (x: number) => (at === null ? null : <Tip x={x} w={w} title={s.categories[at]!} rows={s.series.map((x, i) => [x.name, num(x.values[at]!) + short(s.unit), i])} />);

  if (s.orientation === "horizontal") {
    return (
      <div>
        {n > 1 ? <Legend names={s.series.map((x) => x.name)} /> : null}
        <div ref={ref} role="img" aria-label={`${s.title}. Số liệu đầy đủ ở bảng bên dưới.`} className="space-y-3">
          {s.categories.map((c, k) => (
            <div key={c}>
              <p className="text-[0.92rem]">{c}</p>
              {s.stacked ? (
                <div className="flex h-6 gap-[2px]" style={{ width: `${(s.series.reduce((a, x) => a + (x.values[k] ?? 0), 0) / top) * 88}%` }}>
                  {s.series.map((x, i) => <div key={x.name} className="flex items-center justify-center overflow-hidden rounded-[3px]" style={{ background: color(i), flex: x.values[k] ?? 0 }} title={`${x.name}: ${num(x.values[k] ?? 0)}`} />)}
                </div>
              ) : s.series.map((x, i) => (
                <div key={x.name} className="mt-[2px] flex items-center gap-2"><div className="h-4 rounded-r-[4px]" style={{ background: color(i), width: `${((x.values[k] ?? 0) / top) * 82}%` }} /><span className="text-[0.85rem] text-soft">{num(x.values[k] ?? 0)}{short(s.unit)}</span></div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const h = 320;
  const L = 14 + Math.max(...ys.map((y) => num(y).length)) * 7.5;
  const slot = (w - L - 4) / s.categories.length;
  const labels = s.categories.map((c) => wrap(c, Math.max(6, Math.floor(slot / 6.6))));
  const B = 12 + Math.max(...labels.map((l) => l.length)) * 15;
  const T = 10;
  const Y = (v: number) => T + (1 - v / top) * (h - T - B);
  const inner = Math.min(slot * 0.82, n * 26);
  const bw = s.stacked ? Math.min(slot * 0.6, 30) : inner / n - 2;
  return (
    <div>
      {n > 1 ? <Legend names={s.series.map((x) => x.name)} /> : null}
      <div ref={ref} className="relative" onPointerLeave={() => setAt(null)}>
        {w ? (
          <svg width={w} height={h} role="img" aria-label={`${s.title}. Số liệu đầy đủ ở bảng bên dưới.`} className="block">
            {ys.map((y) => <g key={y}><line x1={L} x2={w} y1={Y(y)} y2={Y(y)} className="stroke-line" /><text x={L - 8} y={Y(y) + 4} textAnchor="end" className="fill-soft text-[13px]">{num(y)}</text></g>)}
            {s.categories.map((c, k) => {
              const x0 = L + slot * k;
              let sum = 0;
              return (
                <g key={c} onPointerEnter={() => setAt(k)} onPointerDown={() => setAt(k)}>
                  <rect x={x0} y={T} width={slot} height={h - T - B} fill="transparent" className={at === k ? "fill-sunken" : ""} opacity={0.7} />
                  {s.series.map((x, i) => {
                    const v = x.values[k] ?? 0;
                    if (s.stacked) {
                      const y1 = Y(sum + v);
                      const hh = Y(sum) - y1;
                      sum += v;
                      return <rect key={x.name} x={x0 + (slot - bw) / 2} y={y1 + 1} width={bw} height={Math.max(0, hh - 2)} rx={2} fill={color(i)} />;
                    }
                    const bx = x0 + (slot - inner) / 2 + i * (inner / n) + 1;
                    const hh = Y(0) - Y(v);
                    const r = Math.min(4, bw / 2, hh);
                    return <path key={x.name} d={`M${bx},${Y(0)}v${-(hh - r)}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}v${hh - r}z`} fill={color(i)} />;
                  })}
                  {labels[k]!.map((l, i) => <text key={i} x={x0 + slot / 2} y={h - B + 17 + i * 15} textAnchor="middle" className="fill-soft text-[12.5px]">{l}</text>)}
                </g>
              );
            })}
          </svg>
        ) : <div style={{ height: h }} />}
        {tip(L + slot * ((at ?? 0) + 0.5))}
      </div>
    </div>
  );
}

function Pies({ s }: { s: Spec<"pie"> }) {
  const names = [...new Set(s.panels.flatMap((p) => p.slices.map((x) => x.name)))];
  return (
    <div>
      <Legend names={names} />
      <div className="flex flex-wrap justify-center gap-x-8 gap-y-4">
        {s.panels.map((p) => {
          const total = p.slices.reduce((a, x) => a + x.value, 0);
          let a = -Math.PI / 2;
          return (
            <figure key={p.label} className="w-60 max-w-full text-center">
              <svg viewBox="-122 -122 244 244" role="img" aria-label={`${p.label}: ${p.slices.map((x) => `${x.name} ${num(x.value)}${s.unit}`).join(", ")}`}>
                {p.slices.map((x) => {
                  const d = (x.value / total) * Math.PI * 2;
                  const [a0, a1] = [a, a + d];
                  a = a1;
                  const mid = (a0 + a1) / 2;
                  const small = x.value / total < 0.07;
                  const r = small ? 109 : 62;
                  const path = p.slices.length === 1 ? "M0,-95A95,95 0 1 1 -0.01,-95Z" : `M0,0L${95 * Math.cos(a0)},${95 * Math.sin(a0)}A95,95 0 ${d > Math.PI ? 1 : 0} 1 ${95 * Math.cos(a1)},${95 * Math.sin(a1)}Z`;
                  return (
                    <g key={x.name}>
                      <path d={path} fill={color(names.indexOf(x.name))} className="stroke-surface" strokeWidth={2} />
                      {small ? null : <rect x={62 * Math.cos(mid) - 21} y={62 * Math.sin(mid) - 11} width={42} height={21} rx={5} className="fill-surface" />}
                      <text x={r * Math.cos(mid)} y={r * Math.sin(mid) + 5} textAnchor="middle" className="fill-ink text-[14px] font-semibold">{num(x.value)}{short(s.unit)}</text>
                    </g>
                  );
                })}
              </svg>
              <figcaption className="font-semibold">{p.label}</figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}

function Grid({ head, rows, caption }: { head: string[]; rows: [string, (string | number)[]][]; caption?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead><tr className="border-b-2 border-ink">{head.map((h, i) => <th key={i} scope="col" className={`py-2 pr-4 align-bottom font-semibold ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(([l, cells]) => <tr key={l} className="border-b border-line"><th scope="row" className="py-2 pr-4 font-normal">{l}</th>{cells.map((c, i) => <td key={i} className="py-2 pr-4 text-right tabular-nums">{typeof c === "number" ? num(c) : c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const MAP_FILL: Record<string, string> = { building: "var(--m-building)", road: "var(--m-road)", water: "var(--m-water)", green: "var(--m-green)", facility: "var(--m-facility)", landmark: "var(--m-landmark)" };

function MapPair({ s }: { s: Spec<"map"> }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {([[s.beforeLabel, s.beforeNodes], [s.afterLabel, s.afterNodes]] as const).map(([label, nodes]) => (
        <figure key={label}>
          <figcaption className="mb-1.5 flex justify-between font-semibold"><span>{label}</span><span className="text-soft" title="Hướng bắc">↑ {s.compassDirection}</span></figcaption>
          <div className="relative aspect-[5/4] overflow-hidden rounded-lg border-[1.5px] border-ink bg-surface">
            {[...nodes].sort((a, b) => b.w * b.h - a.w * a.h).map((n) => (
              <div key={n.id} className="absolute flex items-center justify-center rounded-[3px] border border-[color:color-mix(in_srgb,var(--ink)_35%,transparent)] p-0.5 text-center text-[0.72rem] font-semibold leading-[1.1] text-ink" style={{ left: `${n.x}%`, top: `${n.y}%`, width: `${Math.min(n.w, 100 - n.x)}%`, height: `${Math.min(n.h, 100 - n.y)}%`, background: MAP_FILL[n.category] }}>{n.label}</div>
            ))}
          </div>
        </figure>
      ))}
    </div>
  );
}

function Process({ s }: { s: Spec<"process"> }) {
  const steps = [...s.steps].sort((a, b) => a.stepNumber - b.stepNumber);
  const no = new Map(steps.map((x) => [x.id, x.stepNumber]));
  return (
    <ol className="mx-auto max-w-xl">
      {steps.map((x, i) => {
        const out = s.edges.filter((e) => e.from === x.id);
        const next = steps[i + 1];
        const plain = next ? out.find((e) => e.to === next.id) : undefined;
        const jumps = out.filter((e) => e !== plain);
        return (
          <li key={x.id}>
            <div className="flex gap-3.5 rounded-lg border-[1.5px] border-line bg-surface px-4 py-2.5">
              <span className="text-xl font-bold text-accent" style={{ fontFamily: "var(--font-head)" }}>{x.stepNumber}</span>
              <div className="en" lang="en"><p className="font-semibold">{x.label}</p><p className="text-soft">{x.detail}</p></div>
            </div>
            {jumps.map((e) => <p key={e.to} className="ml-5 flex items-center gap-2 py-1 text-soft"><RotateCcw size={16} aria-hidden /> {(no.get(e.to) ?? 0) < x.stepNumber ? "quay lại" : "sang"} bước {no.get(e.to)}{e.label ? <span className="en" lang="en">({e.label})</span> : null}</p>)}
            {plain ? <p className="ml-5 flex min-h-8 items-center gap-2 text-soft"><ArrowDown size={18} aria-hidden />{plain.label ? <span className="en" lang="en">{plain.label}</span> : null}</p> : next ? <div className="h-3" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

const hasTable = (s: Task1VisualSpec): s is Spec<"line" | "bar" | "pie"> => s.kind === "line" || s.kind === "bar" || s.kind === "pie";

function Data({ s }: { s: Spec<"line" | "bar" | "pie"> }) {
  if (s.kind === "pie") {
    const names = [...new Set(s.panels.flatMap((p) => p.slices.map((x) => x.name)))];
    return <Grid caption={s.title} head={["", ...s.panels.map((p) => p.label)]} rows={names.map((n) => [n, s.panels.map((p) => p.slices.find((x) => x.name === n)?.value ?? "")])} />;
  }
  return <Grid caption={s.title} head={["", ...(s.kind === "line" ? s.xCategories : s.categories)]} rows={s.series.map((x) => [x.name, x.values])} />;
}

/** Hình của đề Task 1 kèm lời nhắc: đề do dự án tự soạn nên số liệu không phải thống kê thật. */
export function TaskVisual({ spec }: { spec: Task1VisualSpec }) {
  return (
    <div className="mt-6">
      <Visual spec={spec} />
      <p className="mt-3 text-sm text-soft">{spec.kind === "map" || spec.kind === "process" ? "Hình tự vẽ để luyện viết, không mô tả một nơi hay nhà máy có thật." : "Số liệu tự tạo để luyện viết, không phải thống kê thật. Đừng trích dẫn."}</p>
    </div>
  );
}

export function Visual({ spec, title = true }: { spec: Task1VisualSpec; title?: boolean }) {
  const [table, setTable] = useState(false);
  let body: ReactNode;
  if (spec.kind === "mixed") return <div className="space-y-9"><Visual spec={spec.primary} /><Visual spec={spec.secondary} /></div>;
  if (spec.kind === "line") body = <Line s={spec} />;
  else if (spec.kind === "bar") body = <Bars s={spec} />;
  else if (spec.kind === "pie") body = <Pies s={spec} />;
  else if (spec.kind === "table") body = <Grid caption={spec.title} head={spec.rows[0]!.cells.length === spec.columns.length ? ["", ...spec.columns] : spec.columns} rows={spec.rows.map((r) => [r.label, r.cells])} />;
  else if (spec.kind === "map") body = <MapPair s={spec} />;
  else body = <Process s={spec} />;
  const unit = spec.kind === "line" || spec.kind === "bar" ? `${spec.yLabel}${spec.yLabel.toLowerCase().includes(spec.unit.toLowerCase()) ? "" : ` (${spec.unit})`}` : spec.kind === "table" ? spec.unitNote : "";
  return (
    <figure>
      {title ? <p className="en text-lg font-semibold leading-snug" lang="en">{spec.title}</p> : null}
      {unit ? <p className="en mb-3 text-[0.95rem] text-soft" lang="en">{unit}</p> : <div className="h-2" />}
      {body}
      {hasTable(spec) ? (
        <>
          <button type="button" className="btn btn-text -ml-2 mt-1" aria-expanded={table} onClick={() => setTable(!table)}>{table ? "Ẩn bảng số liệu" : "Xem số liệu chính xác"}</button>
          {table ? <Data s={spec} /> : null}
        </>
      ) : null}
    </figure>
  );
}
