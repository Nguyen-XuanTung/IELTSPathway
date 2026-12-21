import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Languages, Pause, Play, Timer } from "lucide-react";
import type { GuideItem, GuideSection } from "@shared/schemas/learn";
import { useData } from "@/lib/data";
import { rememberVisit } from "@/lib/progress";
import { speakAll, speakWithDevice, stop, usePlayer } from "@/lib/player";
import { useRecord } from "@/lib/store";
import { AutosaveText, Back, Head, LoadProblem, Page, Say, Tabs, useTitle } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import { Block, Fold, Long, Part, Pick, Row } from "@/ui/list";
import { CueOne } from "./Openers";
import { Recorder } from "@/ui/Recorder";
import { LanguageHints } from "./Hints";
import { Phrases, type PhraseItem } from "./practice/Phrases";

const TABS = [
  { to: "/speaking", label: "Luyện nói", end: true },
  { to: "/speaking/part-1", label: "Part 1" },
  { to: "/speaking/part-2", label: "Part 2" },
  { to: "/speaking/part-3", label: "Part 3" },
];

interface Index {
  p1: { id: string; topic: string; name: string; n: number }[];
  p2: { id: string; title: string; cat: string }[];
  p3: { topic: string; name: string; n: number }[];
}
interface Line2 {
  en: string;
  vi: string;
}
export interface Question {
  id: string;
  q: string;
  vi: string;
  follow?: string;
  how?: string;
  ideas: string[];
  model: Line2[];
  phrases: PhraseItem[];
}
interface Pack {
  id: string;
  part: 1 | 3;
  title: string;
  qs: Question[];
}
interface Cue {
  id: string;
  part: 2;
  title: string;
  prompt: string;
  promptVi: string;
  bullets: string[];
  bulletsVi: string[];
  notes: string[];
  how: string;
  reuse: string[];
  model: Line2[];
  phrases: PhraseItem[];
}

export function Speaking() {
  const index = useData<Index>("speaking/index.json");
  const d = index.data;
  return (
    <Page wide>
      <Head title="Speaking" />
      <Tabs items={TABS} />
      <section aria-labelledby="exam">
        <h2 id="exam" className="text-2xl">Luyện theo phần thi</h2>
        <ul className="mt-2 md:mt-4 md:grid md:grid-cols-3 md:gap-x-6">
            <Part n={1} to="/speaking/part-1" title="Chuyện quen thuộc" sub="Câu hỏi ngắn về bản thân, 4 đến 5 phút" side={d ? `${d.p1.reduce((a, x) => a + x.n, 0)} câu` : null} />
            <Part n={2} to="/speaking/part-2" title="Nói một mình" sub="1 phút chuẩn bị, nói tối đa 2 phút" side={d ? `${d.p2.length} đề` : null} />
            <Part n={3} to="/speaking/part-3" title="Thảo luận" sub="Câu hỏi sâu hơn về xã hội, 4 đến 5 phút" side={d ? `${d.p3.reduce((a, x) => a + x.n, 0)} câu` : null} />
        </ul>
      </section>
      <div className="mt-10 grid gap-x-12 gap-y-10 border-t border-line pt-8 md:grid-cols-2">
        <section aria-labelledby="try">
          <h2 id="try" className="text-2xl">Đề của hôm nay</h2>
          <div className="mt-3 rounded-lg bg-surface p-5 shadow-lift sm:p-6"><CueOne /></div>
        </section>
        <section aria-labelledby="skills">
          <h2 id="skills" className="text-2xl">Tập cho miệng quen</h2>
          <ul className="rows mt-1">
            <Row to="/speaking/mo-rong" title="Từ một câu thành câu trả lời" sub="Thêm dần lý do, ví dụ của mình, mặt khác" />
            <Row to="/speaking/cach-noi" title="Một ý, nhiều cách nói" sub="Thích, không thích, nêu ý kiến, còn tùy, đưa ví dụ" />
            <Row to="/speaking/phan-xa" title="Phản xạ" sub="Hiện một câu hỏi, vài giây nghĩ, rồi nói ngay" />
            <Row to="/speaking/nhai-cau" title="Nhại câu" sub="Nghe, ngắt hơi và nhấn giọng theo từng câu" />
            <Row to="/speaking/phat-am" title="Phát âm" sub="Những âm người Việt hay nuốt hoặc đọc lẫn" />
            <Row to="/speaking/go-bi" title="Khi bí từ hoặc chưa nghe rõ" sub="Câu nói thật để câu giờ, hỏi lại, sửa lời" />
            <Row to="/speaking/chuyen-cua-minh" title="Chuyện của mình" sub="Chuẩn bị vài câu chuyện thật, dùng lại cho nhiều đề Part 2" />
          </ul>
        </section>
      </div>
    </Page>
  );
}

const CATS: Record<string, string> = { person: "Người", people: "Người", place: "Nơi chốn", object: "Đồ vật", event: "Sự kiện", experience: "Trải nghiệm", activity: "Hoạt động", media: "Sách, phim, tin tức", abstract: "Ý tưởng và quyết định", skill: "Kỹ năng", habit: "Thói quen", memory: "Kỷ niệm", book_film: "Sách và phim", decision: "Quyết định", challenge: "Thử thách", other: "Đề khác" };

export function SpeakingPart({ part }: { part: 1 | 2 | 3 }) {
  const index = useData<Index>("speaking/index.json");
  const [q, setQ] = useSearchParams();
  const cat = q.get("loai") ?? "";
  const d = index.data;
  const about = { 1: "Trả lời thẳng câu hỏi, rồi thêm một lý do hoặc một chi tiết thật. Hai đến bốn câu là vừa.", 2: "Bạn có 1 phút ghi ý và nói tối đa 2 phút. Kể chuyện thật thì dễ nói dài hơn chuyện bịa.", 3: "Giám khảo hỏi về xã hội chứ không hỏi về bạn. Nêu ý, giải thích vì sao, cho ví dụ, rồi nhìn từ phía khác." }[part];
  return (
    <Page wide>
      <Head title="Speaking" />
      <Tabs items={TABS} />
      <p className="mb-3 max-w-2xl text-lg">{about}</p>
      {!d ? <LoadProblem state={index} /> : part === 2 ? (
        <>
          <div className="flex"><Pick label="Loại đề" value={cat} onChange={(v) => setQ(v ? { loai: v } : {}, { replace: true })} options={[["", "Mọi loại đề"], ...[...new Set(d.p2.map((x) => x.cat))].map((c): [string, string] => [c, CATS[c] ?? c])]} /></div>
          <Long key={cat} items={d.p2.filter((x) => !cat || x.cat === cat)} step={20}>{(x) => <Row key={x.id} to={`/speaking/${x.id}`} title={x.title} />}</Long>
        </>
      ) : (
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {(part === 1 ? d.p1.map((x) => ({ to: `/speaking/${x.id}`, name: x.name, n: x.n })) : d.p3.map((x) => ({ to: `/speaking/p3-${x.topic}`, name: x.name, n: x.n }))).map((x) => <Row key={x.to} line to={x.to} title={x.name} side={`${x.n} câu`} />)}
        </ul>
      )}
    </Page>
  );
}

export function SpeakingPage() {
  const { id = "" } = useParams();
  const state = useData<Pack | Cue>(`speaking/${id}.json`);
  const part = id.startsWith("sp1") ? 1 : id.startsWith("p3") ? 3 : 2;
  const title = state.data?.title;
  useTitle(title);
  useEffect(() => {
    if (title) rememberVisit({ to: `/speaking/${id}`, title, kind: `Speaking Part ${part}` });
  }, [id, title, part]);
  if (!state.data) return <Page><Back to={`/speaking/part-${part}`}>Speaking Part {part}</Back><LoadProblem state={state} /></Page>;
  if (state.data.part === 2) return <CueCard key={id} c={state.data} />;
  return <QuestionPack key={id} p={state.data} />;
}

function QuestionPack({ p }: { p: Pack }) {
  const [at, setAt] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const q = p.qs[at]!;
  const go = (n: number) => {
    setAt(n);
    top.current?.scrollIntoView({ block: "start" });
  };
  return (
    <Page>
      <Back to={`/speaking/part-${p.part}`}>Speaking Part {p.part}</Back>
      <h1 ref={top} className="kicker scroll-mt-20 font-sans">{p.title}</h1>
      <nav aria-label="Câu hỏi" className="mt-4 flex flex-wrap gap-1.5">
        {p.qs.map((x, i) => <button key={x.id} type="button" aria-label={`Câu ${i + 1}`} aria-current={i === at ? "true" : undefined} onClick={() => setAt(i)} className={`size-11 rounded-full border-[1.5px] font-semibold ${i === at ? "border-[var(--sk)] bg-[var(--sk)] text-page" : "border-line bg-surface text-soft hover:border-[var(--sk)] hover:text-ink"}`}>{i + 1}</button>)}
      </nav>
      <Ask key={q.id} q={q} part={p.part} from={p.title} link={`/speaking/${p.id}`} />
      <div className="mt-10 flex gap-2 border-t border-line pt-5">
        <button type="button" className="btn btn-line" disabled={at === 0} onClick={() => go(at - 1)}>Câu trước</button>
        <button type="button" className="btn btn-main" disabled={at === p.qs.length - 1} onClick={() => go(at + 1)}>Câu tiếp theo</button>
      </div>
    </Page>
  );
}

/** Một câu hỏi nói: tự trả lời trước, rồi mới xem gợi ý và câu trả lời tham khảo. */
function Ask({ q, part, from, link }: { q: Question; part: 1 | 3; from: string; link: string }) {
  const [note, setNote] = useRecord<{ text: string }>("draft", `say/${q.id}`);
  const text = note?.text ?? "";
  return (
    <article className="mt-7">
      <Prompt q={q.q} vi={q.vi} />
      <div className="mt-6"><Recorder id={`say-${q.id}`} maxSeconds={part === 1 ? 60 : 120} /></div>
      <div className="mt-7 border-b border-line">
        {q.how || q.ideas.length ? (
          <Fold title="Gợi ý cách trả lời">
            {q.how ? <p>{q.how}</p> : null}
            {q.ideas.length ? <><p className="mt-3 font-semibold">Vài hướng để nói</p><ul className="dots mt-1 space-y-1.5">{q.ideas.map((i) => <li key={i}>{i}</li>)}</ul></> : null}
          </Fold>
        ) : null}
        <Fold title="Một câu trả lời tham khảo">
          <Answer lines={q.model} tag={`ans-${q.id}`} />
          {q.follow ? <p className="mt-4"><span className="font-semibold">Có thể bị hỏi tiếp: </span><En>{q.follow}</En></p> : null}
        </Fold>
        <Fold title="Viết lại điều mình vừa nói">
          <p className="mb-2 text-soft">Nói trước, viết sau. Viết ra giúp bạn thấy chỗ mình còn lúng túng.</p>
          <AutosaveText label="Câu trả lời của bạn" rows={4} value={text} onSave={(t) => setNote({ text: t })} placeholder="Write what you said" />
          <div className="mt-3"><LanguageHints text={text} from={from} /></div>
        </Fold>
      </div>
      {q.phrases.length ? <Block id="phr" title="Cụm nên giữ lại" className="mt-9"><Phrases items={q.phrases} link={link} /></Block> : null}
    </article>
  );
}

/** Câu hỏi của giám khảo: to, nghe được, nghĩa tiếng Việt nằm dưới. */
function Prompt({ q, vi }: { q: string; vi: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="-ml-2 mt-1"><Say text={q} label="Nghe câu hỏi" /></span>
      <div><h2 className="text-[1.7rem] leading-[1.25] sm:text-[2rem]" lang="en" style={{ fontFamily: "var(--font-en)", fontWeight: 600 }}><En vi={vi}>{q}</En></h2><p className="mt-2 text-soft">{vi}</p></div>
    </div>
  );
}

/** Câu trả lời tham khảo chia theo câu, nghe từng câu hoặc nghe liền, câu đang đọc được tô nền. */
function Answer({ lines, tag }: { lines: Line2[]; tag: string }) {
  const [vi, setVi] = useState(false);
  const p = usePlayer();
  const on = p.tag === tag && p.status === "playing";
  return (
    <div>
      <div className="flex flex-wrap gap-x-2 gap-y-1">
        <button type="button" className="btn btn-line" onClick={() => (on ? stop() : speakAll(lines.map((l) => l.en), tag))}>{on ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />} {on ? "Dừng" : "Nghe cả câu trả lời"}</button>
        <button type="button" className="btn btn-text" aria-pressed={vi} onClick={() => setVi(!vi)}><Languages size={18} aria-hidden /> {vi ? "Ẩn bản dịch" : "Hiện bản dịch"}</button>
      </div>
      <ul className="mt-3 space-y-1">
        {lines.map((l, i) => <li key={l.en} className={`-mx-2 flex items-start gap-1 rounded-lg px-2 py-1.5 ${on && p.index === i ? "now" : ""}`}><span className="-ml-1 -mt-1"><Say text={l.en} size="sm" /></span><p className="text-[1.15rem] leading-relaxed"><En vi={l.vi}>{l.en}</En>{vi ? <span className="block text-base text-soft">{l.vi}</span> : null}</p></li>)}
      </ul>
      <p className="mt-3 text-sm text-soft">Đây là ý của người khác. Giữ lại cách diễn đạt bạn thích, thay bằng chuyện của chính bạn.</p>
    </div>
  );
}

/* ------------------------------ Part 2 ------------------------------ */

type Phase = "idle" | "prep" | "talk" | "over";

function CueCard({ c }: { c: Cue }) {
  const [notes, setNotes] = useRecord<{ text: string }>("draft", `cue/${c.id}`);
  const [vi, setVi] = useState(false);
  return (
    <Page>
      <Back to="/speaking/part-2">Speaking Part 2</Back>
      <section aria-label="Đề bài" className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
        <p className="kicker mb-3">Thẻ đề Part 2</p>
        <h1 className="text-[1.6rem] leading-snug sm:text-[1.9rem]" style={{ fontFamily: "var(--font-en)", fontWeight: 600 }}><En vi={c.promptVi}>{c.prompt}</En></h1>
        <p className="en mt-4 text-soft" lang="en">You should say:</p>
        <ul className="dots mt-1.5 space-y-1.5 text-lg">{c.bullets.map((b, i) => <li key={b}><En vi={c.bulletsVi[i] ?? ""}>{b}</En>{vi ? <span className="block text-soft">{c.bulletsVi[i]}</span> : null}</li>)}</ul>
        <div className="mt-3 flex items-center gap-2"><button type="button" className="btn btn-text -ml-2" aria-pressed={vi} onClick={() => setVi(!vi)}><Languages size={18} aria-hidden /> {vi ? "Ẩn bản dịch" : "Dịch đề"}</button></div>
        {vi ? <p className="text-soft">{c.promptVi}</p> : null}
      </section>
      <Talk id={c.id} notes={<AutosaveText label="Ghi ý nhanh" rows={4} english={false} value={notes?.text ?? ""} onSave={(t) => setNotes({ text: t })} placeholder="Ghi vài từ khóa, đừng viết cả câu" />} />
      <div className="mt-8 border-b border-line">
        <Fold title="Gợi ý cách kể">
          <p>{c.how}</p>
          <p className="mt-3 font-semibold">Ví dụ một bản ghi ý</p>
          <ul className="dots mt-1 space-y-1">{c.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          {c.reuse.length ? <><p className="mt-4 font-semibold">Câu chuyện này dùng lại được cho</p><ul className="dots mt-1 space-y-1.5">{c.reuse.map((n) => <li key={n}>{n}</li>)}</ul></> : null}
        </Fold>
        <Fold title="Một bài nói tham khảo"><Answer lines={c.model} tag={`ans-${c.id}`} /></Fold>
      </div>
      <Block id="phr" title="Cụm nên giữ lại" className="mt-9"><Phrases items={c.phrases} link={`/speaking/${c.id}`} /></Block>
    </Page>
  );
}

/** Chuẩn bị 1 phút, nói tối đa 2 phút như trong phòng thi. Có thể bỏ qua đồng hồ và tự ghi âm. */
export function Talk({ id, notes }: { id: string; notes: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState(60);
  useEffect(() => {
    if (phase !== "prep" && phase !== "talk") return;
    const end = Date.now() + (phase === "prep" ? 60 : 120) * 1000;
    setLeft(phase === "prep" ? 60 : 120);
    const t = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setPhase(phase === "prep" ? "talk" : "over");
    }, 250);
    return () => clearInterval(t);
  }, [phase]);
  return (
    <section aria-label="Tập nói" className="mt-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-64">
          {phase === "idle" ? <button type="button" className="btn btn-main text-lg" onClick={() => setPhase("prep")}><Timer size={19} aria-hidden /> Bắt đầu 1 phút chuẩn bị</button> : (
            <>
              <p role="status" className="font-head text-3xl font-extrabold tabular-nums">
                {phase === "prep" ? `Chuẩn bị: còn ${left} giây` : phase === "talk" ? `Nói: còn ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Hết 2 phút"}
              </p>
              <progress className="bar mt-2 block w-full max-w-sm" max={phase === "prep" ? 60 : 120} value={phase === "over" ? 120 : (phase === "prep" ? 60 : 120) - left} aria-label="Thời gian đã qua" />
              {phase === "prep" ? <button type="button" className="btn btn-text -ml-2 mt-1" onClick={() => setPhase("talk")}>Xong rồi, nói luôn</button> : null}
              {phase === "over" ? <button type="button" className="btn btn-text -ml-2 mt-1" onClick={() => setPhase("prep")}>Làm lại</button> : null}
            </>
          )}
        </div>
        <Recorder id={`cue-${id}`} maxSeconds={125} />
      </div>
      <div className="mt-4">{notes}</div>
    </section>
  );
}

/* ------------------------------ Phản xạ ------------------------------ */

export function Reflex() {
  const index = useData<Index>("speaking/index.json");
  const [part, setPart] = useState("1");
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6));
  const packs = useMemo(() => (index.data ? (part === "1" ? index.data.p1.map((x) => x.id) : index.data.p3.map((x) => `p3-${x.topic}`)) : []), [index.data, part]);
  const pack = useData<Pack>(packs.length ? `speaking/${packs[seed % packs.length]}.json` : null);
  const q = pack.data ? pack.data.qs[Math.floor(seed / 7) % pack.data.qs.length] : undefined;
  return (
    <Page>
      <Back to="/speaking">Speaking</Back>
      <Head title="Phản xạ">Đọc câu hỏi, nghĩ đúng năm giây rồi nói luôn. Nói sai cũng được, mục tiêu là không đứng hình.</Head>
      <div className="flex"><Pick label="Phần thi" value={part} onChange={setPart} options={[["1", "Câu hỏi Part 1"], ["3", "Câu hỏi Part 3"]]} /></div>
      {!q ? <LoadProblem state={pack.error ? pack : index} /> : <Flash key={q.id + seed} q={q} next={() => setSeed((seed * 31 + 17) % 1000003)} packId={pack.data!.id} />}
    </Page>
  );
}

function Flash({ q, next, packId }: { q: Question; next: () => void; packId: string }) {
  const [left, setLeft] = useState(5);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <section className="mt-8" aria-live="polite">
      <p className="en text-3xl leading-snug font-semibold sm:text-4xl" lang="en"><En vi={q.vi}>{q.q}</En></p>
      <p className="mt-4 text-2xl font-bold text-[var(--sk)]" style={{ fontFamily: "var(--font-head)", fontWeight: 800 }}>{left ? `Nghĩ: ${left}` : "Nói đi!"}</p>
      <div className="mt-5"><Recorder id="reflex" maxSeconds={60} /></div>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" onClick={next}>Câu khác</button>
        <button type="button" className="btn btn-line" onClick={() => setOpen(!open)}>{open ? "Ẩn câu tham khảo" : "Xem câu tham khảo"}</button>
      </div>
      {open ? <div className="mt-5"><p className="mb-2 text-soft">{q.vi}</p><Answer lines={q.model} tag="ans-flash" /><Link className="link" to={`/speaking/${packId}`}>Luyện kỹ chủ đề này</Link></div> : null}
    </section>
  );
}

/* ------------------------------ Nhại câu ------------------------------ */

interface Shadow {
  id: string;
  en: string;
  chunks: string;
  stress: string;
  tone: string;
  vi: string;
  level: string;
  topic: string;
}
const LEVELS: Record<string, string> = { foundation: "Câu ngắn", developing: "Câu vừa", independent: "Câu dài", advanced: "Câu khó" };

export function Shadowing() {
  const state = useData<Shadow[]>("speaking/shadowing.json");
  const [level = "foundation", setLevel] = useRecord<string>("pref", "shadow-level");
  const [pos = {}, setPos] = useRecord<Record<string, number>>("pref", "shadow-at");
  const list = (state.data ?? []).filter((s) => s.level === level);
  const at = Math.min(pos[level] ?? 0, Math.max(0, list.length - 1));
  const s = list[at];
  return (
    <Page>
      <Back to="/speaking">Speaking</Back>
      <Head title="Nhại câu">Nghe một câu, nói lại ngay theo đúng chỗ ngắt và chỗ nhấn. Ghi âm rồi so với câu gốc.</Head>
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <div className="flex"><Pick label="Độ dài câu" value={level} onChange={setLevel} options={[...new Set(state.data.map((x) => x.level))].map((l): [string, string] => [l, LEVELS[l] ?? l])} /></div>
          {s ? (
            <section className="mt-7" aria-label={`Câu ${at + 1}`}>
              <p className="text-2xl leading-relaxed">{s.chunks.split("|").map((c, i) => <span key={i}>{i ? <span aria-hidden className="mx-1.5 text-accent">/</span> : null}<En vi={s.vi}>{c.trim()}</En></span>)}</p>
              <p className="mt-2 text-soft">{s.vi}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Say text={s.en} /><button type="button" className="btn btn-text" onClick={() => speakWithDevice(s.chunks.replaceAll("|", ","), `slow-${s.id}`)}>Nghe theo từng cụm</button>
              </div>
              <div className="mt-3"><Recorder key={s.id} id="shadow" maxSeconds={40} /></div>
              <dl className="mt-6 space-y-3">
                <div><dt className="font-semibold">Nhấn và nối</dt><dd>{s.stress}</dd></div>
                <div><dt className="font-semibold">Lên xuống giọng</dt><dd>{s.tone}</dd></div>
              </dl>
              <div className="mt-8 flex items-center gap-2">
                <button type="button" className="btn btn-line" disabled={at === 0} onClick={() => setPos({ ...pos, [level]: at - 1 })}>Câu trước</button>
                <button type="button" className="btn btn-main" disabled={at >= list.length - 1} onClick={() => setPos({ ...pos, [level]: at + 1 })}>Câu tiếp theo</button>
                <span className="text-soft">{at + 1} trên {list.length}</span>
              </div>
            </section>
          ) : null}
        </>
      )}
    </Page>
  );
}

/* ------------------------------ Phát âm ------------------------------ */

interface Pron {
  id: string;
  title: string;
  why: string;
  habit: string;
  drills: { focus: string; ipa: string; contrast: string; tip: string; en: string; vi: string }[];
}

export function Pronunciation() {
  const state = useData<Pron[]>("speaking/pronunciation.json");
  const [open, setOpen] = useState("pron-01");
  return (
    <Page>
      <Back to="/speaking">Speaking</Back>
      <Head title="Phát âm">Không cần giọng bản xứ. Cần người nghe hiểu ngay lần đầu. Mười hai mục dưới đây là chỗ người Việt hay bị hiểu nhầm nhất.</Head>
      {!state.data ? <LoadProblem state={state} /> : (
        <ul className="rows">
          {state.data.map((p) => (
            <li key={p.id}>
              <button type="button" className="row-link w-full text-left" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? "" : p.id)}><span className="row-title flex-1 text-[1.08rem] font-semibold">{p.title}</span><span className="text-soft">{open === p.id ? "Đóng" : "Mở"}</span></button>
              {open === p.id ? (
                <div className="pb-7">
                  <p>{p.habit}</p>
                  <p className="mt-2 text-soft">{p.why}</p>
                  <ul className="mt-5 space-y-6">
                    {p.drills.map((d) => (
                      <li key={d.focus}>
                        <p className="flex flex-wrap items-center gap-x-2 text-xl"><span className="-ml-2"><Say text={d.focus} size="sm" /></span><strong className="en" lang="en">{d.focus}</strong> <span className="text-soft">{d.ipa}</span></p>
                        <p className="text-bad">Hay đọc thành: {d.contrast}</p>
                        <p className="mt-1">{d.tip}</p>
                        <div className="mt-2 flex items-start gap-1"><span className="-ml-2 -mt-1.5"><Say text={d.en} size="sm" /></span><p className="text-lg"><En vi={d.vi}>{d.en}</En><span className="block text-base text-soft">{d.vi}</span></p></div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5"><Recorder id={`pron-${p.id}`} maxSeconds={60} /></div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

/* ------------------------------ Gỡ bí ------------------------------ */

interface Rescue {
  id: string;
  titleVi: string;
  examinerRuleVi: string;
  whenNotToOveruseVi: string;
  phrases: { en: string; vi: string; contextVi: string; exampleEn: string; exampleVi: string }[];
}

export function RescueKit() {
  const state = useData<{ rescue: Rescue[] }>("speaking/frames.json");
  return (
    <Page>
      <Back to="/speaking">Speaking</Back>
      <Head title="Khi bí từ hoặc chưa nghe rõ">Người bản xứ cũng ngập ngừng và hỏi lại. Đọc to vài lần để lúc cần là bật ra được.</Head>
      {!state.data ? <LoadProblem state={state} /> : state.data.rescue.map((r) => (
        <Block key={r.id} id={r.id} title={r.titleVi} note={r.examinerRuleVi} className="mt-9">
          <ul className="rows">
            {r.phrases.map((p) => (
              <li key={p.en} className="flex items-start gap-1 py-3.5">
                <span className="-ml-2 -mt-1.5"><Say text={p.en} size="sm" /></span>
                <div><p className="text-lg font-semibold"><En vi={p.vi}>{p.en}</En></p><p className="text-soft">{p.vi}</p><p className="mt-1">{p.contextVi}</p><p className="mt-1"><span className="text-soft">Ví dụ: </span><En vi={p.exampleVi}>{p.exampleEn}</En></p></div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-soft">{r.whenNotToOveruseVi}</p>
        </Block>
      ))}
    </Page>
  );
}

/* ------------------------------ Chuyện của mình ------------------------------ */

interface Story {
  id: string;
  group: string;
  title: string;
  summary: string;
  words: Line2[];
  outline: string[];
}

export function MyStories() {
  const state = useData<Story[]>("speaking/stories.json");
  const groups = [...new Set((state.data ?? []).map((s) => s.group))];
  return (
    <Page>
      <Back to="/speaking">Speaking</Back>
      <Head title="Chuyện của mình">Chuẩn bị sẵn dăm câu chuyện có thật là đủ cho phần lớn đề Part 2. Chọn một mục, ghi lại chuyện của bạn bằng vài gạch đầu dòng, rồi tập kể.</Head>
      {!state.data ? <LoadProblem state={state} /> : groups.map((g, i) => (
        <Block key={g} id={`g${i}`} title={g} className="mt-9"><ul className="rows">{state.data!.filter((s) => s.group === g).map((s) => <StoryRow key={s.id} s={s} />)}</ul></Block>
      ))}
    </Page>
  );
}

function StoryRow({ s }: { s: Story }) {
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useRecord<{ text: string }>("draft", `story/${s.id}`);
  return (
    <li>
      <button type="button" className="row-link w-full text-left" aria-expanded={open} onClick={() => setOpen(!open)}><span className="flex-1"><span className="row-title block text-[1.08rem] font-semibold">{s.title}</span><span className="text-soft">{s.summary}</span></span>{mine?.text ? <span className="font-semibold text-good">Đã ghi</span> : null}</button>
      {open ? (
        <div className="pb-6">
          <p className="font-semibold">Từ dùng được</p>
          <p>{s.words.map((w, i) => <span key={w.en}>{i ? ", " : ""}<En className="font-semibold">{w.en}</En> <span className="text-soft">({w.vi})</span></span>)}</p>
          <p className="mb-2 mt-4 font-semibold">Chuyện của bạn</p>
          <AutosaveText label={`Ghi chú: ${s.title}`} rows={5} english={false} value={mine?.text ?? ""} onSave={(t) => setMine({ text: t })} placeholder={s.outline.map((o) => o.replace(/\{[^}]*\}/g, "…").split(":")[0]).join("\n")} />
          <div className="mt-4"><Recorder id={`story-${s.id}`} maxSeconds={125} /></div>
        </div>
      ) : null}
    </li>
  );
}

/* ------------------------------ Dựng câu trả lời ------------------------------ */

const cells = (it: GuideItem, k: string) => it.lines.filter((l) => l.k === k).map((l) => l.parts);

/** Từ một câu cụt, thêm dần từng lớp: lý do, ví dụ của mình, mặt khác. */
export function BuildAnswer() {
  const state = useData<GuideSection[]>("speaking/build.json");
  const [part, setPart] = useState<"1" | "3">("1");
  const [at, setAt] = useState(0);
  const sec = state.data?.find((s) => s.id === "xay");
  const items = sec?.items.filter((i) => i.head[1] === part) ?? [];
  const it = items[at] ?? items[0];
  return (
    <Page>
      <Back to="/speaking">Luyện nói</Back>
      <Head title="Từ một câu thành câu trả lời">{sec?.note}</Head>
      {!sec || !it ? <LoadProblem state={state} /> : (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Phần thi">
            {(["1", "3"] as const).map((p) => <button key={p} type="button" aria-pressed={part === p} onClick={() => { setPart(p); setAt(0); }} className={`min-h-11 font-semibold ${part === p ? "text-accent underline decoration-2 underline-offset-8" : "text-soft hover:text-ink"}`}>Part {p}</button>)}
          </div>
          <nav aria-label="Câu hỏi" className="mt-4 flex flex-wrap gap-1.5">
            {items.map((x, i) => <button key={x.head[0]} type="button" aria-current={x === it ? "true" : undefined} onClick={() => setAt(i)} className={`min-h-11 rounded-full border-[1.5px] px-4 text-[0.95rem] font-semibold ${x === it ? "border-[var(--sk)] bg-[var(--sk)] text-page" : "border-line bg-surface text-soft hover:border-[var(--sk)] hover:text-ink"}`}>{x.head[2]}</button>)}
          </nav>
          <Build key={it.head[0]} it={it} part={part} />
        </>
      )}
    </Page>
  );
}

function Build({ it, part }: { it: GuideItem; part: "1" | "3" }) {
  const [q = "", qVi = ""] = cells(it, "?")[0] ?? [];
  const [short = "", shortVi = ""] = cells(it, "x")[0] ?? [];
  const layers = cells(it, "+");
  const note = cells(it, "!")[0]?.[0];
  const [n, setN] = useState(1);
  const next = layers[n];
  return (
    <article className="mt-7">
      <Prompt q={q} vi={qVi} />
      <div className="mt-6 rounded-lg bg-sunken px-4 py-3">
        <p className="text-sm font-semibold text-soft">Câu trả lời cụt</p>
        <p className="en text-lg" lang="en">{short}</p>
        <p className="text-soft">{shortVi}</p>
        <p className="mt-1">Đúng, nhưng người nghe không biết thêm gì về bạn.</p>
      </div>
      <ol className="mt-6">
        {layers.map(([label = "", en = "", vi = ""], i) => {
          const on = i < n;
          return (
            <li key={en} className="relative flex gap-4 pb-5 last:pb-0">
              {i < layers.length - 1 ? <span aria-hidden className={`absolute top-8 bottom-0 left-[0.95rem] w-0.5 ${i < n - 1 ? "bg-[var(--sk)]" : "bg-line"}`} /> : null}
              <span aria-hidden className={`relative inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${on ? "border-[var(--sk)] bg-[var(--sk)] text-page" : "border-line bg-page text-soft"}`}>{i + 1}</span>
              <div className={`min-w-0 flex-1 pt-1 ${on ? "rise" : ""}`}>
                <p className={`text-sm font-bold ${on ? "text-[var(--sk)]" : "text-soft"}`}>{label}</p>
                {on ? (
                  <>
                    <p className="flex items-start gap-1 text-[1.15rem] leading-relaxed"><En vi={vi}>{en}</En><span className="-mt-1"><Say text={en} size="sm" /></span></p>
                    <p className="text-soft">{vi}</p>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-5 flex flex-wrap gap-2">
        {next ? <button type="button" className="btn btn-main" onClick={() => setN(n + 1)}>Thêm một ý: {next[0]?.toLowerCase()}</button> : null}
        {next ? <button type="button" className="btn btn-line" onClick={() => setN(layers.length)}>Hiện hết</button> : null}
        <button type="button" className="btn btn-line" onClick={() => speakWithDevice(layers.slice(0, n).map((l) => l[1]).join(" "), "build")}><Play size={17} aria-hidden /> {n === 1 ? "Nghe câu này" : `Nghe ${n} câu liền`}</button>
      </div>
      {!next && note ? <p className="mt-5">{note}</p> : null}
      <section aria-labelledby={`you-${it.head[0]}`} className="mt-9 border-t border-line pt-6">
        <h2 id={`you-${it.head[0]}`} className="text-2xl">Tới lượt bạn</h2>
        <p className="mt-1 text-soft">Trả lời cùng câu hỏi bằng chuyện của chính bạn, đi qua từng lớp như trên. Giữ cách nối câu, thay nội dung.</p>
        <div className="mt-4"><Recorder id={`build-${it.head[0]}`} maxSeconds={part === "1" ? 60 : 120} /></div>
      </section>
    </article>
  );
}

/** Một ý, nhiều cách nói: mỗi nhóm vài câu, có ghi sắc thái. */
export function Ways() {
  const state = useData<GuideSection[]>("speaking/build.json");
  const sec = state.data?.find((s) => s.id === "cach-noi");
  return (
    <Page>
      <Back to="/speaking">Luyện nói</Back>
      <Head title="Một ý, nhiều cách nói">{sec?.note}</Head>
      {!sec ? <LoadProblem state={state} /> : (
        <div className="grid gap-x-12 md:grid-cols-2">
          {sec.items.map((it, i) => (
            <Block key={it.head[0]} id={`w${i}`} title={it.head[0]} note={it.head[1]} className="mt-9">
              <ul className="space-y-3.5">
                {cells(it, "=").map(([en = "", vi = "", tone = ""]) => (
                  <li key={en} className="flex items-start gap-1">
                    <span className="-ml-2 -mt-1.5"><Say text={en} size="sm" /></span>
                    <div className="min-w-0"><p className="text-lg"><En vi={vi}>{en}</En></p><p className="text-soft">{vi} <span className="text-sm">· {tone}</span></p></div>
                  </li>
                ))}
              </ul>
            </Block>
          ))}
        </div>
      )}
    </Page>
  );
}
