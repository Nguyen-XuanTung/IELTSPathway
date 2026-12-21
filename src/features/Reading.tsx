import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Check } from "lucide-react";
import { LEVEL_NAME, type PassageSummary, type QType } from "@shared/schemas/practice";
import { QTYPES } from "@shared/domain/qtypes";
import { topicName } from "@shared/domain/topics";
import { useAttempts, type Attempt } from "@/lib/attempts";
import { useData } from "@/lib/data";
import { Back, Head, LoadProblem, Missing, Page, Tabs } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import { QGlyph } from "@/ui/Glyph";
import { Long, Pick, Row } from "@/ui/list";
import { JudgeOne } from "./Openers";

export const READING_TABS = [
  { to: "/reading", label: "Theo dạng câu hỏi", end: true },
  { to: "/reading/bai", label: "Bài đọc" },
  { to: "/reading/ky-nang", label: "Kỹ năng đọc" },
];

export interface Guide {
  ask: string;
  steps: string[];
  traps: string[];
  example?: { text: string; q: string; a: string; why: string };
}

export const lastOf = (attempts: { value: Attempt }[], ref: string): Attempt | undefined => attempts.find((a) => a.value.ref === ref)?.value;

export function Done({ a }: { a: Attempt | undefined }) {
  return a?.total ? <span className="inline-flex items-center gap-1 font-semibold text-good"><Check size={15} aria-hidden /> {a.right}/{a.total}</span> : null;
}

export function Reading() {
  const index = useData<PassageSummary[]>("reading/index.json");
  return (
    <Page wide>
      <Head title="Reading" />
      <Tabs items={READING_TABS} />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        {!index.data ? <LoadProblem state={index} /> : <TypeList skill="reading" counts={countTypes(index.data)} unit="bài" />}
        <section aria-labelledby="try" className="border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <h2 id="try" className="mb-3 text-2xl">Thử một câu</h2>
          <JudgeOne />
        </section>
      </div>
      <p className="mt-8 text-soft">Muốn làm đủ ba bài, 40 câu trong 60 phút? <Link className="link" to="/tests">Vào phần thi thử</Link></p>
    </Page>
  );
}

export function countTypes(items: { types: QType[] }[]): Partial<Record<QType, number>> {
  const n: Partial<Record<QType, number>> = {};
  for (const i of items) for (const t of i.types) n[t] = (n[t] ?? 0) + 1;
  return n;
}

const GROUPS: [string, QType[]][] = [
  ["Chọn đáp án", ["tfng", "ynng", "multiple_choice", "matching_headings", "matching_information", "matching_features", "matching_sentence_endings", "matching", "map_labelling"]],
  ["Điền từ", ["form_completion", "note_completion", "sentence_completion", "summary_completion", "table_completion", "flow_chart_completion", "diagram_label_completion", "short_answer"]],
];

/** Số câu đã làm và tỉ lệ đúng theo dạng, cộng từ lịch sử làm bài. */
function useTypeRecord(skill: Attempt["skill"]): Record<string, { seen: number; wrong: number }> {
  const out: Record<string, { seen: number; wrong: number }> = {};
  for (const { value: a } of useAttempts()) {
    if (a.skill !== skill) continue;
    for (const [t, n] of Object.entries(a.seen ?? {})) {
      const r = (out[t] ??= { seen: 0, wrong: 0 });
      r.seen += n;
      r.wrong += a.wrong?.[t] ?? 0;
    }
  }
  return out;
}

export function TypeList({ skill, counts, unit }: { skill: "reading" | "listening"; counts: Partial<Record<QType, number>>; unit: string }) {
  const record = useTypeRecord(skill);
  return (
    <div className="grid content-start gap-x-10 gap-y-9 sm:grid-cols-2">
      {GROUPS.map(([name, types]) => (
        <section key={name} aria-label={name}>
          <h2 className="text-2xl">{name}</h2>
          <ul className="rows mt-1">
            {types.filter((t) => counts[t]).map((t) => {
              const r = record[t];
              return <Row key={t} pic={<QGlyph type={t} />} to={`/${skill}/dang/${t}`} title={QTYPES[t].en} sub={QTYPES[t].vi} side={r && r.seen >= 4 ? `đúng ${Math.round((1 - r.wrong / r.seen) * 100)}%` : `${counts[t]} ${unit}`} />;
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function GuideView({ g }: { g: Guide }) {
  return (
    <>
      <p className="max-w-2xl text-lg">{g.ask}</p>
      <div className="mt-7 grid gap-x-12 gap-y-7 md:grid-cols-2">
        <section aria-labelledby="steps">
          <h2 id="steps" className="text-xl">Cách làm</h2>
          <ol className="mt-2 space-y-2.5">{g.steps.map((s, i) => <li key={s} className="flex gap-3"><span className="font-semibold text-accent">{i + 1}</span><span>{s}</span></li>)}</ol>
        </section>
        <section aria-labelledby="traps">
          <h2 id="traps" className="text-xl">Chỗ hay mất điểm</h2>
          <ul className="mt-2 space-y-2.5">{g.traps.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      </div>
      {g.example ? (
        <section aria-labelledby="ex" className="mt-9 rounded-2xl bg-surface p-5 shadow-lift sm:p-6">
          <h2 id="ex" className="text-xl">Thử giải một câu</h2>
          <p className="mt-3 text-lg leading-relaxed"><En>{g.example.text}</En></p>
          <p className="mt-3"><span className="font-semibold">Câu hỏi: </span><En>{g.example.q}</En></p>
          <details className="mt-3">
            <summary className="link inline-block min-h-11 content-center font-semibold">Xem đáp án và cách nghĩ</summary>
            <p className="mt-1"><strong className="en" lang="en">{g.example.a}.</strong> {g.example.why}</p>
          </details>
        </section>
      ) : null}
    </>
  );
}

export function ReadingType() {
  const { type = "" } = useParams();
  const info = QTYPES[type as QType];
  const guides = useData<Record<string, Guide>>("reading/guides.json");
  const index = useData<PassageSummary[]>("reading/index.json");
  const attempts = useAttempts();
  if (!info) return <Page><Back to="/reading">Reading</Back><Missing /></Page>;
  const g = guides.data?.[type];
  const list = (index.data ?? []).filter((p) => p.types.includes(type as QType)).sort((a, b) => a.level - b.level);
  return (
    <Page>
      <Back to="/reading">Các dạng câu hỏi</Back>
      <div className="float-right ml-4 hidden origin-top-right scale-[2] pl-2 sm:block"><QGlyph type={type as QType} /></div>
      <Head title={info.en}>{info.vi}</Head>
      {!guides.data ? <LoadProblem state={guides} /> : g ? <GuideView g={g} /> : null}
      <section aria-labelledby="do" className="mt-10">
        <h2 id="do" className="text-2xl">Luyện dạng này, từ dễ đến khó</h2>
        <p className="mt-1 text-soft">Mỗi bài chỉ hiện các câu thuộc dạng này. Muốn làm cả bài thì mở từ mục Bài đọc.</p>
        {!index.data ? <LoadProblem state={index} /> : (
          <Long items={list} step={12}>
            {(p) => <Row key={p.id} to={`/reading/${p.id}?dang=${type}`} en title={p.title} sub={p.vi} side={<>{LEVEL_NAME[p.level]}<br /><Done a={lastOf(attempts, `${p.id}~${type}`)} /></>} />}
          </Long>
        )}
      </section>
    </Page>
  );
}

export function Passages() {
  const index = useData<PassageSummary[]>("reading/index.json");
  const attempts = useAttempts();
  const [q, setQ] = useSearchParams();
  const topic = q.get("chu-de") ?? "";
  const level = q.get("do-kho") ?? "";
  const set = (k: string, v: string) => setQ((old) => { if (v) old.set(k, v); else old.delete(k); return old; }, { replace: true });
  const all = (index.data ?? []).filter((p) => !p.id.startsWith("unseen"));
  const topics = [...new Set(all.map((p) => p.topic))].sort((a, b) => topicName(a).localeCompare(topicName(b), "vi"));
  const list = all.filter((p) => (!topic || p.topic === topic) && (!level || p.level === Number(level)));
  return (
    <Page wide>
      <Head title="Reading" />
      <Tabs items={READING_TABS} />
      {!index.data ? <LoadProblem state={index} /> : (
        <>
          <div className="mb-2 flex gap-2">
            <Pick label="Chủ đề" value={topic} onChange={(v) => set("chu-de", v)} options={[["", "Mọi chủ đề"], ...topics.map((t): [string, string] => [t, topicName(t)])]} />
            <Pick label="Độ khó" value={level} onChange={(v) => set("do-kho", v)} options={[["", "Mọi độ khó"], ...Object.entries(LEVEL_NAME)]} />
          </div>
          <Long key={topic + level} items={list} step={20}>
            {(p) => <Row key={p.id} to={`/reading/${p.id}`} en title={p.title} sub={p.vi} side={<>{LEVEL_NAME[p.level]}<br /><Done a={lastOf(attempts, p.id)} /></>} />}
          </Long>
          <p className="mt-8 text-sm text-soft">Bài đọc do dự án tự soạn theo dạng IELTS Academic. Độ khó so giữa các bài với nhau, tính theo độ dài câu và tỉ lệ từ ngoài 2.800 từ thông dụng. Đây không phải band IELTS.</p>
        </>
      )}
    </Page>
  );
}

interface Skill {
  id: string;
  title: string;
  how: string;
  trap: string;
  items: { text: string; ask: string; options: string[]; accepted: string[]; why: string }[];
}

export function ReadingSkills() {
  const state = useData<Skill[]>("reading/skills.json");
  const [open, setOpen] = useState("");
  return (
    <Page wide>
      <Head title="Reading" />
      <Tabs items={READING_TABS} />
      <div className="max-w-3xl">
        <p className="mb-2 text-soft">Mười kỹ năng nhỏ đứng sau mọi dạng câu hỏi. Mở một mục, đọc cách làm rồi thử ngay trên đoạn ngắn.</p>
        {!state.data ? <LoadProblem state={state} /> : (
          <ul className="rows">
            {state.data.map((s) => (
              <li key={s.id}>
                <button type="button" aria-expanded={open === s.id} className="row-link w-full text-left" onClick={() => setOpen(open === s.id ? "" : s.id)}>
                  <span className="row-title flex-1 text-[1.08rem] font-semibold">{s.title}</span><span className="text-soft">{open === s.id ? "Đóng" : `${s.items.length} bài nhỏ`}</span>
                </button>
                {open === s.id ? (
                  <div className="pb-7">
                    <p className="text-lg">{s.how}</p>
                    <p className="mt-2"><strong>Hay sai:</strong> {s.trap}</p>
                    <ol className="mt-5 space-y-8">{s.items.map((i, k) => <SkillItem key={k} i={i} />)}</ol>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Page>
  );
}

function SkillItem({ i }: { i: Skill["items"][number] }) {
  const [given, setGiven] = useState("");
  const [done, setDone] = useState(false);
  const right = i.accepted.some((a) => a.trim().toLowerCase() === given.trim().toLowerCase());
  return (
    <li className="border-l-4 border-line pl-4">
      <p className="text-lg leading-relaxed"><En>{i.text}</En></p>
      <p className="mt-3 font-semibold">{i.ask}</p>
      {i.options.length ? (
        <div className="mt-2 space-y-2">
          {i.options.map((o) => (
            <button key={o} type="button" disabled={done} onClick={() => { setGiven(o); setDone(true); }} className={`block min-h-11 w-full rounded-lg border-[1.5px] px-3.5 py-2 text-left ${done && i.accepted.includes(o) ? "border-good bg-good-soft" : done && given === o ? "border-bad bg-bad-soft" : "border-line bg-surface hover:border-accent"}`}>{o}</button>
          ))}
        </div>
      ) : (
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (given.trim()) setDone(true); }}>
          <input className="field en flex-1" lang="en" aria-label="Câu trả lời" value={given} disabled={done} onChange={(e) => setGiven(e.target.value)} />
          <button type="submit" className="btn btn-line" disabled={!given.trim() || done}>Kiểm tra</button>
        </form>
      )}
      {done ? <p className="mt-2.5" role="status"><strong className={right ? "text-good" : "text-bad"}>{right ? "Đúng." : `Chưa đúng. Đáp án: ${i.accepted[0]}.`}</strong> {i.why}</p> : null}
    </li>
  );
}
