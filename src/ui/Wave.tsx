/**
 * Sóng âm thật của đoạn đang nghe, cột nào đã qua thì tô sáng. at: 0 đến 1.
 * Vẽ bằng SVG co giãn theo bề rộng khung, nên 150 cột vẫn vừa màn hình 320px.
 */
export function Wave({ bars, at, className = "" }: { bars: string; at: number; className?: string }) {
  const on = at * bars.length;
  return (
    <svg className={`wave ${className}`} viewBox={`0 0 ${bars.length} 100`} preserveAspectRatio="none" aria-hidden focusable="false">
      {[...bars].map((c, i) => {
        const h = Math.max(5, (parseInt(c, 36) / 35) * 100);
        return <rect key={i} x={i + 0.2} y={(100 - h) / 2} width={0.6} height={h} data-on={i < on || undefined} />;
      })}
    </svg>
  );
}
