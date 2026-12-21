import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";
import type { Daily } from "@shared/schemas/daily";
import type { Credit } from "@/lib/cc";
import { useData } from "@/lib/data";
import { play, stop, usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { dayNumber } from "@/lib/progress";
import { Say } from "@/ui/kit";
import { PhotoCredit } from "@/ui/Credit";
import { En } from "@/ui/Lookup";
import { Wave } from "@/ui/Wave";

/** Mẩu của hôm nay. Bấm "Câu khác" thì nhảy sang mẩu kế tiếp, mai mở lại là mẩu mới. */
function useDaily<K extends keyof Daily>(kind: K): [Daily[K][number] | undefined, () => void] {
  const { data } = useData<Daily>("daily.json");
  const [more, setMore] = useState(0);
  const list = data?.[kind] as Daily[K][number][] | undefined;
  return [list?.length ? list[(dayNumber() * 5 + more) % list.length] : undefined, () => setMore(more + 1)];
}

export function Photo({ src, alt, className = "", credit, now = false }: { src: string; alt: string; className?: string; credit?: Credit; now?: boolean }) {
  return (
    <figure className={className}>
      <img src={src} alt={alt} loading={now ? "eager" : "lazy"} decoding="async" className="aspect-[3/2] w-full rounded-lg bg-sunken object-cover" />
      {credit ? <PhotoCredit credit={credit} /> : null}
    </figure>
  );
}

const Other = ({ onClick, children = "Câu khác" }: { onClick: () => void; children?: ReactNode }) => <button type="button" className="btn btn-text min-h-11 px-0" onClick={onClick}>{children}</button>;

/** Nghe một câu trước, tự đoán, rồi mới mở lời. wide: đặt sóng âm và lời cạnh nhau khi màn hình rộng. */
export function ListenOne({ wide = false }: { wide?: boolean }) {
  const [d, next] = useDaily("listen");
  const [open, setOpen] = useState("");
  const p = usePlayer();
  if (!d) return <div className="min-h-40" aria-hidden />;
  const tag = `one-${d.id}-${d.t[0]}`;
  const on = p.tag === tag && p.status !== "idle" && p.status !== "error";
  const at = on ? (p.time - d.t[0]) / (d.t[1] - d.t[0]) : 0;
  const shown = open === tag;
  return (
    <div className={wide ? "lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-12" : ""}>
      <div className="flex items-center gap-4">
        <button type="button" className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink" aria-label={on ? "Dừng" : "Nghe câu hôm nay"} onClick={() => (on ? stop() : void play(d.src, [d.t], { tag }))}>
          {on ? <Pause size={24} aria-hidden /> : <Play size={24} className="ml-0.5" aria-hidden />}
        </button>
        <Wave bars={d.wave} at={at} className="h-16 min-w-0 flex-1" />
      </div>
      <div>
        <div className={`mt-3 min-h-20 ${wide ? "lg:mt-0 lg:min-h-16" : ""}`} aria-live="polite">
          {shown ? <><p className="text-xl leading-snug"><En vi={d.vi}>{d.en}</En></p><p className="mt-1 text-soft">{d.vi}</p></> : <p className="text-soft">Nghe một câu, nói lại điều bạn nghe được, rồi mới mở lời.</p>}
        </div>
        <p className="flex flex-wrap gap-x-5">
          {shown ? <Link className="btn btn-text min-h-11 px-0" to={`/listening/${d.id}`}>Nghe cả bài</Link> : <button type="button" className="btn btn-text min-h-11 px-0" onClick={() => setOpen(tag)}>Hiện lời</button>}
          <Other onClick={() => { stop(); next(); }} />
        </p>
      </div>
    </div>
  );
}

/** Một nhận định, một đoạn ngắn: đúng hay sai. Trả lời xong thì chỗ quyết định được tô lên. */
export function JudgeOne() {
  const [d, next] = useDaily("read");
  const [pick, setPick] = useState<{ id: string; key: string } | null>(null);
  if (!d) return <div className="min-h-40" aria-hidden />;
  const mine = pick?.id === d.id ? pick.key : "";
  return (
    <div>
      <p className="text-[1.08rem] leading-relaxed"><En>{d.lead}</En>{mine ? <mark><En>{d.mark}</En></mark> : <En>{d.mark}</En>}</p>
      <p className="mt-3 border-l-[3px] border-accent pl-3 font-semibold"><En>{d.say}</En></p>
      <div className="mt-3 flex flex-wrap items-center gap-2" aria-live="polite">
        {mine ? (
          <p><strong className={mine === d.key ? "text-good" : "text-bad"}>{mine === d.key ? "Đúng" : "Chưa đúng"}: {d.key}.</strong> {d.why}</p>
        ) : ["TRUE", "FALSE"].map((k) => <button key={k} type="button" className="btn btn-line" onClick={() => setPick({ id: d.id, key: k })}>{k}</button>)}
      </div>
      {mine ? <p className="mt-1 flex flex-wrap gap-x-5"><Link className="btn btn-text min-h-11 px-0" to={`/reading/${d.id}`}>Đọc cả bài</Link><Other onClick={next}>Đoạn khác</Other></p> : null}
    </div>
  );
}

/** Một câu viết sai: tự sửa trong đầu rồi xem bút đỏ. */
export function FixOne() {
  const [d, next] = useDaily("fix");
  const [open, setOpen] = useState("");
  if (!d) return <div className="min-h-40" aria-hidden />;
  const shown = open === d.no;
  return (
    <div>
      <p className="en text-xl leading-snug" lang="en" aria-live="polite">
        {shown ? d.ok.map(([t, s], i) => (s === "same" ? `${t} ` : s === "out" ? <span key={i}><del className="text-bad decoration-2">{t}</del> </span> : <span key={i}><ins className="text-bad no-underline">{t}</ins> </span>)) : d.no}
      </p>
      <p className="mt-2 text-soft">{shown ? d.why : `Câu này có lỗi. Ý muốn nói: ${d.vi}`}</p>
      <p className="flex flex-wrap gap-x-5">{shown ? <Other onClick={next} /> : <button type="button" className="btn btn-text min-h-11 px-0" onClick={() => setOpen(d.no)}>Xem bút đỏ</button>}</p>
    </div>
  );
}

/** Thẻ đề Part 2 của hôm nay. */
export function CueOne() {
  const [d, next] = useDaily("speak");
  if (!d) return <div className="min-h-40" aria-hidden />;
  return (
    <div>
      <p className="en text-xl font-semibold leading-snug" lang="en"><En>{d.en}</En></p>
      <p className="en mt-2 text-soft" lang="en">You should say:</p>
      <ul className="dots en mt-1 space-y-0.5" lang="en">{d.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
      <p className="mt-1 flex flex-wrap gap-x-5"><Link className="btn btn-text min-h-11 px-0" to={`/speaking/${d.id}`}>Nói thử 2 phút</Link><Other onClick={next}>Đề khác</Other></p>
    </div>
  );
}

/** Một từ có ảnh thật. `wide`: chữ bên trái, ảnh bên phải, cho khung rộng. */
export function WordOne({ wide = false }: { wide?: boolean }) {
  const [prefs] = usePrefs();
  const [d, next] = useDaily("word");
  const grid = `grid gap-y-3 sm:gap-x-7 ${wide ? "sm:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[minmax(0,1fr)_21rem]" : "sm:grid-cols-2 lg:grid-cols-1"}`;
  // Giữ sẵn chỗ đúng bằng nội dung thật, để phần bên dưới không bị đẩy xuống khi tải xong.
  if (!d) return <div className={grid} aria-hidden><div className="min-h-60" /><div className={`order-first sm:order-none ${wide ? "" : "lg:order-first"}`}><div className="skeleton aspect-[3/2] rounded-lg" /><div className="h-12" /></div></div>;
  const to = `/vocabulary/chu-de/${d.topic}/${d.id}`;
  return (
    <div className={grid}>
      <div>
        <p className="flex items-center gap-1.5"><Link to={to} className={`headword hover:text-[var(--sk)] ${wide ? "text-[2.6rem] sm:text-[3.4rem]" : "text-[2.1rem]"}`} lang="en">{d.w}</Link><Say text={d.w} size="sm" /></p>
        <p className="mt-1 text-soft">/{prefs.accent === "uk" ? d.uk : d.us}/</p>
        <p className="text-[1.08rem] font-semibold">{d.vi}</p>
        <p className="mt-2 text-[1.08rem] leading-snug"><En vi={d.exVi}>{d.en}</En></p>
        <p className="flex flex-wrap gap-x-5"><Link className="btn btn-text min-h-11 px-0" to={to}>Học từ này</Link><Other onClick={next}>Từ khác</Other></p>
      </div>
      <Photo src={d.photo} alt={d.alt} credit={d.credit} now={wide} className={`order-first sm:order-none ${wide ? "" : "lg:order-first"}`} />
    </div>
  );
}

/** Bốn từ có ảnh, mỗi ngày bốn từ khác. Chạm vào ảnh để mở trang của từ. */
export function PhotoWords() {
  const { data } = useData<Daily>("daily.json");
  const all = data?.word ?? [];
  if (all.length < 5) return data ? null : <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4 lg:gap-x-6" aria-hidden>{[0, 1, 2, 3].map((i) => <div key={i} className="pb-32"><div className="skeleton aspect-[3/2] rounded-lg" /></div>)}</div>;
  const from = dayNumber() * 5 + 1;
  return (
    <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4 lg:gap-x-6">
      {[0, 1, 2, 3].map((i) => all[(from + i) % all.length]!).map((d) => (
        <li key={d.id}>
          <Link to={`/vocabulary/chu-de/${d.topic}/${d.id}`} className="group block" aria-label={`${d.w}: ${d.vi}`}>
            <img src={d.photo} alt="" loading="lazy" decoding="async" className="aspect-[3/2] w-full rounded-lg bg-sunken object-cover" />
            <span className="headword mt-2.5 block text-[1.45rem] group-hover:text-[var(--sk)]" lang="en">{d.w}</span>
            <span className="mt-1 line-clamp-2 block text-soft">{d.vi}</span>
          </Link>
          {d.credit ? <PhotoCredit credit={d.credit} className="line-clamp-1" /> : null}
        </li>
      ))}
    </ul>
  );
}
