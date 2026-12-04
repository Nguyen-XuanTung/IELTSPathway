import React, { useMemo, useState } from "react";
import type { Task1VisualSpec } from "@shared/schemas/content";

const PALETTE = ["#274C3D", "#213A56", "#945D16", "#A33327", "#4F6D7A", "#6D597A"];

type NumericSpec = Extract<
  Task1VisualSpec,
  { kind: "line" | "bar" | "pie" | "table" }
>;

type HighlightMode = "none" | "highest" | "lowest" | "trend" | "intersection" | "grouping" | "overview";

export function DataChartSvg({
  spec,
  svgRef,
  interactive = true,
}: {
  spec: NumericSpec;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  interactive?: boolean;
}) {
  const [focusedSeries, setFocusedSeries] = useState<string | null>(null);
  const [highlightMode, setHighlightMode] = useState<HighlightMode>("none");

  const stats = useMemo(() => {
    if (spec.kind === "table") {
      let maxVal = -Infinity;
      let minVal = Infinity;
      let maxLabel = "";
      let minLabel = "";
      for (const row of spec.rows) {
        row.cells.forEach((cell, idx) => {
          const num = parseFloat(String(cell).replace(/[^0-9.-]/g, ""));
          if (!Number.isNaN(num)) {
            if (num > maxVal) {
              maxVal = num;
              maxLabel = `${row.label} (${spec.columns[idx] ?? ""})`;
            }
            if (num < minVal) {
              minVal = num;
              minLabel = `${row.label} (${spec.columns[idx] ?? ""})`;
            }
          }
        });
      }
      return { maxVal, minVal, maxLabel, minLabel, intersections: [] as string[], trends: [] as string[] };
    }
    if (spec.kind === "pie") {
      let maxVal = -Infinity;
      let minVal = Infinity;
      let maxLabel = "";
      let minLabel = "";
      for (const panel of spec.panels) {
        for (const s of panel.slices) {
          if (s.value > maxVal) {
            maxVal = s.value;
            maxLabel = `${s.name} (${panel.label}: ${s.value}%)`;
          }
          if (s.value < minVal) {
            minVal = s.value;
            minLabel = `${s.name} (${panel.label}: ${s.value}%)`;
          }
        }
      }
      return { maxVal, minVal, maxLabel, minLabel, intersections: [] as string[], trends: [] as string[] };
    }

    const categories = spec.kind === "line" ? spec.xCategories : spec.categories;
    let maxVal = -Infinity;
    let minVal = Infinity;
    let maxLabel = "";
    let minLabel = "";
    const trends: string[] = [];
    const intersections: string[] = [];

    for (const s of spec.series) {
      const first = s.values[0] ?? 0;
      const last = s.values[s.values.length - 1] ?? 0;
      const diff = Number((last - first).toFixed(1));
      trends.push(`${s.name}: ${diff > 0 ? `tăng +${diff}` : diff < 0 ? `giảm ${diff}` : "đi ngang"} (${first} -> ${last})`);
      s.values.forEach((v, idx) => {
        if (v > maxVal) {
          maxVal = v;
          maxLabel = `${s.name} tại ${categories[idx] ?? idx} (${v} ${spec.unit})`;
        }
        if (v < minVal) {
          minVal = v;
          minLabel = `${s.name} tại ${categories[idx] ?? idx} (${v} ${spec.unit})`;
        }
      });
    }

    if (spec.kind === "line" && spec.series.length >= 2) {
      for (let i = 0; i < spec.series.length; i++) {
        for (let j = i + 1; j < spec.series.length; j++) {
          const a = spec.series[i]!;
          const b = spec.series[j]!;
          for (let k = 1; k < categories.length; k++) {
            const dPrev = (a.values[k - 1] ?? 0) - (b.values[k - 1] ?? 0);
            const dCurr = (a.values[k] ?? 0) - (b.values[k] ?? 0);
            if ((dPrev < 0 && dCurr >= 0) || (dPrev > 0 && dCurr <= 0)) {
              intersections.push(`${a.name} và ${b.name} giao/vượt nhau giữa ${categories[k - 1]} và ${categories[k]}`);
            }
          }
        }
      }
    }

    return { maxVal, minVal, maxLabel, minLabel, intersections, trends };
  }, [spec]);

  const seriesNames =
    spec.kind === "table"
      ? spec.rows.map((r) => r.label)
      : spec.kind === "pie"
        ? (spec.panels[0]?.slices.map((s) => s.name) ?? [])
        : spec.series.map((s) => s.name);

  function renderToolbar() {
    if (!interactive) return null;
    const modes: { id: HighlightMode; label: string }[] = [
      { id: "highest", label: "Điểm cao nhất" },
      { id: "lowest", label: "Điểm thấp nhất" },
      { id: "trend", label: "Xu hướng chính" },
      ...(spec.kind === "line" ? [{ id: "intersection" as const, label: "Điểm giao nhau" }] : []),
      { id: "grouping", label: "Nhóm so sánh" },
      { id: "overview", label: "Ý cho Overview" },
    ];
    return (
      <div className="space-y-2 p-2.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-[var(--ink-secondary)]">Đọc nhanh biểu đồ:</span>
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setHighlightMode((cur) => (cur === m.id ? "none" : m.id))}
              className={`px-2 py-0.5 rounded border cursor-pointer ${
                highlightMode === m.id
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-strong)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {seriesNames.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[var(--ink-muted)]">Tô đậm riêng một đối tượng:</span>
            <button
              type="button"
              onClick={() => setFocusedSeries(null)}
              className={`px-2 py-0.5 rounded border cursor-pointer ${
                focusedSeries === null
                  ? "bg-[var(--bg-surface)] border-[var(--accent-primary)] font-semibold"
                  : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--ink-muted)]"
              }`}
            >
              Tất cả
            </button>
            {seriesNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setFocusedSeries((cur) => (cur === name ? null : name))}
                className={`px-2 py-0.5 rounded border cursor-pointer ${
                  focusedSeries === name
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {highlightMode !== "none" && (
          <div className="p-2 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-primary)] space-y-0.5">
            {highlightMode === "highest" && <div><strong>Cao nhất:</strong> {stats.maxLabel || "Xem hàng/cột lớn nhất."}</div>}
            {highlightMode === "lowest" && <div><strong>Thấp nhất:</strong> {stats.minLabel || "Xem hàng/cột nhỏ nhất."}</div>}
            {highlightMode === "trend" && (
              <div>
                <strong>Xu hướng đầu đến cuối:</strong>{" "}
                {stats.trends.length > 0 ? stats.trends.join(" | ") : "So sánh chênh lệch giữa các nhóm đối tượng."}
              </div>
            )}
            {highlightMode === "intersection" && (
              <div>
                <strong>Điểm giao nhau:</strong>{" "}
                {stats.intersections.length > 0
                  ? stats.intersections.join("; ")
                  : "Các đường không cắt nhau, khoảng cách thứ bậc giữ nguyên."}
              </div>
            )}
            {highlightMode === "grouping" && (
              <div>
                <strong>Gợi ý nhóm Body 1 và Body 2:</strong> Nhóm các đối tượng tăng cùng chiều hoặc nhóm có giá trị cao nhất vào Body 1, nhóm giảm/thấp nhất vào Body 2.
              </div>
            )}
            {highlightMode === "overview" && (
              <div>
                <strong>Gợi ý Overview (không nêu số chi tiết):</strong> Nêu đối tượng đứng đầu là {stats.maxLabel.split(" tại ")[0]} và xu hướng chung: {stats.trends[0] ?? "so sánh hai nhóm chính"}.
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (spec.kind === "table") {
    return (
      <div className="space-y-2">
        {renderToolbar()}
        <div className="font-semibold text-sm text-[var(--ink-primary)]">{spec.title}</div>
        <div className="text-xs text-[var(--ink-muted)]">Đơn vị: {spec.unitNote}</div>
        <div className="overflow-x-auto border border-[var(--border-strong)] rounded-md">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-strong)]">
                <th className="text-left px-3 py-2 font-semibold">Category</th>
                {spec.columns.map((col) => (
                  <th key={col} className="text-right px-3 py-2 font-semibold font-mono-num">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {spec.rows.map((row) => {
                const dimmed = focusedSeries !== null && focusedSeries !== row.label;
                return (
                  <tr
                    key={row.label}
                    className={`border-b border-[var(--border-subtle)] last:border-0 ${dimmed ? "opacity-35" : ""}`}
                  >
                    <td className="px-3 py-2 font-medium">{row.label}</td>
                    {row.cells.map((cell, i) => {
                      const num = parseFloat(String(cell).replace(/[^0-9.-]/g, ""));
                      const isMax = highlightMode === "highest" && num === stats.maxVal;
                      const isMin = highlightMode === "lowest" && num === stats.minVal;
                      return (
                        <td
                          key={i}
                          className={`px-3 py-2 text-right font-mono-num ${
                            isMax
                              ? "bg-[#E6F2EC] font-bold text-[#274C3D]"
                              : isMin
                                ? "bg-[#FBEAE8] font-bold text-[#A33327]"
                                : ""
                          }`}
                        >
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (spec.kind === "pie") {
    const panelWidth = 280;
    const width = Math.max(560, spec.panels.length * panelWidth);
    const height = 290;
    const radius = 82;

    return (
      <div className="space-y-2">
        {renderToolbar()}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto bg-white text-[#1c1f22] border border-[var(--border-subtle)] rounded-md"
          role="img"
          aria-label={spec.title}
        >
          <text x={width / 2} y={24} textAnchor="middle" fontSize="14" fontWeight="700" fill="#1c1f22">
            {spec.title} ({spec.unit})
          </text>
          {spec.panels.map((panel, pIdx) => {
            const cx = panelWidth * pIdx + panelWidth / 2;
            const cy = 140;
            const total = panel.slices.reduce((a, b) => a + b.value, 0);
            let currentAngle = -Math.PI / 2;

            return (
              <g key={panel.label}>
                <text x={cx} y={50} textAnchor="middle" fontSize="13" fontWeight="600" fill="#213A56">
                  {panel.label}
                </text>
                {panel.slices.map((slice, sIdx) => {
                  const angle = (slice.value / total) * Math.PI * 2;
                  const x1 = cx + radius * Math.cos(currentAngle);
                  const y1 = cy + radius * Math.sin(currentAngle);
                  const endAngle = currentAngle + angle;
                  const x2 = cx + radius * Math.cos(endAngle);
                  const y2 = cy + radius * Math.sin(endAngle);
                  const largeArc = angle > Math.PI ? 1 : 0;
                  const midAngle = currentAngle + angle / 2;
                  const lx = cx + radius * 0.62 * Math.cos(midAngle);
                  const ly = cy + radius * 0.62 * Math.sin(midAngle);
                  currentAngle = endAngle;
                  const dimmed = focusedSeries !== null && focusedSeries !== slice.name;

                  return (
                    <g key={slice.name} opacity={dimmed ? 0.25 : 1}>
                      <path
                        d={`M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`}
                        fill={PALETTE[sIdx % PALETTE.length]}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill="#ffffff"
                      >
                        {slice.value}%
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          {spec.panels[0]?.slices.map((slice, idx) => {
            const cols = Math.min(4, spec.panels[0]!.slices.length);
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const lx = 30 + col * 140;
            const ly = 248 + row * 18;
            return (
              <g key={slice.name}>
                <rect x={lx} y={ly - 9} width="10" height="10" fill={PALETTE[idx % PALETTE.length]} />
                <text x={lx + 15} y={ly} fontSize="11" fill="#1c1f22">
                  {slice.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // Line & Bar chart SVG
  const width = 640;
  const height = 340;
  const pad = { top: 48, right: 24, bottom: 72, left: 58 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const categories = spec.kind === "line" ? spec.xCategories : spec.categories;
  const allVals =
    spec.kind === "bar" && spec.stacked
      ? categories.map((_, idx) => spec.series.reduce((sum, s) => sum + (s.values[idx] ?? 0), 0))
      : spec.series.flatMap((s) => s.values);
  const rawMax = Math.max(1, ...allVals);
  const yMax = Math.ceil((rawMax * 1.15) / 5) * 5;

  const ticks = 5;

  return (
    <div className="space-y-2">
      {renderToolbar()}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto bg-white text-[#1c1f22] border border-[var(--border-subtle)] rounded-md"
        role="img"
        aria-label={spec.title}
      >
      <text x={width / 2} y={24} textAnchor="middle" fontSize="14" fontWeight="700" fill="#1c1f22">
        {spec.title}
      </text>
      <text x={14} y={pad.top - 10} fontSize="11" fill="#4b525a">
        {spec.yLabel} ({spec.unit})
      </text>

      {/* Grid lines and Y ticks */}
      {Array.from({ length: ticks + 1 }).map((_, idx) => {
        const val = Math.round((yMax / ticks) * idx);
        const y = pad.top + plotH - (val / yMax) * plotH;
        return (
          <g key={idx}>
            <line x1={pad.left} y1={y} x2={pad.left + plotW} y2={y} stroke="#e5e1d8" strokeWidth="1" />
            <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#4b525a">
              {val}
            </text>
          </g>
        );
      })}

      {/* Axes */}
      <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#1c1f22" strokeWidth="1.2" />
      <line
        x1={pad.left}
        y1={pad.top + plotH}
        x2={pad.left + plotW}
        y2={pad.top + plotH}
        stroke="#1c1f22"
        strokeWidth="1.2"
      />

      {/* Category labels */}
      {categories.map((cat, idx) => {
        const x =
          spec.kind === "line"
            ? pad.left + (idx / Math.max(1, categories.length - 1)) * plotW
            : pad.left + ((idx + 0.5) / categories.length) * plotW;
        return (
          <text
            key={cat}
            x={x}
            y={pad.top + plotH + 18}
            textAnchor="middle"
            fontSize="11"
            fill="#1c1f22"
          >
            {cat}
          </text>
        );
      })}

      {/* Data rendering */}
      {spec.kind === "line" &&
        spec.series.map((s, sIdx) => {
          const color = s.color ?? PALETTE[sIdx % PALETTE.length]!;
          const dimmed = focusedSeries !== null && focusedSeries !== s.name;
          const points = s.values.map((v, idx) => {
            const x = pad.left + (idx / Math.max(1, categories.length - 1)) * plotW;
            const y = pad.top + plotH - (v / yMax) * plotH;
            return { x, y, v };
          });
          const pathD = points.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
          return (
            <g key={s.name} opacity={dimmed ? 0.2 : 1}>
              <path d={pathD} fill="none" stroke={color} strokeWidth={focusedSeries === s.name ? "3.5" : "2.5"} />
              {points.map((p, idx) => {
                const isMax = highlightMode === "highest" && p.v === stats.maxVal;
                const isMin = highlightMode === "lowest" && p.v === stats.minVal;
                return (
                  <g key={idx}>
                    {(isMax || isMin) && (
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="9"
                        fill="none"
                        stroke={isMax ? "#274C3D" : "#A33327"}
                        strokeWidth="2"
                      />
                    )}
                    <circle cx={p.x} cy={p.y} r="4" fill={color} stroke="#ffffff" strokeWidth="1.5" />
                    <text
                      x={p.x}
                      y={p.y - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#1c1f22"
                      paintOrder="stroke"
                      stroke="#ffffff"
                      strokeWidth="3"
                    >
                      {p.v}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

      {spec.kind === "bar" &&
        categories.map((cat, cIdx) => {
          const groupW = (plotW / categories.length) * 0.72;
          const groupLeft = pad.left + (cIdx / categories.length) * plotW + (plotW / categories.length) * 0.14;

          if (spec.stacked) {
            let accHeight = 0;
            return (
              <g key={cat}>
                {spec.series.map((s, sIdx) => {
                  const val = s.values[cIdx] ?? 0;
                  const h = (val / yMax) * plotH;
                  const y = pad.top + plotH - accHeight - h;
                  accHeight += h;
                  const color = s.color ?? PALETTE[sIdx % PALETTE.length]!;
                  const dimmed = focusedSeries !== null && focusedSeries !== s.name;
                  return (
                    <g key={s.name} opacity={dimmed ? 0.2 : 1}>
                      <rect x={groupLeft} y={y} width={groupW} height={h} fill={color} />
                      {h > 14 && (
                        <text
                          x={groupLeft + groupW / 2}
                          y={y + h / 2 + 4}
                          textAnchor="middle"
                          fontSize="10"
                          fill="#ffffff"
                        >
                          {val}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          }

          const barW = groupW / spec.series.length;
          return (
            <g key={cat}>
              {spec.series.map((s, sIdx) => {
                const val = s.values[cIdx] ?? 0;
                const h = (val / yMax) * plotH;
                const x = groupLeft + sIdx * barW;
                const y = pad.top + plotH - h;
                const color = s.color ?? PALETTE[sIdx % PALETTE.length]!;
                const dimmed = focusedSeries !== null && focusedSeries !== s.name;
                return (
                  <g key={s.name} opacity={dimmed ? 0.2 : 1}>
                    <rect x={x} y={y} width={Math.max(4, barW - 2)} height={h} fill={color} />
                    <text
                      x={x + Math.max(4, barW - 2) / 2}
                      y={y - 4}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#1c1f22"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

      {/* Legend */}
      {spec.series.map((s, idx) => {
        const color = s.color ?? PALETTE[idx % PALETTE.length]!;
        const x = pad.left + (idx % 4) * 140;
        const y = height - 22 + Math.floor(idx / 4) * 16;
        return (
          <g key={s.name}>
            <rect x={x} y={y - 9} width="12" height="10" fill={color} />
            <text x={x + 16} y={y} fontSize="11" fill="#1c1f22">
              {s.name}
            </text>
          </g>
        );
      })}
    </svg>
    </div>
  );
}
