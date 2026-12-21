import { useEffect, useRef, useState, type ReactNode } from "react";
import { Eye, EyeOff, Languages, Pause, Play, Repeat2, RotateCcw } from "lucide-react";
import type { AudioRef, Cue, Line } from "@shared/schemas/learn";
import { diffWords } from "@shared/domain/answers";
import { pause, play, preload, setRate, speakWithDevice, stop, usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { Eq, Say } from "./kit";
import { En } from "./Lookup";
import { Wave } from "./Wave";

const RATES = [0.7, 0.85, 1, 1.15];
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Thanh nghe: phát, tua, đổi tốc độ, nghe và nhại từng câu. Dính ở đầu màn hình khi cuộn. */
export function AudioBar({ audio, lines, onPlayed, children, className = "" }: { audio: AudioRef; lines: Line[]; onPlayed?: () => void; children?: ReactNode; className?: string }) {
  const [prefs, setPrefs] = usePrefs();
  const p = usePlayer();
  const mine = p.src === audio.src && (p.tag ?? "").startsWith("scene");
  const active = mine && p.status !== "idle" && p.status !== "error";
  const running = active && p.status !== "paused";
  const time = mine ? p.time : 0;
  const cues = lines.map((l) => l.t).filter((t): t is Cue => !!t);
  useEffect(() => () => stop(), [audio.src]);
  const seek = (t: number) => {
    onPlayed?.();
    void play(audio.src, [[Math.max(0, Math.min(audio.dur - 0.2, t)), audio.dur]], { tag: "scene" });
  };
  const start = () => {
    if (mine && p.status === "paused") seek(p.time);
    else {
      onPlayed?.();
      void play(audio.src, [], { tag: "scene" });
    }
  };
  return (
    <div className={`board sticky top-14 z-20 -mx-4 px-4 py-3 shadow-lift sm:mx-0 sm:rounded-xl sm:px-6 ${className}`}>
      <div className="flex items-center gap-3">
        <button type="button" className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink" onPointerEnter={() => void preload(audio.src).catch(() => undefined)} onClick={() => (running ? (p.status === "waiting" ? stop() : pause()) : start())} aria-label={running ? "Dừng" : "Nghe cả bài"}>
          {running ? <Pause size={22} aria-hidden /> : <Play size={22} className="ml-0.5" aria-hidden />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="relative has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-accent">
          {audio.wave ? <Wave bars={audio.wave} at={time / audio.dur} className="pointer-events-none h-10 sm:h-12" /> : null}
          <input
            type="range" min={0} max={audio.dur} step={0.1} value={Math.min(time, audio.dur)}
            aria-label="Vị trí trong bài nghe" aria-valuetext={`${clock(time)} trên ${clock(audio.dur)}`}
            className={audio.wave ? "absolute inset-0 m-0 size-full cursor-pointer opacity-0" : "block h-6 w-full accent-(--accent)"} onChange={(e) => seek(Number(e.target.value))}
          />
          </div>
          <p className="mt-1 flex justify-between text-sm text-soft">
            <span>{clock(time)} / {clock(audio.dur)}</span>
            <span role="status">{p.tag === "scene-echo" && active ? (p.status === "waiting" ? "Đến lượt bạn nói" : "Nghe…") : mine && p.status === "loading" ? "Đang tải…" : ""}</span>
          </p>
        </div>
        <label className="shrink-0">
          <span className="sr-only">Tốc độ</span>
          <select className="field min-h-11 w-auto px-2 py-1" value={prefs.rate} onChange={(e) => { const r = Number(e.target.value); setPrefs({ rate: r }); setRate(r); }}>
            {RATES.map((r) => <option key={r} value={r}>{String(r).replace(".", ",")}×</option>)}
          </select>
        </label>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-1">
        <button type="button" className="btn btn-text min-h-11 py-1" disabled={!active} onClick={() => seek(time - 5)}><RotateCcw size={17} aria-hidden /> Lùi 5 giây</button>
        <button type="button" className="btn btn-text min-h-11 py-1" onClick={() => { onPlayed?.(); void play(audio.src, cues, { tag: "scene-echo", echo: 1.25 }); }}><Repeat2 size={17} aria-hidden /> Nghe và nhại</button>
        {children}
      </div>
      {mine && p.status === "error" ? (
        <p role="alert" className="mt-1 text-bad">
          Không tải được bản ghi.{" "}
          <button type="button" className="link" onClick={() => speakWithDevice(lines.map((l) => l.en).join(" "), "scene-tts")}>Nghe bằng giọng máy</button>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Nghe một đoạn có lời: nghe cả bài, nghe từng câu, nhại theo, đổi tốc độ, ẩn hoặc hiện lời.
 * hidden: lúc đầu che lời để người học nghe trước.
 */
export function ListenBox({ audio, lines, hidden = true, onPlayed, prose = false }: { audio?: AudioRef; lines: Line[]; hidden?: boolean; onPlayed?: () => void; prose?: boolean }) {
  const [prefs, setPrefs] = usePrefs();
  const [shown, setShown] = useState(!hidden);
  const [vi, setVi] = useState(prefs.showVi);
  const p = usePlayer();
  const box = useRef<HTMLDivElement>(null);
  const mine = !!audio && p.src === audio.src && (p.tag ?? "").startsWith("scene");
  const active = mine && p.status !== "idle" && p.status !== "error";
  const running = active && p.status !== "paused";
  const time = mine ? p.time : 0;
  const current = active ? lines.findIndex((l, i) => l.t && time >= l.t[0] - 0.1 && time < (lines[i + 1]?.t?.[0] ?? Infinity) - 0.1) : -1;

  useEffect(() => {
    if (current < 0 || !shown || !running) return;
    const el = box.current?.querySelector(`[data-line="${current}"]`);
    const r = el?.getBoundingClientRect();
    if (r && (r.bottom > innerHeight - 130 || r.top < 150)) window.scrollBy({ top: r.top - innerHeight * 0.35, behavior: "smooth" });
  }, [current, shown, running]);

  if (!audio) {
    return (
      <div>
        <p className="mb-3 text-soft">Bài này chưa có bản ghi sẵn. Nút loa dùng giọng máy của thiết bị.</p>
        <Transcript lines={lines} vi={vi} current={-1} prose={prose} />
      </div>
    );
  }
  return (
    <div ref={box}>
      <AudioBar audio={audio} lines={lines} onPlayed={onPlayed}>
        <button type="button" className="btn btn-text min-h-11 py-1" aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />} {shown ? "Ẩn lời" : "Hiện lời"}
        </button>
        {shown ? (
          <button type="button" className="btn btn-text min-h-11 py-1" aria-pressed={vi} onClick={() => { setVi(!vi); setPrefs({ showVi: !vi }); }}>
            <Languages size={17} aria-hidden /> {vi ? "Ẩn tiếng Việt" : "Hiện tiếng Việt"}
          </button>
        ) : null}
      </AudioBar>
      {shown ? (
        <div className="mt-4"><Transcript lines={lines} vi={vi} src={audio.src} current={current} prose={prose} /></div>
      ) : (
        <p className="mt-4 text-soft">Nghe một hai lượt trước khi mở lời. Không cần hiểu từng chữ, chỉ cần nắm chuyện gì đang xảy ra.</p>
      )}
    </div>
  );
}

export function Transcript({ lines, vi, src, current, prose, marks }: { lines: Line[]; vi: boolean; src?: string; current: number; prose?: boolean; /** Câu thoại thứ mấy chứa đáp án của câu hỏi nào. */ marks?: Map<number, number> }) {
  return (
    <ol className={prose ? "space-y-4" : "space-y-1"}>
      {lines.map((l, i) => (
        <li key={i} data-line={i} className={`-mx-2 flex items-start gap-1 rounded-lg px-2 py-1.5 ${i === current ? "now" : ""}`}>
          <span className="mt-[-0.4rem]"><Say text={l.en} src={src} t={l.t} size="sm" label={`Nghe câu ${i + 1}`} /></span>
          <div className="min-w-0">
            {l.who && l.who !== lines[i - 1]?.who ? <p className="text-sm font-semibold text-soft">{l.who}</p> : null}
            <p className="text-lg leading-relaxed">{marks?.has(i) ? <span className="mr-1.5 inline-block rounded bg-mark px-1.5 text-sm font-bold leading-6 text-mark-ink" aria-label={`Đáp án câu ${marks.get(i)}`}>{marks.get(i)}</span> : null}<En vi={l.vi} src={src} t={l.t}>{l.en}</En></p>
            {vi ? <p className="text-soft">{l.vi}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Chép chính tả: nghe từng câu, gõ lại, xem từng từ đúng hay sai. */
export function Dictation({ src, lines }: { src: string; lines: Line[] }) {
  const [at, setAt] = useState(0);
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const p = usePlayer();
  const line = lines[at]!;
  const tag = `dict-${at}`;
  const result = checked ? diffWords(text, line.en) : null;
  const say = (rate?: number) => void play(src, [line.t!], { tag, ...(rate ? { rate } : {}) });
  const go = (n: number) => {
    setAt(n);
    setText("");
    setChecked(false);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) setChecked(true);
      }}
    >
      <p className="mb-2 text-soft">Câu {at + 1} trên {lines.length}. Nghe bao nhiêu lần cũng được.</p>
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" onClick={() => say()}>{p.tag === tag && p.status === "playing" ? <Eq /> : <Play size={17} aria-hidden />} Nghe câu này</button>
        <button type="button" className="btn btn-line" onClick={() => say(0.7)}>Nghe chậm</button>
      </div>
      <input className="field en text-lg" lang="en" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Gõ lại câu vừa nghe" placeholder="Gõ lại câu bạn nghe được" value={text} onChange={(e) => { setText(e.target.value); setChecked(false); }} />
      {result ? (
        <div className="mt-3" role="status">
          <p className="en text-lg leading-loose">
            {result.tokens.map((t, i) => (
              <span key={i} className={`mr-1.5 ${t.state === "ok" ? "" : t.state === "extra" ? "text-bad line-through" : "rounded bg-bad-soft px-1 text-bad"}`}>{t.text}</span>
            ))}
          </p>
          <p className="text-soft">{line.vi}</p>
          <p className="mt-1 font-semibold">{result.right === result.total && result.tokens.length === result.total ? "Chính xác cả câu." : `Đúng ${result.right} trên ${result.total} từ. Chữ đỏ là chỗ cần nghe lại.`}</p>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className="btn btn-line" disabled={!text.trim() || checked}>So với câu gốc</button>
        {at < lines.length - 1 ? <button type="button" className="btn btn-text" onClick={() => go(at + 1)}>Câu tiếp theo</button> : checked ? <button type="button" className="btn btn-text" onClick={() => go(0)}>Làm lại từ đầu</button> : null}
      </div>
    </form>
  );
}
