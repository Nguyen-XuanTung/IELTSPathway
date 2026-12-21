import type { ReactNode } from "react";

/** Bàn học: vở ô ly mở, tai nghe, bút chì, bong bóng phiên âm. Vẽ bằng màu của giao diện nên nền tối tự đổi theo. Chỉ để trang trí. */
export function DeskArt({ className = "" }: { className?: string }) {
  const grid: ReactNode[] = [];
  for (let i = 0; i <= 10; i++) grid.push(<path key={`h${i}`} d={`M58 ${72 + i * 11}Q104 ${61 + i * 11} 150 ${72 + i * 11}`} />);
  for (let i = 0; i <= 8; i++) grid.push(<path key={`v${i}`} d={`M${58 + i * 11.5} 66V188`} />);
  return (
    <svg viewBox="0 0 330 224" aria-hidden className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <clipPath id="page-l"><path d="M54 70Q102 56 152 70V190Q102 176 54 190Z" /></clipPath>
      </defs>
      <ellipse cx="172" cy="204" rx="138" ry="9" fill="var(--sunken)" />
      {/* Bìa và hai trang vở */}
      <path d="M44 74Q98 58 158 74Q218 58 272 74V196Q218 181 158 196Q98 181 44 196Z" fill="var(--accent)" opacity="0.9" />
      <path d="M54 70Q102 56 152 70V190Q102 176 54 190Z" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.6" />
      <path d="M164 70Q214 56 262 70V190Q214 176 164 190Z" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.6" />
      <g clipPath="url(#page-l)" stroke="var(--oly-strong)" strokeWidth="1">{grid}</g>
      <path d="M152 70Q158 74 164 70M152 190Q158 194 164 190" stroke="var(--ink)" strokeWidth="1.6" />
      {/* Chữ viết trên trang trái */}
      <path d="M68 96c6-9 9-9 9-1s5 7 9-2 8-3 8 3 7 5 10-3 6-4 7 2 6 4 9-2" stroke="var(--sk-write)" strokeWidth="2" />
      <path d="M68 118c5-8 9-8 9 0s5 6 9-1 7-3 7 2 7 4 9-3" stroke="var(--sk-write)" strokeWidth="2" />
      {/* Dòng chữ in và chỗ tô dấu trên trang phải */}
      <g stroke="var(--line)" strokeWidth="3.4">
        <path d="M178 88Q210 80 248 86M178 100Q208 92 236 97M178 112Q212 104 250 109M178 136Q210 128 248 133M178 148Q206 140 226 145" />
      </g>
      <path d="M178 124Q206 116 240 121" stroke="var(--mark)" strokeWidth="9" />
      <path d="M180 123Q206 116 238 121" stroke="var(--ink)" strokeWidth="2.4" />
      {/* Tai nghe vắt ngang góc vở */}
      <path d="M22 152C22 104 78 104 78 152" stroke="var(--ink)" strokeWidth="6" />
      <path d="M22 150C22 105 78 105 78 150" stroke="var(--sk-listen)" strokeWidth="2.4" />
      <rect x="13" y="146" width="17" height="33" rx="8" fill="var(--sk-listen)" stroke="var(--ink)" strokeWidth="1.8" />
      <rect x="70" y="146" width="17" height="33" rx="8" fill="var(--sk-listen)" stroke="var(--ink)" strokeWidth="1.8" />
      <path d="M22 179c0 16 12 26 28 27" stroke="var(--ink)" strokeWidth="2" />
      {/* Bút chì */}
      <g transform="translate(264 170) rotate(-38)">
        <rect x="-62" y="-6" width="58" height="12" fill="var(--c4)" stroke="var(--ink)" strokeWidth="1.6" />
        <path d="M-62 -6h-8a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h8Z" fill="var(--sk-gram)" stroke="var(--ink)" strokeWidth="1.6" />
        <path d="M-4 -6L10 0L-4 6Z" fill="#f3dcb4" stroke="var(--ink)" strokeWidth="1.6" />
        <path d="M5 -2L10 0L5 2Z" fill="var(--ink)" />
        <path d="M-62 0h58" stroke="var(--ink)" strokeWidth="0.8" opacity="0.5" />
      </g>
      {/* Bong bóng phiên âm */}
      <path d="M252 12h48a9 9 0 0 1 9 9v22a9 9 0 0 1-9 9h-30l-12 11 2-11h-8a9 9 0 0 1-9-9V21a9 9 0 0 1 9-9Z" fill="var(--surface)" stroke="var(--sk-speak)" strokeWidth="2" />
      <text x="276" y="39" textAnchor="middle" fontSize="20" fontWeight="600" fill="var(--sk-speak)" fontFamily="var(--font-en)">/æ/</text>
    </svg>
  );
}

export type SkillKey = "listen" | "read" | "write" | "speak" | "vocab" | "gram";

const SHAPE: Record<SkillKey | "test" | "more", ReactNode> = {
  listen: <><path d="M5 19V16a11 11 0 0 1 22 0v3" /><rect x="3.5" y="18" width="6" height="9.5" rx="2.6" fill="currentColor" stroke="none" /><rect x="22.5" y="18" width="6" height="9.5" rx="2.6" fill="currentColor" stroke="none" /></>,
  read: <><path d="M16 8C12.5 5.6 8 5 3.5 5.6v19C8 24 12.5 24.6 16 27c3.5-2.4 8-3 12.5-2.4v-19C24 5 19.5 5.6 16 8Z" /><path d="M16 8v19" /><path d="M7 11.5c2.2 0 4 .4 5.6 1.1M7 16c2.2 0 4 .4 5.6 1.1" strokeWidth="1.6" /></>,
  write: <><path d="M6 26l1.6-6L22 5.6a2.4 2.4 0 0 1 3.4 0l1 1a2.4 2.4 0 0 1 0 3.4L12 24.4Z" /><path d="M19.6 8l4.4 4.4" /><path d="M5 28.5h22" strokeWidth="1.6" /></>,
  speak: <><path d="M5.5 5h21a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H15l-6 6v-6H5.5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" /><path d="M9.5 11h13M9.5 15h8" strokeWidth="1.6" /></>,
  vocab: <text x="16" y="24" textAnchor="middle" fontSize="22" fontWeight="650" fill="currentColor" stroke="none" fontFamily="var(--font-en)">Aa</text>,
  gram: <><path d="M3 21h26" /><circle cx="9" cy="21" r="3" fill="currentColor" stroke="none" /><circle cx="19" cy="21" r="3" fill="currentColor" stroke="none" /><path d="M9 14V9M19 14v-3" strokeDasharray="2 2.4" strokeWidth="1.6" /><path d="M26 18l3.5 3-3.5 3" strokeWidth="1.8" /></>,
  test: <><circle cx="16" cy="18" r="10.5" /><path d="M16 11.5V18l4 2.6M13 3.5h6M16 3.5v4" /></>,
  more: <><circle cx="16" cy="16" r="12.5" /><path d="M21 11l-2.8 7.2L11 21l2.8-7.2Z" fill="currentColor" /></>,
};

/** Hình nhỏ của từng phần, màu nhận diện lấy từ lớp sk-* bao ngoài. */
export function SkillGlyph({ of: key, size = 32 }: { of: SkillKey | "test" | "more"; size?: number }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className="shrink-0 fill-none stroke-current text-[var(--sk,var(--accent))]" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">{SHAPE[key]}</svg>;
}
