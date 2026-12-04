import type { PronunciationVisualSpec } from "@shared/schemas/visuals";

const PLACE_COORDS: Record<string, { tx: number; ty: number; label: string }> = {
  bilabial: { tx: 64, ty: 112, label: "Hai môi khép hoặc chạm nhẹ" },
  labiodental: { tx: 74, ty: 112, label: "Răng trên chạm môi dưới" },
  dental: { tx: 86, ty: 108, label: "Đầu lưỡi chạm nhẹ rìa răng cửa" },
  alveolar: { tx: 105, ty: 92, label: "Đầu lưỡi chạm lợi sau răng trên" },
  postalveolar: { tx: 126, ty: 84, label: "Mặt lưỡi nâng gần ngạc cứng" },
  palatal: { tx: 148, ty: 78, label: "Thân lưỡi nâng sát ngạc cứng" },
  velar: { tx: 175, ty: 88, label: "Cuống lưỡi nâng chạm ngạc mềm" },
  glottal: { tx: 205, ty: 158, label: "Luồng hơi đi từ thanh môn" },
  vowel_front: { tx: 112, ty: 110, label: "Thân lưỡi đẩy về phía trước" },
  vowel_central: { tx: 145, ty: 116, label: "Lưỡi ở vị trí trung tâm thả lỏng" },
  vowel_back: { tx: 176, ty: 112, label: "Cuống lưỡi lùi và nâng nhẹ về sau" },
  prosody: { tx: 145, ty: 110, label: "Nhịp điệu, trọng âm và ngắt cụm" },
};

export function PronunciationVisualSvg({ spec }: { spec: PronunciationVisualSpec }) {
  const coords = PLACE_COORDS[spec.place] ?? PLACE_COORDS.alveolar!;

  return (
    <div className="space-y-2 border border-[var(--border-subtle)] rounded-md p-3 bg-[var(--bg-canvas)]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[var(--accent-primary)]">
          {spec.title} ({spec.ipaSymbol})
        </span>
        <span className="font-mono-num text-[var(--ink-muted)]">
          {spec.voiced === true ? "Hữu thanh (rung cổ họng)" : spec.voiced === false ? "Vô thanh (bật hơi)" : "Nhịp & ngữ điệu"}
        </span>
      </div>

      {spec.visualType === "vocal_tract_sagittal" || spec.visualType === "vowel_quadrilateral" ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
          <svg
            viewBox="0 0 258 206"
            className="md:col-span-5 w-full h-auto bg-white rounded border border-[var(--border-subtle)]"
            role="img"
            aria-label={spec.altText}
          >
            <rect x="10" y="10" width="238" height="186" rx="6" fill="#FAF8F3" stroke="#DDD7CA" />
            <text x="20" y="28" fontSize="10.5" fontWeight="700" fill="#213A56">
              Mặt cắt khoang miệng (lưỡi, răng, ngạc)
            </text>
            <path
              d="M 68 104 Q 84 96 105 84 Q 140 66 184 78 Q 205 88 212 135"
              fill="none"
              stroke="#4B525A"
              strokeWidth="3"
            />
            <rect x="76" y="96" width="7" height="11" fill="#FFFFFF" stroke="#4B525A" />
            <rect x="76" y="122" width="7" height="10" fill="#FFFFFF" stroke="#4B525A" />
            <path d="M 62 128 Q 95 148 165 148 Q 195 148 198 175" fill="none" stroke="#4B525A" strokeWidth="2.5" />
            <path
              d={`M 88 136 Q ${(88 + coords.tx) / 2} ${coords.ty + 6} ${coords.tx} ${coords.ty + 4} Q ${coords.tx + 30} 122 188 162`}
              fill="none"
              stroke="#A33327"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx={coords.tx} cy={coords.ty} r="7" fill="#274C3D" opacity="0.28" />
            <circle cx={coords.tx} cy={coords.ty} r="3.5" fill="#274C3D" />
            <text x="129" y="184" textAnchor="middle" fontSize="9.5" fill="#274C3D" fontWeight="600">
              {coords.label}
            </text>
          </svg>
          <div className="md:col-span-7 space-y-1.5 text-xs">
            <div className="text-xl font-bold text-[var(--accent-primary)] font-mono-num">
              {spec.ipaSymbol} {spec.contrastIpa ? `vs ${spec.contrastIpa}` : ""}
            </div>
            <div>
              <strong>Từ mẫu:</strong> {spec.sampleWords.join(", ")}
            </div>
            <div className="font-editorial text-[var(--accent-secondary)]">{spec.sampleSentence}</div>
            <div className="text-[var(--ink-secondary)]">
              <strong>Lưỡi &amp; môi:</strong> {spec.tongueTipPositionVi}
            </div>
            <div className="text-[var(--ink-secondary)]">
              <strong>Luồng hơi:</strong> {spec.airstreamNoteVi}
            </div>
            <div className="text-[var(--semantic-error)]">
              <strong>Lỗi hay gặp:</strong> {spec.vietnameseTrapVi}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <svg
            viewBox="0 0 540 120"
            className="w-full h-auto bg-white rounded border border-[var(--border-subtle)]"
            role="img"
            aria-label={spec.altText}
          >
            <rect x="10" y="10" width="520" height="100" rx="6" fill="#FAF8F3" stroke="#DDD7CA" />
            <text x="24" y="34" fontSize="12" fontWeight="700" fill="#213A56">
              {spec.visualType}: {spec.ipaSymbol}
            </text>
            {spec.sampleWords.slice(0, 4).map((w, i) => {
              const x = 32 + i * 122;
              const isStressed = i % 2 === 0;
              return (
                <g key={i}>
                  <rect
                    x={x}
                    y={isStressed ? 48 : 60}
                    width="110"
                    height={isStressed ? 42 : 30}
                    rx="5"
                    fill={isStressed ? "#274C3D" : "#EFECE3"}
                    stroke="#274C3D"
                  />
                  <text
                    x={x + 55}
                    y={isStressed ? 73 : 79}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill={isStressed ? "#FFFFFF" : "#1C1F22"}
                  >
                    {w.slice(0, 16)}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="space-y-1 text-xs">
            <div className="font-editorial font-semibold">Câu luyện tập: {spec.sampleSentence}</div>
            <div className="text-[var(--ink-secondary)]">{spec.airstreamNoteVi}</div>
            <div className="text-[var(--semantic-error)]">
              <strong>Lưu ý:</strong> {spec.vietnameseTrapVi}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
