import type { GrammarVisualSpec } from "@shared/schemas/visuals";

export function GrammarVisualSvg({ spec }: { spec: GrammarVisualSpec }) {
  const width = 620;
  const height = 220;

  return (
    <div className="space-y-2 border border-[var(--border-subtle)] rounded-md p-3 bg-[var(--bg-canvas)]">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--accent-primary)]">{spec.title}</span>
        <span className="font-mono-num text-[var(--ink-muted)]">{spec.diagramType}</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto bg-white rounded border border-[var(--border-subtle)]"
        role="img"
        aria-label={spec.altText}
      >
        {spec.diagramType === "timeline" ? (
          <g>
            <line x1="40" y1="108" x2="580" y2="108" stroke="#1C1F22" strokeWidth="2" />
            <polygon points="580,103 590,108 580,113" fill="#1C1F22" />
            <line x1="310" y1="60" x2="310" y2="155" stroke="#A33327" strokeWidth="1.5" strokeDasharray="4,3" />
            <text x="310" y="50" textAnchor="middle" fontSize="11" fontWeight="700" fill="#A33327">
              NOW
            </text>
            {spec.nodes.slice(0, 4).map((node, idx) => {
              const x = 90 + idx * 145;
              const y = idx % 2 === 0 ? 84 : 138;
              return (
                <g key={idx}>
                  <circle
                    cx={x}
                    cy={108}
                    r={node.highlight ? 7 : 5}
                    fill={node.highlight ? "#274C3D" : "#213A56"}
                  />
                  <rect
                    x={x - 62}
                    y={y - 16}
                    width="124"
                    height="28"
                    rx="4"
                    fill={node.highlight ? "#274C3D" : "#EFECE3"}
                    stroke="#274C3D"
                  />
                  <text
                    x={x}
                    y={y + 2}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill={node.highlight ? "#FFFFFF" : "#1C1F22"}
                  >
                    {node.label.slice(0, 22)}
                  </text>
                </g>
              );
            })}
          </g>
        ) : (
          <g>
            {spec.nodes.slice(0, 5).map((node, idx) => {
              const count = Math.min(5, spec.nodes.length);
              const boxW = Math.min(130, Math.floor((width - 40 - (count - 1) * 14) / count));
              const totalW = count * boxW + (count - 1) * 14;
              const startX = (width - totalW) / 2;
              const x = startX + idx * (boxW + 14);
              return (
                <g key={idx}>
                  {idx > 0 && (
                    <line
                      x1={x - 14}
                      y1="95"
                      x2={x}
                      y2="95"
                      stroke="#274C3D"
                      strokeWidth="1.8"
                    />
                  )}
                  <rect
                    x={x}
                    y="60"
                    width={boxW}
                    height="70"
                    rx="6"
                    fill={node.highlight ? "#274C3D" : "#F7F4ED"}
                    stroke={node.highlight ? "#274C3D" : "#BEB6A5"}
                    strokeWidth="1.4"
                  />
                  <text
                    x={x + boxW / 2}
                    y="88"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill={node.highlight ? "#FFFFFF" : "#1C1F22"}
                  >
                    {node.label.slice(0, 18)}
                  </text>
                  <text
                    x={x + boxW / 2}
                    y="112"
                    textAnchor="middle"
                    fontSize="9.5"
                    fill={node.highlight ? "#EFECE3" : "#555C65"}
                  >
                    {node.role.slice(0, 18)}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        <text x={width / 2} y={182} textAnchor="middle" fontSize="11" fontWeight="600" fill="#2A5E46">
          Đúng: {spec.exampleEn.slice(0, 74)}
        </text>
        <text x={width / 2} y={202} textAnchor="middle" fontSize="10.5" fill="#A33327">
          Tránh: {spec.contrastErrorEn.slice(0, 74)}
        </text>
      </svg>

      <div className="text-xs text-[var(--ink-secondary)]">{spec.captionVi}</div>
    </div>
  );
}
