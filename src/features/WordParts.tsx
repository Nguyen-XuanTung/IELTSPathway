/**
 * Các khối dùng chung cho mọi trang một từ: từ soạn sâu (/vocabulary/get) và từ theo chủ đề.
 * Hai loại dữ liệu khác nhau nhưng người học gặp cùng một cách trình bày.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Pause, Play, Repeat2 } from "lucide-react";
import type { Credit } from "@/lib/cc";
import { PhotoCredit } from "@/ui/Credit";
import { findTarget } from "@shared/domain/morph";
import type { Cue } from "@shared/schemas/learn";
import { useData } from "@/lib/data";
import { speakAll, stop, usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { Say } from "@/ui/kit";
import { En, useLookup } from "@/ui/Lookup";

/** Tô đậm từ đang học trong câu ví dụ, vẫn chạm được từng chữ để tra. */
export function Highlighted({ en, target, vi, src, t }: { en: string; target: string; vi: string; src?: string; t?: Cue }) {
  const open = useLookup();
  const r = findTarget(en, target);
  if (!r) return <En vi={vi} src={src} t={t}>{en}</En>;
  return (
    <>
      <En vi={vi}>{en.slice(0, r[0])}</En>
      <button type="button" lang="en" className="en mark font-semibold" onClick={(e) => open({ word: en.slice(...r).split(" ")[0]!, el: e.currentTarget })}>{en.slice(...r)}</button>
      <En vi={vi}>{en.slice(r[1])}</En>
    </>
  );
}

/** Từ viết giống nhau mà đọc khác theo từ loại, như record hay graduate. */
export function PronByPos({ pron }: { pron?: [label: string, us: string, uk: string][] }) {
  const [prefs] = usePrefs();
  if (!pron?.length) return null;
  return (
    <div className="mt-3 rounded-lg bg-sunken px-4 py-3">
      <p className="font-semibold">Đọc khác nhau theo từ loại</p>
      <ul className="mt-1 space-y-0.5">
        {pron.map(([label, us, uk]) => <li key={label}><span className="text-soft">{label}:</span> <span className="whitespace-nowrap">/{prefs.accent === "uk" ? uk : us}/</span></li>)}
      </ul>
      <p className="mt-1 text-sm text-soft">Giọng máy của thiết bị có thể đọc sai từ loại. Nghe các câu mẫu bên dưới để biết cách đọc trong câu.</p>
    </div>
  );
}

/** Nghe lần lượt cả nhóm câu bằng giọng thiết bị, hoặc nghe rồi ngừng để nói theo. */
export function DeviceGroup({ texts, tag, compact = false }: { texts: string[]; tag: string; compact?: boolean }) {
  const p = usePlayer();
  const on = p.tag === tag && (p.status === "playing" || p.status === "waiting");
  const echo = `${tag}~echo`;
  const echoOn = p.tag === echo && (p.status === "playing" || p.status === "waiting");
  if (texts.length < 2) return null;
  if (compact) {
    return <button type="button" className="inline-flex size-10 items-center justify-center rounded-full text-accent hover:bg-accent-soft" aria-label={on ? "Dừng" : "Nghe cả nhóm câu"} onClick={() => (on ? stop() : speakAll(texts, tag))}>{on ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      <button type="button" className="btn btn-text" onClick={() => (on ? stop() : speakAll(texts, tag))}>{on ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />} {on ? "Dừng" : "Nghe cả nhóm"}</button>
      <button type="button" className="btn btn-text" onClick={() => (echoOn ? stop() : speakAll(texts, echo, 1.5))}>{echoOn ? <Pause size={17} aria-hidden /> : <Repeat2 size={17} aria-hidden />} {echoOn ? (p.status === "waiting" ? "Đến lượt bạn nói" : "Dừng") : "Nghe và nhại"}</button>
    </div>
  );
}

export interface Found {
  en: string;
  vi: string;
  from: string;
  to: string;
}

/** Câu thật trong các bài khác của trang có dùng từ này. Dựng sẵn ở scripts/lib/examples.ts. */
export function useFound(file: string, id: string): Found[] {
  const state = useData<Record<string, Found[]>>(`vocab/ex/${file}.json`);
  return state.data?.[id] ?? [];
}

export function MoreExamples({ items, target }: { items: Found[]; target: string }) {
  if (!items.length) return null;
  return (
    <section className="mt-9" aria-labelledby="found">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="found" className="text-2xl">Gặp ở bài khác trên trang</h2>
        <DeviceGroup texts={items.map((e) => e.en)} tag={`found:${target}`} />
      </div>
      <p className="mt-1 text-soft">Câu thật trong bài đọc, bài nghe, bài mẫu Writing và Speaking. Xếp từ ngắn đến dài.</p>
      <ul className="mt-3 space-y-4">
        {items.map((e) => (
          <li key={e.en} className="flex items-start gap-1">
            <span className="-ml-2 -mt-1.5"><Say text={e.en} size="sm" /></span>
            <div className="min-w-0">
              <p className="text-lg leading-snug"><Highlighted en={e.en} target={target} vi={e.vi} /></p>
              <p className="text-soft">{e.vi}</p>
              <Link to={e.to} className="text-sm text-soft underline decoration-line underline-offset-4 hover:text-accent">{e.from}</Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface FamilyItem {
  en: string;
  pos?: string;
  vi?: string;
  ipa?: string;
  /** Trang riêng của từ này nếu có. */
  to?: string;
}

/** Họ từ: mỗi từ có từ loại, nghĩa, phiên âm nếu có, và dẫn sang trang riêng. Mở sẵn khi ngắn. */
export function Family({ items }: { items: FamilyItem[] }) {
  if (!items.length) return null;
  return (
    <details className="group mt-9 border-y border-line" open={items.length <= 6}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
        <span className="text-xl">Cùng họ từ <span className="font-normal text-soft">({items.length})</span></span>
        <span aria-hidden className="text-soft transition-transform group-open:rotate-90">›</span>
      </summary>
      <ul className="grid gap-x-8 pb-3 sm:grid-cols-2">
        {items.map((f) => (
          <li key={`${f.en}-${f.pos ?? ""}`} className="border-t border-line py-2.5">
            <p className="flex flex-wrap items-baseline gap-x-2">
              {f.to ? <Link to={f.to} className="en text-lg font-semibold text-[var(--sk,var(--accent))] underline decoration-1 underline-offset-4 hover:decoration-2" lang="en">{f.en}</Link> : <En className="text-lg font-semibold">{f.en}</En>}
              {f.pos ? <span className="text-sm italic text-soft">{f.pos}</span> : null}
              {f.ipa ? <span className="text-sm text-soft">/{f.ipa}/</span> : null}
            </p>
            {f.vi ? <p className="text-soft">{f.vi}</p> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Cụm đi kèm: tô đậm phần đi cùng, từ đang học để nhạt, nhìn là thấy khuôn. */
export function Collocations({ title, items, target, id, wide }: { title: string; items: { en: string; vi?: string }[]; target: string; id: string; /** Đứng một mình thì xếp hai cột. */ wide?: boolean }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-xl">{title}</h2>
      <ul className={`mt-1 ${wide ? "grid gap-x-10 sm:grid-cols-2" : ""}`}>
        {items.map((c) => {
          const r = findTarget(c.en, target);
          return (
            <li key={c.en} className="flex items-center justify-between gap-3 border-b border-line py-1.5">
              <span className="min-w-0">
                <span className="en text-[1.08rem]" lang="en">{r ? <><b>{c.en.slice(0, r[0])}</b><span className="text-soft">{c.en.slice(...r)}</span><b>{c.en.slice(r[1])}</b></> : <b>{c.en}</b>}</span>
                {c.vi ? <span className="block text-soft">{c.vi}</span> : null}
              </span>
              <Say text={c.en.replace(/\s*\(.*\)$/, "")} size="sm" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Cặp dễ lẫn: đặt hai từ cạnh nhau, ghi chỗ khác. */
export function Contrast({ word, vi, items, title = "Phân biệt với" }: { word: string; vi: string; items: { en: string; vi: string }[]; title?: string }) {
  if (!items.length) return null;
  return (
    <section className="mt-9" aria-labelledby="contrast">
      <h2 id="contrast" className="text-xl">{title}</h2>
      <ul className="mt-2 space-y-3">
        {items.map((n) => (
          <li key={n.en} className="grid overflow-hidden rounded-lg border border-line sm:grid-cols-2">
            <div className="bg-surface px-4 py-3"><p className="en font-semibold" lang="en">{word}</p><p className="text-soft">{vi}</p></div>
            <div className="border-t border-line bg-sunken px-4 py-3 sm:border-l sm:border-t-0"><En className="font-semibold">{n.en}</En><p className="text-soft">{n.vi}</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Đầu trang một từ, dùng chung cho từ soạn sâu và từ theo chủ đề: từ in to, từ loại và phiên âm, nghĩa chính ngay bên dưới,
 * ảnh đặt cạnh. Cuộn qua rồi thì một thanh mảnh giữ lại từ, nút nghe và nút lưu.
 */
export function WordHead({ word, kicker, pos, ipa, vi, note, photo, actions }: {
  word: string;
  kicker?: ReactNode;
  pos: ReactNode;
  ipa: { label: string; text: string; say: ReactNode }[];
  vi: string;
  note?: ReactNode;
  photo?: { src: string; alt: string; credit: Credit };
  actions: (compact: boolean) => ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setPast(!!e && !e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-56px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <header ref={ref} className={`grid gap-x-9 gap-y-5 ${photo ? "sm:grid-cols-[minmax(0,1fr)_15rem]" : ""}`}>
        <div className="min-w-0">
          {kicker ? <p className="kicker">{kicker}</p> : null}
          <h1 className="headword mt-3 text-[2.75rem] sm:text-[3.5rem]" lang="en">{word}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-0.5">
            <span className="italic text-soft">{pos}</span>
            {ipa.map((i) => <span key={i.label} className="inline-flex items-center whitespace-nowrap"><span className="mr-1.5 text-sm font-semibold text-soft">{i.label}</span>/{i.text}/{i.say}</span>)}
          </p>
          <p className="mt-4 text-[1.5rem] font-semibold leading-snug sm:text-[1.7rem]">{vi}</p>
          {note}
          <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1">{actions(false)}</div>
        </div>
        {photo ? (
          <figure className="sm:mt-9">
            <img src={photo.src} alt={photo.alt} width={640} height={427} loading="lazy" decoding="async" className="aspect-[3/2] w-full rounded-lg bg-sunken object-cover" />
            <PhotoCredit credit={photo.credit} />
          </figure>
        ) : null}
      </header>
      {past ? (
        <div className="rise fixed inset-x-0 top-14 z-20 border-b border-line bg-page shadow-[0_6px_16px_-14px_rgb(0_0_0/0.5)]">
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-1 sm:px-6">
            <span className="headword truncate text-xl" lang="en">{word}</span>
            <span className="hidden min-w-0 truncate text-soft sm:inline">{vi}</span>
            <div className="ml-auto flex shrink-0 items-center gap-1">{actions(true)}</div>
          </div>
        </div>
      ) : null}
    </>
  );
}
