import React, { useMemo, useState } from "react";
import type { Task1VisualSpec } from "@shared/schemas/content";

type MapSpec = Extract<Task1VisualSpec, { kind: "map" }>;
type ProcessSpec = Extract<Task1VisualSpec, { kind: "process" }>;

const CATEGORY_COLORS: Record<string, { fill: string; stroke: string; text: string }> = {
  building: { fill: "#EDE4D3", stroke: "#6E5A3E", text: "#1C1F22" },
  road: { fill: "#D4D7DC", stroke: "#5B626B", text: "#1C1F22" },
  water: { fill: "#D3E6F0", stroke: "#2D5F7E", text: "#142D3E" },
  green: { fill: "#D7E8D8", stroke: "#274C3D", text: "#173327" },
  facility: { fill: "#E7DFEC", stroke: "#5D4570", text: "#251A30" },
  landmark: { fill: "#F5DFD7", stroke: "#9A3F2B", text: "#3E1810" },
};

export function MapDiagramSvg({
  spec,
  svgRef,
  interactive = true,
}: {
  spec: MapSpec;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  interactive?: boolean;
}) {
  const [filter, setFilter] = useState<"all" | "built" | "demolished" | "unchanged">("all");
  const width = 680;
  const height = 340;
  const panelW = 310;
  const panelH = 250;

  const { beforeStatus, afterStatus } = useMemo(() => {
    const bNorm = new Set(spec.beforeNodes.map((n) => n.label.trim().toLowerCase()));
    const aNorm = new Set(spec.afterNodes.map((n) => n.label.trim().toLowerCase()));
    const bMap = new Map<string, "unchanged" | "demolished">();
    const aMap = new Map<string, "unchanged" | "built">();
    for (const n of spec.beforeNodes) {
      bMap.set(n.id, aNorm.has(n.label.trim().toLowerCase()) ? "unchanged" : "demolished");
    }
    for (const n of spec.afterNodes) {
      aMap.set(n.id, bNorm.has(n.label.trim().toLowerCase()) ? "unchanged" : "built");
    }
    return { beforeStatus: bMap, afterStatus: aMap };
  }, [spec]);

  const renderPanel = (
    nodes: MapSpec["beforeNodes"],
    label: string,
    offsetX: number,
    isAfter: boolean,
  ) => (
    <g transform={`translate(${offsetX}, 48)`}>
      <text x={panelW / 2} y={-10} textAnchor="middle" fontSize="13" fontWeight="700" fill="#213A56">
        {label}
      </text>
      <rect x={0} y={0} width={panelW} height={panelH} fill="#FAFAF6" stroke="#1C1F22" strokeWidth="1.2" />
      {nodes.map((n) => {
        const style = CATEGORY_COLORS[n.category] ?? CATEGORY_COLORS.building!;
        const x = (n.x / 100) * panelW;
        const y = (n.y / 100) * panelH;
        const w = (n.w / 100) * panelW;
        const h = (n.h / 100) * panelH;
        const status = isAfter ? afterStatus.get(n.id) : beforeStatus.get(n.id);
        const dimmed =
          interactive &&
          filter !== "all" &&
          status !== filter;
        return (
          <g key={n.id} opacity={dimmed ? 0.2 : 1}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx="3"
              fill={style.fill}
              stroke={filter !== "all" && status === filter ? "#A33327" : style.stroke}
              strokeWidth={filter !== "all" && status === filter ? "2.2" : "1.3"}
            />
            <text
              x={x + w / 2}
              y={y + h / 2 + 3}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill={style.text}
            >
              {n.label}
            </text>
          </g>
        );
      })}
    </g>
  );

  return (
    <div className="space-y-2">
      {interactive && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--ink-secondary)]">So sánh thay đổi:</span>
            {[
              { id: "all", label: "Tất cả" },
              { id: "built", label: "Mới xây / mở rộng" },
              { id: "demolished", label: "Bị phá bỏ / thay thế" },
              { id: "unchanged", label: "Giữ nguyên vị trí" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id as typeof filter)}
                className={`px-2 py-0.5 rounded border cursor-pointer ${
                  filter === opt.id
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] border-[var(--border-strong)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-[var(--ink-muted)]">
            La bàn: Trên = North, Dưới = South, Trái = West, Phải = East
          </span>
        </div>
      )}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto bg-white border border-[var(--border-subtle)] rounded-md"
        role="img"
        aria-label={spec.title}
      >
        <text x={width / 2} y={24} textAnchor="middle" fontSize="14" fontWeight="700" fill="#1C1F22">
          {spec.title}
        </text>
        <g transform="translate(642, 30)">
          <circle cx="0" cy="0" r="14" fill="#F7F4ED" stroke="#1C1F22" strokeWidth="1" />
          <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1C1F22">
            {spec.compassDirection}
          </text>
        </g>
        {renderPanel(spec.beforeNodes, spec.beforeLabel, 20, false)}
        {renderPanel(spec.afterNodes, spec.afterLabel, 350, true)}
      </svg>
    </div>
  );
}

export function ProcessDiagramSvg({
  spec,
  svgRef,
  interactive = true,
}: {
  spec: ProcessSpec;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  interactive?: boolean;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const width = 660;
  const height = 340;
  const stepMap = useMemo(() => new Map(spec.steps.map((s) => [s.id, s])), [spec.steps]);

  const sortedSteps = useMemo(
    () => [...spec.steps].sort((a, b) => a.stepNumber - b.stepNumber),
    [spec.steps],
  );
  const activeStep = sortedSteps[activeIdx];
  const isCyclic = useMemo(
    () =>
      spec.edges.some((e) => {
        const from = stepMap.get(e.from);
        const to = stepMap.get(e.to);
        return Boolean(from && to && to.stepNumber < from.stepNumber);
      }),
    [spec.edges, stepMap],
  );
  const isNatural = /rain|river|larva|egg|seed|evapor|life|cycle|chrysalis|salmon/i.test(
    spec.title + " " + spec.steps.map((s) => s.label).join(" "),
  );

  return (
    <div className="space-y-2">
      {interactive && sortedSteps.length > 0 && (
        <div className="p-2.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[var(--accent-primary)]">
                Phân loại: {isNatural ? "Quy trình tự nhiên" : "Quy trình nhân tạo"} /{" "}
                {isCyclic ? "Tuần hoàn khép kín (Cyclic)" : "Tuyến tính có điểm đầu và cuối (Linear)"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="px-2 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
              >
                Bước trước
              </button>
              <button
                type="button"
                disabled={activeIdx >= sortedSteps.length - 1}
                onClick={() => setActiveIdx((i) => Math.min(sortedSteps.length - 1, i + 1))}
                className="px-2 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
              >
                Bước sau
              </button>
            </div>
          </div>
          {activeStep && (
            <div className="p-2 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
              <div>
                <strong>
                  Bước {activeStep.stepNumber}: {activeStep.label}
                </strong>{" "}
                ({activeStep.detail})
              </div>
              <div className="text-[var(--ink-secondary)]">
                <strong>Khung câu bị động gợi ý:</strong>{" "}
                {isNatural
                  ? `At stage ${activeStep.stepNumber}, ${activeStep.label.toLowerCase()} occurs naturally (${activeStep.detail.toLowerCase()}).`
                  : `At stage ${activeStep.stepNumber}, the material is processed via ${activeStep.label.toLowerCase()} (${activeStep.detail.toLowerCase()}).`}
              </div>
            </div>
          )}
        </div>
      )}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto bg-white border border-[var(--border-subtle)] rounded-md"
        role="img"
        aria-label={spec.title}
      >
        <defs>
          <marker
            id="process-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#274C3D" />
          </marker>
        </defs>
        <text x={width / 2} y={26} textAnchor="middle" fontSize="14" fontWeight="700" fill="#1C1F22">
          {spec.title}
        </text>

        {spec.edges.map((edge, idx) => {
          const from = stepMap.get(edge.from);
          const to = stepMap.get(edge.to);
          if (!from || !to) return null;
          const x1 = 40 + (from.x / 100) * (width - 80);
          const y1 = 55 + (from.y / 100) * (height - 95);
          const x2 = 40 + (to.x / 100) * (width - 80);
          const y2 = 55 + (to.y / 100) * (height - 95);
          return (
            <g key={`${edge.from}-${edge.to}-${idx}`}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#274C3D"
                strokeWidth="1.8"
                markerEnd="url(#process-arrow)"
              />
              {edge.label && (
                <text
                  x={(x1 + x2) / 2}
                  y={(y1 + y2) / 2 - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#213A56"
                >
                  {edge.label}
                </text>
              )}
            </g>
          );
        })}

        {spec.steps.map((step) => {
          const cx = 40 + (step.x / 100) * (width - 80);
          const cy = 55 + (step.y / 100) * (height - 95);
          const isCurrent = interactive && activeStep?.id === step.id;
          return (
            <g key={step.id} transform={`translate(${cx - 64}, ${cy - 26})`}>
              <rect
                width="128"
                height="52"
                rx="6"
                fill={isCurrent ? "#274C3D" : "#F7F4ED"}
                stroke="#274C3D"
                strokeWidth={isCurrent ? "2.4" : "1.4"}
              />
              <text x="64" y="18" textAnchor="middle" fontSize="11" fontWeight="700" fill={isCurrent ? "#FFFFFF" : "#274C3D"}>
                {step.stepNumber}. {step.label}
              </text>
              <text x="64" y="36" textAnchor="middle" fontSize="9.5" fill={isCurrent ? "#EFECE3" : "#4B525A"}>
                {step.detail.slice(0, 26)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
