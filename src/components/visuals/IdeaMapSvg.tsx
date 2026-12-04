import type { WritingTask2IdeaMap } from "@shared/schemas/visuals";

export function IdeaMapSvg({ map }: { map: WritingTask2IdeaMap }) {
  const branches = map.branches.slice(0, 4);
  const width = 640;
  const height = 270;
  const colW = Math.floor((width - 36) / Math.max(1, branches.length));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto bg-white rounded border border-[var(--border-subtle)]"
      role="img"
      aria-label={`Sơ đồ lập luận ${map.task2Id}`}
    >
      <rect x="20" y="12" width="600" height="38" rx="6" fill="#213A56" />
      <text x="320" y="35" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#FFFFFF">
        Trọng tâm: {map.keywords.slice(0, 3).join(" | ").slice(0, 62)}
      </text>

      {branches.map((br, idx) => {
        const bx = 18 + idx * colW + 4;
        const bw = colW - 8;
        const headerFill =
          br.stance === "opposing" || br.stance === "cause" ? "#945D16" : "#274C3D";
        return (
          <g key={br.id}>
            <line x1="320" y1="50" x2={bx + bw / 2} y2="74" stroke="#BEB6A5" strokeWidth="1.5" />
            <rect x={bx} y="74" width={bw} height="182" rx="6" fill="#FAF8F3" stroke="#BEB6A5" />
            <rect x={bx} y="74" width={bw} height="26" rx="6" fill={headerFill} />
            <text
              x={bx + bw / 2}
              y="91"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fill="#FFFFFF"
            >
              {br.stance.toUpperCase()}
            </text>
            <text x={bx + 8} y="118" fontSize="10" fontWeight="700" fill="#1C1F22">
              {br.claimVi.slice(0, 26)}
            </text>
            <text x={bx + 8} y="142" fontSize="9.5" fill="#4B525A">
              Vì sao: {br.reasonVi.slice(0, 24)}
            </text>
            <text x={bx + 8} y="168" fontSize="9.5" fill="#213A56">
              Ví dụ ({br.exampleKind === "real_world" ? "thực tế" : "giả định"}):
            </text>
            <text x={bx + 8} y="184" fontSize="9" fill="#4B525A">
              {br.exampleEn.slice(0, 26)}
            </text>
            <text x={bx + 8} y="212" fontSize="9.5" fill="#274C3D">
              Hệ quả: {br.resultEn.slice(0, 22)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
