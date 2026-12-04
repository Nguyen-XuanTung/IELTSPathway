import type { VisualSpeakingScenario } from "@shared/schemas/visuals";

const ROLE_COLORS: Record<string, { fill: string; stroke: string }> = {
  person: { fill: "#DCE8E2", stroke: "#274C3D" },
  object: { fill: "#EDE4D3", stroke: "#6E5A3E" },
  setting: { fill: "#E3EAF2", stroke: "#213A56" },
  action: { fill: "#F3E3C8", stroke: "#945D16" },
  sign: { fill: "#F5DFD7", stroke: "#A33327" },
};

function wrapLabel(text: string, maxChars = 16): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const nxt = cur ? `${cur} ${w}` : w;
    if (nxt.length <= maxChars) {
      cur = nxt;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= 2) break;
    }
  }
  if (cur && lines.length < 2) lines.push(cur);
  return lines.length > 0 ? lines : [text.slice(0, maxChars)];
}

function ThemeBackdrop({ theme, width, height }: { theme: string; width: number; height: number }) {
  if (theme === "story_sequence") {
    return (
      <g>
        {[0, 1, 2].map((panel) => {
          const px = 20 + panel * 178;
          return (
            <g key={panel}>
              <rect x={px} y="46" width="164" height="162" rx="6" fill="#F4F1EA" stroke="#CEC7B8" />
              <circle cx={px + 18} cy="64" r="10" fill="#213A56" />
              <text x={px + 18} y="68" textAnchor="middle" fontSize="10" fontWeight="700" fill="#FFFFFF">
                {panel + 1}
              </text>
              {panel < 2 && (
                <path d={`M ${px + 165} 126 L ${px + 176} 126`} stroke="#213A56" strokeWidth="2" markerEnd="url(#arrow)" />
              )}
            </g>
          );
        })}
      </g>
    );
  }
  if (theme === "dialogue") {
    return (
      <g>
        <rect x="26" y="48" width="240" height="84" rx="10" fill="#E9EFEA" stroke="#274C3D" strokeDasharray="4,2" />
        <rect x="294" y="48" width="240" height="84" rx="10" fill="#E9EEF5" stroke="#213A56" strokeDasharray="4,2" />
        <line x1="20" y1="204" x2={width - 20} y2="204" stroke="#DDD7CA" strokeWidth="1.5" />
      </g>
    );
  }
  if (theme === "environment") {
    return (
      <g>
        <path d="M 18 190 Q 150 135 280 175 T 542 165 L 542 225 L 18 225 Z" fill="#DCE8E2" opacity="0.55" />
        <circle cx="496" cy="70" r="16" fill="#F3E3C8" stroke="#945D16" strokeWidth="1.2" />
      </g>
    );
  }
  if (theme === "travel") {
    return (
      <g>
        <path d="M 30 202 Q 180 155 300 185 T 530 140" fill="none" stroke="#945D16" strokeWidth="2.5" strokeDasharray="6,4" />
        <line x1="20" y1="208" x2={width - 20} y2="208" stroke="#DDD7CA" strokeWidth="1.5" />
      </g>
    );
  }
  if (theme === "technology" || theme === "work") {
    return (
      <g>
        <rect x="24" y="46" width={width - 48} height={height - 62} rx="8" fill="#F5F3EE" stroke="#D3CEC2" />
        <line x1="24" y1="72" x2={width - 24} y2="72" stroke="#D3CEC2" strokeWidth="1.2" />
      </g>
    );
  }
  if (theme === "education") {
    return (
      <g>
        <rect x="34" y="46" width={width - 68} height="76" rx="4" fill="#E6EFEA" stroke="#274C3D" strokeWidth="1.4" />
        <line x1="20" y1="204" x2={width - 20} y2="204" stroke="#DDD7CA" strokeWidth="1.5" />
      </g>
    );
  }
  return <line x1="20" y1="204" x2={width - 20} y2="204" stroke="#DDD7CA" strokeWidth="1.5" />;
}

export function VisualSpeakingSceneSvg({ scenario }: { scenario: VisualSpeakingScenario }) {
  const width = 560;
  const height = 250;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto bg-white rounded border border-[var(--border-subtle)]"
      role="img"
      aria-label={scenario.altText}
    >
      <defs>
        <marker id="arrow" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#213A56" />
        </marker>
      </defs>
      <rect x="0" y="0" width={width} height={height} fill="#FAF8F3" />
      <rect x="12" y="10" width={width - 24} height="28" rx="4" fill="#213A56" />
      <text x={width / 2} y="28" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#FFFFFF">
        {scenario.title}
      </text>

      <ThemeBackdrop theme={scenario.theme} width={width} height={height} />

      {scenario.sceneElements.map((el, idx) => {
        const cx =
          scenario.theme === "story_sequence" && scenario.sceneElements.length >= 3
            ? 102 + (idx % 3) * 178
            : 48 + (el.x / 100) * (width - 96);
        const cy =
          scenario.theme === "story_sequence" && scenario.sceneElements.length >= 3
            ? 108 + Math.floor(idx / 3) * 62
            : 66 + (el.y / 100) * (height - 104);
        const palette = ROLE_COLORS[el.role] ?? ROLE_COLORS.object!;
        const lines = wrapLabel(el.label, 16);

        return (
          <g key={idx} transform={`translate(${cx}, ${cy})`}>
            {el.role === "person" ? (
              <g>
                <circle cx="0" cy="-12" r="9" fill={palette.fill} stroke={palette.stroke} strokeWidth="1.5" />
                <path
                  d="M -12 8 Q 0 -3 12 8 L 12 16 L -12 16 Z"
                  fill={palette.fill}
                  stroke={palette.stroke}
                  strokeWidth="1.5"
                />
              </g>
            ) : (
              <rect
                x="-56"
                y="-17"
                width="112"
                height="32"
                rx="5"
                fill={palette.fill}
                stroke={palette.stroke}
                strokeWidth="1.3"
              />
            )}
            {lines.map((line, lineIdx) => (
              <text
                key={lineIdx}
                x="0"
                y={(el.role === "person" ? 28 : -2) + lineIdx * 11}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="600"
                fill="#1C1F22"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
