import { Fragment, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Eye, EyeOff, Languages, Pause, Play, Repeat2, RotateCcw, RotateCw, SkipBack } from "lucide-react";
import type { AudioRef, Cue, Line } from "@shared/schemas/learn";
import { diffWords } from "@shared/domain/answers";
import { pause, play, preload, setRate, speakWithDevice, stop, usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { Eq, Say } from "./kit";
import { En } from "./Lookup";
import { Wave } from "./Wave";

const RATES = [0.7, 0.85, 1, 1.15];
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Kéo trang theo câu đang nghe khi nó sắp ra khỏi màn hình. */
export function useFollow(box: RefObject<HTMLElement | null>, current: number, on: boolean) {
  useEffect(() => {
    if (current < 0 || !on) return;
    const r = box.current?.querySelector(`[data-line="${current}"]`)?.getBoundingClientRect();
    if (r && (r.bottom > innerHeight - 130 || r.top < 200)) window.scrollBy({ top: r.top - innerHeight * 0.38, behavior: "smooth" });
  }, [box, current, on]);
}

/** Thanh nghe: phát, tua, đổi tốc độ, nghe lại câu, nghe và nhại. Dính ở đầu màn hình khi cuộn. */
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
  // Lùi về đầu câu đang nghe. Vừa vào câu mới thì người bấm muốn nghe câu trước đó.
  const again = () => {
    const i = cues.filter((c) => c[0] <= time + 0.05).length - 1;
    const cue = cues[i > 0 && time - cues[i]![0] < 0.8 ? i - 1 : Math.max(0, i)];
    if (cue) seek(cue[0]);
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
          <div className="relative rounded has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-accent">
          {audio.wave ? (
            <>
              <Wave bars={audio.wave} at={time / audio.dur} className="pointer-events-none h-9 sm:h-11" />
              <span aria-hidden className="pointer-events-none mt-2 mb-1.5 block h-1 rounded-full bg-[color-mix(in_srgb,var(--ink)_26%,transparent)]">
                <span className="relative block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (time / audio.dur) * 100)}%` }}><span className="absolute top-1/2 right-0 size-3.5 translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" /></span>
              </span>
            </>
          ) : null}
          <input
            type="range" min={0} max={audio.dur} step={0.1} value={Math.min(time, audio.dur)}
            aria-label="Vị trí trong bài nghe" aria-valuetext={`${clock(time)} trên ${clock(audio.dur)}`}
            className={audio.wave ? "absolute inset-0 m-0 size-full cursor-pointer opacity-0" : "block h-6 w-full accent-(--accent)"} onChange={(e) => seek(Number(e.target.value))}
          />
          </div>
          <p className="mt-1 flex justify-between text-sm text-soft tabular-nums">
            <span><span className="font-semibold text-ink">{clock(time)}</span> / {clock(audio.dur)}</span>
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
      <div className="mt-1 flex flex-wrap gap-x-1 sm:gap-x-2">
        {cues.length > 1 ? <button type="button" className="btn btn-text min-h-11 py-1" disabled={!active} onClick={again}><SkipBack size={17} aria-hidden /> Nghe lại câu</button> : null}
        <button type="button" className="btn btn-text min-h-11 min-w-11 py-1" aria-label="Lùi 5 giây" disabled={!active} onClick={() => seek(time - 5)}><RotateCcw size={17} aria-hidden /> 5s</button>
        <button type="button" className="btn btn-text hidden min-h-11 min-w-11 py-1 sm:inline-flex" aria-label="Tới 5 giây" disabled={!active} onClick={() => seek(time + 5)}><RotateCw size={17} aria-hidden /> 5s</button>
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

  useFollow(box, current, shown && running);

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

/** Màu của từng người nói, nhạt vừa đủ để thấy lượt lời đổi. */
const VOICES = ["sk-listen", "sk-speak", "sk-read", "sk-gram"];

export function Transcript({ lines, vi, src, current, prose, marks }: { lines: Line[]; vi: boolean; src?: string; current: number; prose?: boolean; /** Câu thoại thứ mấy chứa đáp án của câu hỏi nào. */ marks?: Map<number, number> }) {
  const names = [...new Set(lines.map((l) => l.who).filter(Boolean))];
  return (
    <ol className={prose ? "space-y-4" : ""}>
      {lines.map((l, i) => {
        const turn = !!l.who && l.who !== lines[i - 1]?.who;
        const many = names.length > 1 && !!l.who;
        return (
          <li key={i} data-line={i} aria-current={i === current ? "true" : undefined} className={`flex items-start gap-1 rounded-r-lg py-1.5 pr-2 ${many ? `${VOICES[names.indexOf(l.who) % VOICES.length]} border-l-[3px] border-[color-mix(in_srgb,var(--sk)_45%,transparent)] pl-1.5` : "-ml-2 rounded-l-lg pl-2"} ${turn && i ? "mt-3" : ""} ${i === current ? "now" : ""}`}>
            <span className={turn ? "mt-[1.05rem]" : "mt-[-0.4rem]"}><Say text={l.en} src={src} t={l.t} size="sm" label={`Nghe câu ${i + 1}`} /></span>
            <div className="min-w-0">
              {turn ? <p className={`text-sm font-bold ${many ? "text-[var(--sk)]" : "text-soft"}`}>{l.who}</p> : null}
              <p className="text-lg leading-relaxed">{marks?.has(i) ? <span className="mr-1.5 inline-block rounded bg-mark px-1.5 text-sm font-bold leading-6 text-mark-ink" aria-label={`Đáp án câu ${marks.get(i)}`}>{marks.get(i)}</span> : null}<En vi={l.vi} src={src} t={l.t}>{l.en}</En></p>
              {vi ? <p className="text-soft">{l.vi}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Chép chính tả: nghe từng câu, gõ lại, xem từng từ đúng hay sai. */
export function Dictation({ src, lines }: { src: string; lines: Line[] }) {
  const [at, setAt] = useState(0);
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const p = usePlayer();
  const line = lines[at]!;
  const tag = `dict-${at}`;
  const on = p.tag === tag && p.status === "playing";
  const result = checked ? diffWords(text, line.en) : null;
  const all = !!result && result.right === result.total && result.tokens.length === result.total;
  const say = (n: number, rate?: number) => void play(src, [lines[n]!.t!], { tag: `dict-${n}`, ...(rate ? { rate } : {}) });
  const go = (n: number) => {
    setAt(n);
    setText("");
    setChecked(false);
    say(n);
    input.current?.focus({ preventScroll: true });
  };
  const check = () => { if (text.trim()) setChecked(true); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); check(); }}>
      <div className="flex items-center gap-3 text-sm text-soft tabular-nums">
        <progress className="bar min-w-0 flex-1" max={lines.length} value={at + (checked ? 1 : 0)} aria-label="Đã chép" />
        <span>Câu {at + 1} trên {lines.length}</span>
      </div>
      <div className="board mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 rounded-xl px-5 py-6">
        <button type="button" className="inline-flex size-16 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink" aria-label="Nghe câu này" onClick={() => { say(at); input.current?.focus({ preventScroll: true }); }}>{on ? <Eq /> : <Play size={28} className="ml-1" aria-hidden />}</button>
        <button type="button" className="btn btn-text min-h-11" onClick={() => { say(at, 0.7); input.current?.focus({ preventScroll: true }); }}>Nghe chậm</button>
      </div>
      <textarea
        ref={input} rows={2} className="field en mt-4 resize-none px-4 py-3 text-xl leading-relaxed" lang="en" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="Gõ lại câu vừa nghe" placeholder="Gõ lại câu bạn nghe được" value={text}
        onChange={(e) => { setText(e.target.value); setChecked(false); }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (checked && at < lines.length - 1) go(at + 1); else check(); } }}
      />
      {result ? (
        <div className={`rise mt-3 rounded-lg border-l-4 px-4 py-3 ${all ? "border-good bg-good-soft" : "border-bad bg-surface"}`} role="status">
          <p className="font-semibold">{all ? "Chính xác cả câu." : `Đúng ${result.right} trên ${result.total} từ. Chữ đỏ là chỗ cần nghe lại.`}</p>
          <p className="en mt-1 text-xl leading-loose">
            {result.tokens.map((t, i) => (
              <Fragment key={i}><span className={t.state === "ok" ? "" : t.state === "extra" ? "text-bad line-through" : "rounded bg-bad-soft px-1 font-semibold text-bad"}>{t.text}</span> </Fragment>
            ))}
          </p>
          <p className="text-soft">{line.vi}</p>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {result && at < lines.length - 1 ? <button type="button" className="btn btn-main" onClick={() => go(at + 1)}>Câu tiếp theo</button> : <button type="submit" className="btn btn-main" disabled={!text.trim() || checked}>So với câu gốc</button>}
        {!result && at < lines.length - 1 ? <button type="button" className="btn btn-text" onClick={() => go(at + 1)}>Bỏ qua câu này</button> : null}
        {result && at === lines.length - 1 ? <button type="button" className="btn btn-text" onClick={() => go(0)}>Làm lại từ đầu</button> : null}
      </div>
    </form>
  );
}
