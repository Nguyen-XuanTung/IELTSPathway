import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { diffWords } from "@shared/domain/answers";
import type { GrammarFig } from "@shared/schemas/learn";
import { stripVietnameseDiacritics } from "@shared/utils/vietnameseSearch";
import { useData } from "@/lib/data";
import { rememberVisit, useProgress, useProgressMap } from "@/lib/progress";
import { useRecord } from "@/lib/store";
import { AutosaveText, Back, Head, LoadProblem, Page, Say, useTitle } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import { GrammarFigure } from "@/ui/Figure";
import { Block, Row } from "@/ui/list";
import { LanguageHints } from "./Hints";
import { Mcqs, type Mcq } from "./practice/Mcqs";

interface Item {
  id: string;
  title: string;
  group: string;
  hook: string;
  keys: string;
}
interface Pair {
  en: string;
  vi: string;
}
interface Lesson {
  id: string;
  title: string;
  group: string;
  hook: string;
  figs?: GrammarFig[];
  rules: { form: string; ex: Pair[] }[];
  vs: string[];
  say: Pair[];
  write: Pair[];
  detail: string;
  traps: string[];
  examples: { ok: string; no: string; why: string; vi: string; soft?: boolean }[];
  quiz: Mcq[];
  fixes: { no: string; ok: string; why: string; vi: string }[];
  drills: { vi: string; en: string; more: string[]; note: string }[];
  own: { task: string; en: string } | null;
}
const fold = (s: string) => stripVietnameseDiacritics(s).toLowerCase();

export function Grammar() {
  const index = useData<{ groups: { id: string; name: string }[]; items: Item[] }>("grammar/index.json");
  const [q, setQ] = useState("");
  const done = useProgressMap();
  const hit = (i: Item) => fold(q).split(/\s+/).every((w) => fold(`${i.title} ${i.hook} ${i.keys}`).includes(w));
  const d = index.data;
  const list = d?.items.filter(hit) ?? [];
  return (
    <Page wide>
      <Head title="Ngữ pháp">Tra khi cần, không phải học theo thứ tự. Mỗi mục trả lời: dùng để làm gì, viết thế nào, hay sai ở đâu.</Head>
      <input type="search" className="field max-w-xl text-lg" aria-label="Tìm mục ngữ pháp" placeholder="Tìm: mạo từ, câu bị động, used to…" value={q} onChange={(e) => setQ(e.target.value)} />
      {!d ? <LoadProblem state={index} /> : list.length === 0 ? <p className="mt-6 text-soft">Không có mục nào khớp với “{q}”.</p> : (
        <div className="mt-8 gap-x-14 lg:columns-2">
          {d.groups.filter((g) => list.some((i) => i.group === g.id)).map((g) => (
            <section key={g.id} aria-labelledby={`g-${g.id}`} className="mb-10 break-inside-avoid">
              <h2 id={`g-${g.id}`} className="text-xl">{g.name}</h2>
              <ul className="rows mt-1">{list.filter((i) => i.group === g.id).map((i) => <Row key={i.id} to={`/grammar/${i.id}`} title={i.title} side={done.has(`grammar/${i.id}`) ? <span className="text-good">Đã xem</span> : null} />)}</ul>
            </section>
          ))}
        </div>
      )}
      <p className="mt-2"><Link className="link" to="/bai-tap/grammar">Làm bài tập ngữ pháp tổng hợp</Link></p>
    </Page>
  );
}

export function GrammarPage() {
  const { id = "" } = useParams();
  const state = useData<Lesson>(`grammar/${id}.json`);
  if (!state.data) return <Page><Back to="/grammar">Ngữ pháp</Back><LoadProblem state={state} /></Page>;
  return <LessonView key={id} g={state.data} />;
}

function LessonView({ g }: { g: Lesson }) {
  const [, setProgress] = useProgress(`grammar/${g.id}`);
  useTitle(g.title);
  useEffect(() => {
    rememberVisit({ to: `/grammar/${g.id}`, title: g.title, kind: "ngữ pháp" });
    setProgress({});
  }, [g.id, g.title, setProgress]);
  const [mine, setMine] = useRecord<{ text: string }>("draft", `grammar/${g.id}`);
  const text = mine?.text ?? "";
  return (
    <Page>
      <Back to="/grammar">Ngữ pháp</Back>
      <h1 className="text-3xl md:text-4xl">{g.title}</h1>
      <p className="mt-3 text-lg">{g.hook}</p>
      {g.figs?.length ? <div className="mt-6 space-y-8 rounded-xl border border-line px-4 py-5 sm:px-6">{g.figs.map((f, i) => <GrammarFigure key={i} fig={f} />)}</div> : null}

      {g.rules.length ? (
        <Block id="rules" title="Cách dùng" className="mt-8">
          <ul className="space-y-5">
            {g.rules.map((r) => (
              <li key={r.form}>
                <p className="font-semibold">{r.form}</p>
                {r.ex.map((x) => <div key={x.en} className="mt-1 flex items-start gap-1"><span className="-ml-2 -mt-1.5"><Say text={x.en} size="sm" /></span><p className="text-lg"><En vi={x.vi}>{x.en}</En><span className="block text-base text-soft">{x.vi}</span></p></div>)}
              </li>
            ))}
          </ul>
        </Block>
      ) : null}
      {g.vs.length ? <Block id="vs" title="Khác gì với cách nói gần giống" className="mt-9"><ul className="space-y-2.5">{g.vs.map((v) => <li key={v}>{v}</li>)}</ul></Block> : null}

      <Block id="ok" title="Đúng và sai" className="mt-9">
        <ul className="space-y-6">
          {g.examples.map((e) => (
            <li key={e.ok}>
              {e.soft
                ? <p className="text-lg"><span className="mr-2 text-sm font-semibold text-soft">Chưa hay</span><span className="en text-soft" lang="en">{e.no}</span></p>
                : <p className="en text-lg text-bad" lang="en"><span className="sr-only">Sai: </span><del>{e.no}</del></p>}
              <p className="flex items-start gap-1 text-lg"><span className="sr-only">{e.soft ? "Tốt hơn: " : "Đúng: "}</span><En className="font-semibold" vi={e.vi}>{e.ok}</En><span className="-mt-1.5"><Say text={e.ok} size="sm" /></span></p>
              {e.vi ? <p className="text-soft">{e.vi}</p> : null}
              <p className="mt-1">{e.why}</p>
            </li>
          ))}
        </ul>
      </Block>
      {g.traps.length ? <Block id="traps" title="Người Việt hay sai ở đâu" className="mt-9"><ul className="space-y-2.5">{g.traps.map((t) => <li key={t} className="flex gap-2.5"><span aria-hidden className="text-accent">•</span><span>{t}</span></li>)}</ul></Block> : null}
      {g.say.length || g.write.length ? (
        <div className="mt-9 grid gap-8 sm:grid-cols-2">
          {([["Khi nói", g.say], ["Khi viết", g.write]] as const).map(([name, items]) => items.length ? (
            <section key={name} aria-label={name}><h2 className="text-2xl">{name}</h2><ul className="mt-2 space-y-3">{items.map((x) => <li key={x.en}><p className="flex items-start gap-1 text-lg"><En vi={x.vi}>{x.en}</En><span className="-mt-1.5"><Say text={x.en} size="sm" /></span></p><p className="text-soft">{x.vi}</p></li>)}</ul></section>
          ) : null)}
        </div>
      ) : null}
      {g.detail ? <details className="mt-9 border-y border-line py-2"><summary className="min-h-11 content-center text-[1.08rem] font-semibold">Giải thích đầy đủ</summary><div className="space-y-3 pb-4 pt-1">{g.detail.split(/\n+/).map((p) => <p key={p}>{p}</p>)}</div></details> : null}

      {g.quiz.length ? <Block id="quiz" title="Thử ngay" className="mt-10"><Mcqs items={g.quiz} from={{ key: g.id, group: "Ngữ pháp", title: g.title, to: `/grammar/${g.id}` }} /></Block> : null}
      {g.drills.length ? <Block id="say" title="Nói câu này bằng tiếng Anh" className="mt-10"><ul className="space-y-6">{g.drills.map((d) => <Translate key={d.vi} d={d} />)}</ul></Block> : null}
      {g.own ? (
        <section className="mt-11 border-t-2 border-ink pt-5" aria-labelledby="own">
          <h2 id="own" className="text-2xl">Câu của bạn</h2>
          <p className="mb-2 mt-1">{g.own.task}</p>
          <AutosaveText label="Câu của bạn" rows={2} value={text} onSave={(t) => setMine({ text: t })} placeholder="Write your own sentence" />
          <div className="mt-3"><LanguageHints text={text} from={g.title} /></div>
          <details className="mt-2"><summary className="link min-h-11 content-center">Xem một câu tham khảo</summary><p className="text-lg"><En>{g.own.en}</En></p></details>
        </section>
      ) : null}
    </Page>
  );
}

function Translate({ d }: { d: Lesson["drills"][number] }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const all = [d.en, ...d.more];
  // So với câu gần nhất trong các đáp án chấp nhận được.
  const best = all.map((a) => ({ a, r: diffWords(text, a) })).sort((x, y) => y.r.right / y.r.total - x.r.right / x.r.total)[0]!;
  const same = open && text.trim() !== "" && best.r.right === best.r.total && best.r.tokens.length === best.r.total;
  return (
    <li>
      <p className="text-lg font-semibold">{d.vi}</p>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); setOpen(true); }}>
        <input className="field en flex-1" lang="en" autoComplete="off" spellCheck={false} aria-label={`Tiếng Anh của câu: ${d.vi}`} placeholder="Nói thành tiếng, rồi gõ lại" value={text} onChange={(e) => { setText(e.target.value); setOpen(false); }} />
        <button type="submit" className="btn btn-line">Xem</button>
      </form>
      {open ? (
        <div className="mt-2" role="status">
          {same ? <p className="font-semibold text-good">Giống câu tham khảo.</p> : text.trim() ? <p className="text-soft">Câu của bạn khác câu tham khảo. Khác không có nghĩa là sai, hãy so từng chỗ.</p> : null}
          <p className="flex items-start gap-1 text-lg"><En className="font-semibold" vi={d.vi}>{same ? best.a : d.en}</En><span className="-mt-1.5"><Say text={d.en} size="sm" /></span></p>
          {d.more.length ? <p className="text-soft">Cũng được: <span className="en" lang="en">{d.more.join(" / ")}</span></p> : null}
          {d.note ? <p className="mt-1">{d.note}</p> : null}
        </div>
      ) : null}
    </li>
  );
}
