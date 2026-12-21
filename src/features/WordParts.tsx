/**
 * Các khối dùng chung cho mọi trang một từ: từ soạn sâu (/vocabulary/get) và từ theo chủ đề.
 * Hai loại dữ liệu khác nhau nhưng người học gặp cùng một cách trình bày.
 */
import { Link } from "react-router-dom";
import { Pause, Play, Repeat2 } from "lucide-react";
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
export function DeviceGroup({ texts, tag }: { texts: string[]; tag: string }) {
  const p = usePlayer();
  const on = p.tag === tag && (p.status === "playing" || p.status === "waiting");
  const echo = `${tag}~echo`;
  const echoOn = p.tag === echo && (p.status === "playing" || p.status === "waiting");
  if (texts.length < 2) return null;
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

/** Họ từ thu gọn, mở ra khi cần. */
export function Family({ items }: { items: { en: string; vi?: string }[] }) {
  if (!items.length) return null;
  return (
    <details className="group mt-8 border-y border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
        <span className="text-xl">Cùng họ từ <span className="font-normal text-soft">({items.length})</span></span>
        <span aria-hidden className="text-soft transition-transform group-open:rotate-90">›</span>
      </summary>
      <ul className="rows pb-2">{items.map((f) => <li key={f.en} className="py-2"><En className="font-semibold">{f.en}</En>{f.vi ? <span className="block text-soft">{f.vi}</span> : null}</li>)}</ul>
    </details>
  );
}
