import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { Task1VisualSpec } from "@shared/schemas/content";
import type { ListeningSummary, TestSummary } from "@shared/schemas/practice";
import { countIeltsWords } from "@shared/utils/text";
import { hms, saveAttempt, useAttempts, useClock } from "@/lib/attempts";
import { useData } from "@/lib/data";
import { speakWithDevice } from "@/lib/player";
import { useRecord } from "@/lib/store";
import { AutosaveText, Back, Head, LoadProblem, Missing, Page, Say, Tabs, useTitle } from "@/ui/kit";
import { TaskVisual } from "@/ui/Chart";
import { Block, Row } from "@/ui/list";
import { Recorder } from "@/ui/Recorder";
import { SHORT_TEST, testNote } from "./Listening";
import { Done, lastOf } from "./Reading";
import { Talk, type Question } from "./Speaking";

const TABS = [
  { to: "/tests", label: "Chọn đề", end: true },
  { to: "/tests/dinh-dang", label: "Bài thi gồm những gì" },
  { to: "/tests/ket-qua", label: "Kết quả" },
];
const WRITING_SETS = 12;
const SPEAKING_SETS = 20;

export function Tests() {
  const reading = useData<TestSummary[]>("reading/tests.json");
  const listening = useData<TestSummary[]>("listening/tests.json");
  const parts = useData<ListeningSummary[]>("listening/index.json");
  const attempts = useAttempts();
  const [all, setAll] = useState(false);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, listening.data, reading.data]);
  const tests = [...(reading.data ?? [])].sort((a, b) => Number(!!b.heldOut) - Number(!!a.heldOut));
  return (
    <Page wide>
      <Head title="Thi thử">Reading, Writing và Speaking đi đúng thứ tự và thời gian của bài thi. Listening hiện chỉ có đề rút gọn. Đề tự soạn, không phải đề chính thức của IELTS.</Head>
      <Tabs items={TABS} />
      <div className="grid gap-x-14 gap-y-10 md:grid-cols-2">
        <section aria-labelledby="listening">
          <h2 id="listening" className="scroll-mt-24 text-xl">Listening rút gọn, khoảng 20 phút</h2>
          <p className="mt-1 text-soft">{SHORT_TEST}</p>
          {!listening.data ? <LoadProblem state={listening} /> : <ul className="rows mt-1">{listening.data.map((t) => <Row key={t.id} to={`/tests/listening/${t.id}`} title={t.title} sub={testNote(t, parts.data)} side={<Done a={lastOf(attempts, t.id)} />} />)}</ul>}
        </section>
        <section aria-labelledby="reading">
          <h2 id="reading" className="scroll-mt-24 text-xl">Reading Academic, 40 câu, 60 phút</h2>
          {!reading.data ? <LoadProblem state={reading} /> : (
            <>
              <ul className="rows mt-1">{tests.slice(0, all ? undefined : 6).map((t) => <Row key={t.id} to={`/tests/reading/${t.id}`} title={t.heldOut ? "Đề chưa dùng ở phần luyện" : t.title} sub={t.heldOut ? "Ba bài không có trong kho luyện, hợp để đo sức thật" : null} side={<Done a={lastOf(attempts, t.id)} />} />)}</ul>
              {all ? null : <button type="button" className="btn btn-line mt-4" onClick={() => setAll(true)}>Xem cả {tests.length} đề</button>}
            </>
          )}
        </section>
        <section aria-labelledby="writing">
          <h2 id="writing" className="scroll-mt-24 text-xl">Writing Academic, 60 phút</h2>
          <p className="mt-1 text-soft">Một đề Task 1 và một đề Task 2 chưa có ở phần luyện.</p>
          <Numbers n={WRITING_SETS} to="/tests/writing" done={(i) => attempts.some((a) => a.value.ref === `writing-${i}`)} />
        </section>
        <section aria-labelledby="speaking">
          <h2 id="speaking" className="scroll-mt-24 text-xl">Speaking, 11 đến 14 phút</h2>
          <p className="mt-1 text-soft">Giọng máy đóng vai người hỏi. Bạn trả lời, ghi âm và tự nghe lại.</p>
          <Numbers n={SPEAKING_SETS} to="/tests/speaking" done={(i) => attempts.some((a) => a.value.ref === `speaking-${i}`)} />
        </section>
      </div>
    </Page>
  );
}

function Numbers({ n, to, done }: { n: number; to: string; done: (i: number) => boolean }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {Array.from({ length: n }, (_, i) => i + 1).map((i) => <li key={i}><Link to={`${to}/${i}`} aria-label={`Đề ${i}${done(i) ? ", đã làm" : ""}`} className={`inline-flex size-12 items-center justify-center rounded-lg border-[1.5px] font-semibold hover:border-accent ${done(i) ? "border-good bg-good-soft text-good" : "border-line bg-surface"}`}>{i}</Link></li>)}
    </ul>
  );
}

/* ------------------------------ Kết quả ------------------------------ */

const SKILL = { reading: "Reading", listening: "Listening", writing: "Writing", speaking: "Speaking" } as const;

export function Results() {
  const attempts = useAttempts();
  return (
    <Page wide>
      <Head title="Thi thử" />
      <Tabs items={TABS} />
      {attempts.length === 0 ? <p className="text-lg">Chưa có lần làm bài nào. Kết quả luyện và thi thử sẽ nằm ở đây.</p> : (
        <ul className="rows max-w-3xl">
          {attempts.slice(0, 200).map(({ id, value: a }) => (
            <Row key={id} to={a.to} title={a.title} sub={`${SKILL[a.skill]}, ${a.mode === "test" ? "thi thử" : "luyện"}, ${new Date(a.at).toLocaleDateString("vi-VN")}`} side={a.total ? <strong className="text-ink">{a.right}/{a.total}{a.band ? <span className="block font-normal text-soft">khoảng {a.band.toFixed(1)}</span> : null}</strong> : null} />
          ))}
        </ul>
      )}
    </Page>
  );
}

/* ------------------------------ Thi Writing ------------------------------ */

interface Fresh {
  t1: { id: string; prompt: string; promptVi: string; visual: Task1VisualSpec; focus: string }[];
  t2: { id: string; prompt: string; promptVi: string; focus: string }[];
}

export function WritingTest() {
  const { n = "1" } = useParams();
  const state = useData<Fresh>("writing/fresh.json");
  const i = Number(n) - 1;
  if (!state.data) return <Page><Back to="/tests">Thi thử</Back><LoadProblem state={state} /></Page>;
  const t1 = state.data.t1[i];
  const t2 = state.data.t2[i];
  if (!t1 || !t2) return <Page><Back to="/tests">Thi thử</Back><Missing /></Page>;
  return <WritingSit key={n} n={Number(n)} t1={t1} t2={t2} />;
}

function WritingSit({ n, t1, t2 }: { n: number; t1: Fresh["t1"][number]; t2: Fresh["t2"][number] }) {
  const ref1 = `writing-${n}`;
  const [d, setD] = useRecord<{ a: string; b: string; secs: number; state: "new" | "on" | "done" }>("draft", `exam/${ref1}`);
  const cur = d ?? { a: "", b: "", secs: 0, state: "new" as const };
  const latest = useRef(cur);
  latest.current = cur;
  const put = (p: Partial<typeof cur>) => {
    latest.current = { ...latest.current, ...p };
    setD(latest.current);
  };
  const on = cur.state === "on";
  const secs = useClock(on, cur.secs, (s) => put({ secs: s }), true);
  const left = 3600 - secs;
  const [task, setTask] = useState<1 | 2>(1);
  const title = `Đề Writing ${n}`;
  useTitle(title);
  const finish = () => {
    const { a, b } = latest.current;
    if (a.trim() || b.trim()) saveAttempt({ skill: "writing", ref: ref1, title, to: `/tests/writing/${n}`, mode: "test", secs, text: `TASK 1\n${a || "(bỏ trống)"}\n\nTASK 2\n${b || "(bỏ trống)"}` });
    put({ state: "done", secs });
    window.scrollTo({ top: 0 });
  };
  const end = useRef(finish);
  end.current = finish;
  useEffect(() => {
    if (on && left <= 0) end.current();
  }, [on, left]);
  const [w1, w2] = [countIeltsWords(cur.a), countIeltsWords(cur.b)];

  if (cur.state === "new") {
    return (
      <Page>
        <Back to="/tests">Thi thử</Back>
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-3 text-lg">Hai bài trong 60 phút, bạn tự chia thời gian. Nên dành khoảng 20 phút cho Task 1 và 40 phút cho Task 2, vì Task 2 tính điểm gấp đôi.</p>
        <ul className="mt-3 space-y-1.5"><li>Task 1: ít nhất 150 từ.</li><li>Task 2: ít nhất 250 từ.</li><li>Đồng hồ chạy liên tục. Bài viết tự lưu.</li></ul>
        <button type="button" className="btn btn-main mt-6 text-lg" onClick={() => put({ state: "on", secs: 0 })}>Bắt đầu viết</button>
      </Page>
    );
  }
  if (cur.state === "done") {
    return (
      <Page>
        <Back to="/tests">Thi thử</Back>
        <h1 className="text-3xl">{title}: đã nộp</h1>
        {w1 + w2 === 0 ? <p className="mt-2 text-lg">Bạn chưa viết gì nên không có gì để xem lại.</p> : (
          <>
            <p className="mt-2 text-lg">Task 1: {w1} từ{w1 < 150 ? ", còn thiếu so với mức 150" : ""}. Task 2: {w2} từ{w2 < 250 ? ", còn thiếu so với mức 250" : ""}. Thời gian {hms(cur.secs)}.</p>
            <p className="mt-2 text-soft">Ứng dụng không chấm band cho bài viết. Hãy tự soát theo bốn tiêu chí dưới đây, hoặc nhờ thầy cô và bạn bè đọc giúp.</p>
          </>
        )}
        <Block id="t1" title="Task 1 cần có" className="mt-8"><p>{t1.focus}</p>{cur.a ? <p className="en mt-3 whitespace-pre-wrap border-l-4 border-line pl-4 text-lg" lang="en">{cur.a}</p> : null}</Block>
        {t2.focus || cur.b ? <Block id="t2" title="Task 2" className="mt-8">{t2.focus ? <p>{t2.focus}</p> : null}{cur.b ? <p className="en mt-3 whitespace-pre-wrap border-l-4 border-line pl-4 text-lg" lang="en">{cur.b}</p> : null}</Block> : null}
        <Block id="cr" title="Bốn tiêu chí chấm" className="mt-8"><Criteria skill="writing" /></Block>
        <button type="button" className="btn btn-line mt-8" onClick={() => confirm("Làm lại từ đầu? Bài vừa nộp vẫn còn trong Bài của tôi.") && put({ a: "", b: "", secs: 0, state: "new" })}>Làm lại đề này</button>
      </Page>
    );
  }
  return (
    <main id="main" className="work lg:grid lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-2">
      <div className="sticky top-14 z-20 flex items-center gap-2 border-b border-line bg-page px-4 py-2 lg:static lg:col-span-2 lg:px-6">
        {([1, 2] as const).map((x) => <button key={x} type="button" aria-pressed={task === x} onClick={() => { setTask(x); window.scrollTo({ top: 0 }); }} className={`btn px-3 ${task === x ? "bg-accent-soft text-accent" : "text-soft"}`}>Task {x} <span className="font-normal">({x === 1 ? w1 : w2} từ)</span></button>)}
        <span className={`ml-auto font-semibold tabular-nums ${left < 300 ? "text-bad" : "text-soft"}`} aria-label="Thời gian còn lại">{hms(Math.max(0, left))}</span>
        <button type="button" className="btn btn-main" onClick={() => confirm("Nộp cả hai bài?") && finish()}>Nộp bài</button>
      </div>
      <div className="px-4 py-6 sm:px-8 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-line">
        <div className="mx-auto max-w-2xl"><p className="en text-lg leading-relaxed" lang="en">{task === 1 ? t1.prompt : t2.prompt}</p><p className="en mt-3 text-soft" lang="en">{task === 1 ? "Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words." : "Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words."}</p>{task === 1 ? <TaskVisual spec={t1.visual} /> : null}</div>
      </div>
      <div className="px-4 py-6 pb-28 sm:px-8 lg:min-h-0 lg:overflow-y-auto"><div className="mx-auto max-w-2xl">
        <AutosaveText key={task} label={`Bài viết Task ${task}`} rows={18} value={task === 1 ? cur.a : cur.b} onSave={(t) => put(task === 1 ? { a: t } : { b: t })} placeholder="Write your answer here" />
        <p className="mt-1.5 text-soft">{task === 1 ? w1 : w2} từ, cần ít nhất {task === 1 ? 150 : 250}</p>
      </div></div>
    </main>
  );
}

/* ------------------------------ Thi Speaking ------------------------------ */

interface SpeakIndex {
  p1: { id: string; topic: string; n: number }[];
  p2: { id: string; title: string; cat: string; topic: string }[];
  p3: { topic: string; n: number }[];
}
/** Chủ đề Part 3 gần với từng loại đề Part 2, để phần thảo luận nối tiếp tự nhiên. */
const NEAR: Record<string, string[]> = { person: ["family", "education", "work_and_employment"], place: ["tourism", "urbanisation", "environment"], object: ["technology", "consumerism", "shopping"], event: ["traditions", "culture", "festivals"], experience: ["tourism", "education", "mental_health"], activity: ["sports", "hobbies", "health"], skill: ["education", "work_and_employment", "technology"], memory: ["children", "family", "history"], book_film: ["media", "books", "art"], decision: ["money", "work_and_employment", "education"], challenge: ["mental_health", "education", "work_and_employment"], other: ["social_media", "environment", "globalisation"] };
interface PackData {
  title: string;
  qs: Question[];
}
interface CueData {
  id: string;
  title: string;
  prompt: string;
  bullets: string[];
}

export function SpeakingTest() {
  const { n = "1" } = useParams();
  const no = Math.max(1, Math.min(SPEAKING_SETS, Number(n) || 1));
  const index = useData<SpeakIndex>("speaking/index.json");
  const d = index.data;
  const cue = d?.p2[(no * 7 - 7) % d.p2.length];
  const packs = d ? d.p1.filter((p) => p.n >= 4) : [];
  const a = packs[(no * 3) % Math.max(1, packs.length)];
  const b = packs[(no * 3 + 17) % Math.max(1, packs.length)];
  const topic = cue && d ? (NEAR[cue.cat] ?? []).filter((t) => d.p3.some((x) => x.topic === t))[no % 3] ?? d.p3[no % d.p3.length]!.topic : null;
  const p1a = useData<PackData>(a ? `speaking/${a.id}.json` : null);
  const p1b = useData<PackData>(b ? `speaking/${b.id}.json` : null);
  const p2 = useData<CueData>(cue ? `speaking/${cue.id}.json` : null);
  const p3 = useData<PackData>(topic ? `speaking/p3-${topic}.json` : null);
  const bad = [index, p1a, p1b, p2, p3].find((x) => x.error);
  if (!p1a.data || !p1b.data || !p2.data || !p3.data) return <Page><Back to="/tests">Thi thử</Back><LoadProblem state={bad ?? index} /></Page>;
  return <SpeakingSit key={no} n={no} part1={[...p1a.data.qs.slice(0, 4), ...p1b.data.qs.slice(0, 4)]} cue={p2.data} part3={p3.data.qs.slice(0, 5)} />;
}

function SpeakingSit({ n, part1, cue, part3 }: { n: number; part1: Question[]; cue: CueData; part3: Question[] }) {
  const [at, setAt] = useState(-1);
  const begun = useRef(0);
  const title = `Đề Speaking ${n}`;
  useTitle(title);
  const total = part1.length + 1 + part3.length;
  const q = at < 0 ? null : at < part1.length ? part1[at]! : at > part1.length ? part3[at - part1.length - 1] : null;
  const part = at < part1.length ? 1 : at === part1.length ? 2 : 3;
  const go = (i: number) => {
    setAt(i);
    window.scrollTo({ top: 0 });
    const next = i < part1.length ? part1[i] : i > part1.length ? part3[i - part1.length - 1] : undefined;
    if (next) speakWithDevice(next.q, `ask-${next.id}`);
    if (i === 0) begun.current = Date.now();
    if (i === total) saveAttempt({ skill: "speaking", ref: `speaking-${n}`, title, to: `/tests/speaking/${n}`, mode: "test", secs: Math.round((Date.now() - begun.current) / 1000) });
  };
  if (at < 0) {
    return (
      <Page>
        <Back to="/tests">Thi thử</Back>
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-3 text-lg">Part 1 có {part1.length} câu ngắn. Part 2 cho 1 phút chuẩn bị và tối đa 2 phút nói. Part 3 có {part3.length} câu thảo luận.</p>
        <p className="mt-2 text-soft">Trả lời thành tiếng như đang ngồi trước giám khảo. Ghi âm giúp bạn nghe lại chỗ ngập ngừng. Bản ghi chỉ nằm trên máy này.</p>
        <button type="button" className="btn btn-main mt-6 text-lg" onClick={() => go(0)}>Bắt đầu</button>
      </Page>
    );
  }
  if (at >= total) {
    return (
      <Page>
        <h1 className="text-3xl">Xong đề {n}</h1>
        <p className="mt-2 text-lg">Giờ nghe lại vài câu và tự soát theo bốn tiêu chí. Ứng dụng không chấm band cho phần nói.</p>
        <Block id="cr" title="Bốn tiêu chí chấm" className="mt-8"><Criteria skill="speaking" /></Block>
        <Block id="re" title="Nghe lại và xem câu tham khảo" className="mt-8">
          <ul className="rows">{[...part1, ...part3].map((x) => <li key={x.id} className="py-4"><p className="en font-semibold" lang="en">{x.q}</p><Recorder id={`exam-${x.id}`} /><details><summary className="link min-h-11 content-center">Câu trả lời tham khảo</summary><p className="en text-lg" lang="en">{x.model.map((m) => m.en).join(" ")}</p></details></li>)}</ul>
        </Block>
        <div className="mt-8 flex flex-wrap gap-2"><Link className="btn btn-main" to="/tests">Chọn đề khác</Link><button type="button" className="btn btn-line" onClick={() => setAt(-1)}>Làm lại</button></div>
      </Page>
    );
  }
  return (
    <Page>
      <p className="font-semibold text-soft">Part {part}{q ? `, câu ${part === 1 ? at + 1 : at - part1.length} trên ${part === 1 ? part1.length : part3.length}` : ""}</p>
      {q ? (
        <section key={q.id} className="mt-3">
          <div className="flex items-start gap-2"><span className="-ml-2 mt-1"><Say text={q.q} label="Nghe lại câu hỏi" /></span><h1 className="en text-3xl leading-snug" lang="en" style={{ fontFamily: "var(--font-en)", fontWeight: 600 }}>{q.q}</h1></div>
          <div className="mt-7"><Recorder id={`exam-${q.id}`} maxSeconds={part === 1 ? 45 : 90} /></div>
        </section>
      ) : (
        <section className="mt-3">
          <div className="rounded-2xl bg-surface p-5 shadow-lift sm:p-7"><h1 className="en text-2xl leading-snug" lang="en" style={{ fontFamily: "var(--font-en)", fontWeight: 600 }}>{cue.prompt}</h1><p className="en mt-3" lang="en">You should say:</p><ul className="dots en mt-1 space-y-1" lang="en">{cue.bullets.map((b) => <li key={b}>{b}</li>)}</ul></div>
          <Talk id={`exam-${cue.id}`} notes={<CueNotes />} />
        </section>
      )}
      <button type="button" className="btn btn-main mt-10" onClick={() => go(at + 1)}>{at + 1 === total ? "Kết thúc" : at + 1 === part1.length ? "Sang Part 2" : at === part1.length ? "Sang Part 3" : "Câu tiếp theo"}</button>
    </Page>
  );
}

function CueNotes() {
  const [t, setT] = useState("");
  return <textarea className="field" rows={4} aria-label="Ghi ý nhanh" placeholder="Ghi vài từ khóa trong 1 phút chuẩn bị" value={t} onChange={(e) => setT(e.target.value)} />;
}

/* ------------------------------ Định dạng bài thi ------------------------------ */

function Criteria({ skill }: { skill: "writing" | "speaking" }) {
  const items = skill === "writing"
    ? [["Task achievement / Task response", "Trả lời đúng và đủ điều đề hỏi. Task 1 có tổng quan và số liệu đúng, Task 2 có quan điểm rõ và ý được phát triển."], ["Coherence and cohesion", "Chia đoạn hợp lý, ý đi theo trình tự, từ nối vừa đủ."], ["Lexical resource", "Từ dùng đúng nghĩa, đúng kết hợp, ít lặp, ít sai chính tả."], ["Grammatical range and accuracy", "Có cả câu đơn và câu phức, lỗi không làm khó hiểu."]]
    : [["Fluency and coherence", "Nói liền mạch, không ngừng quá lâu để tìm từ, ý nối được với nhau."], ["Lexical resource", "Đủ từ để nói điều mình muốn, biết diễn đạt vòng khi thiếu từ."], ["Grammatical range and accuracy", "Có câu ngắn và câu dài, thì của động từ đúng."], ["Pronunciation", "Người nghe hiểu ngay, có nhấn giọng và ngắt hơi. Không bị trừ điểm vì có giọng Việt."]];
  return <dl className="space-y-3">{items.map(([k, v]) => <div key={k}><dt className="en font-semibold" lang="en">{k}</dt><dd>{v}</dd></div>)}</dl>;
}

const A = "https://ielts.org/take-a-test/test-types/ielts-academic-test";
const G = "https://ielts.org/take-a-test/test-types/ielts-general-training-test";

export function TestFormat() {
  const Src = ({ to, children }: { to: string; children: string }) => <a className="link" href={to} target="_blank" rel="noreferrer">{children}</a>;
  return (
    <Page>
      <Head title="Thi thử" />
      <Tabs items={TABS} />
      <p className="text-lg">IELTS có hai loại. <strong>Academic</strong> để học đại học và sau đại học, <strong>General Training</strong> để đi làm, học nghề hoặc định cư. Listening và Speaking giống nhau, Reading và Writing khác nhau. Trang này tóm tắt theo ielts.org, kiểm tra lại ngày 19/12/2026.</p>
      <Block id="l" title="Listening, khoảng 30 phút">
        <p>Bốn phần, mỗi phần 10 câu, chỉ nghe một lần. Câu hỏi đi theo thứ tự bài nghe. Part 1 là hội thoại đời thường, Part 2 một người nói về chuyện xã hội, Part 3 thảo luận về học tập, Part 4 là bài giảng. Có giọng Anh, Úc, New Zealand và Bắc Mỹ. Thi trên giấy có thêm 10 phút chép đáp án, thi trên máy có 2 phút soát lại.</p>
        <p className="mt-2">Đề nghe ở đây làm theo kiểu thi trên máy: đọc trước câu hỏi, nghe một lần, cuối đề có 2 phút soát. Mỗi phần dài khoảng 450 đến 630 từ, cả đề có 11 đến 13 phút lời thoại. Tính cả lúc đọc câu hỏi và soát lại thì mất chừng 20 phút, ngắn hơn đề thật vì ít quãng nghỉ và lời dẫn hơn. Đề thật còn có quãng nghỉ giữa phần để đọc nhóm câu tiếp theo, ở đây bạn đọc trước cả phần một lần. Giọng đọc là giọng tổng hợp Anh và Mỹ, chưa có giọng Úc.</p>
        <p className="mt-2 text-soft"><Src to={`${A}/ielts-academic-format-listening`}>Nguồn: định dạng Listening</Src></p>
      </Block>
      <Block id="r" title="Reading, 60 phút">
        <p><strong>Academic:</strong> ba bài dài, tổng 2.150 đến 2.750 từ, lấy từ sách báo. <strong>General Training:</strong> ba phần, gồm thông báo, tài liệu nơi làm việc và một bài dài. Cả hai đều 40 câu và không có thêm thời gian chép đáp án.</p>
        <p className="mt-2">Đề đọc ở đây theo dạng Academic. Mỗi đề dài khoảng 2.000 từ, hơi ngắn hơn đề thật, nên khi luyện hãy đặt mục tiêu xong sớm vài phút.</p>
        <p className="mt-2 text-soft"><Src to={`${A}/ielts-academic-format-reading`}>Nguồn: Reading Academic</Src>, <Src to={`${G}/ielts-general-training-format-reading`}>Reading General Training</Src></p>
      </Block>
      <Block id="w" title="Writing, 60 phút">
        <p><strong>Task 1 Academic</strong> mô tả biểu đồ, bảng, bản đồ hoặc quy trình. <strong>Task 1 General Training</strong> viết thư. Cả hai cần ít nhất 150 từ. <strong>Task 2</strong> viết luận ít nhất 250 từ và tính điểm gấp đôi Task 1.</p>
        <div className="mt-4"><Criteria skill="writing" /></div>
        <p className="mt-3 text-soft"><Src to={`${A}/ielts-academic-format-writing`}>Nguồn: Writing Academic</Src>, <Src to={`${G}/ielts-general-training-format-writing`}>Writing General Training</Src></p>
      </Block>
      <Block id="s" title="Speaking, 11 đến 14 phút">
        <p>Nói trực tiếp với giám khảo. Part 1 hỏi chuyện quen thuộc trong 4 đến 5 phút. Part 2 cho 1 phút chuẩn bị rồi nói tối đa 2 phút. Part 3 thảo luận sâu hơn trong 4 đến 5 phút.</p>
        <div className="mt-4"><Criteria skill="speaking" /></div>
        <p className="mt-3 text-soft"><Src to={`${A}/ielts-academic-format-speaking`}>Nguồn: định dạng Speaking</Src></p>
      </Block>
      <Block id="b" title="Số câu đúng và band" note="Đây là mốc trung bình do IELTS công bố, mỗi đề có thể chênh một hai câu. Dấu gạch là mức không được công bố.">
        <div className="overflow-x-auto">
          <table className="w-full max-w-xl text-left"><thead><tr className="border-b-2 border-ink">{["Band", "Listening", "Reading Academic", "Reading General"].map((h) => <th key={h} scope="col" className="py-2 pr-3">{h}</th>)}</tr></thead>
            <tbody>{[["4", "", "", "15"], ["5", "16", "15", "23"], ["6", "23", "23", "30"], ["7", "30", "30", "35"], ["8", "35", "35", ""]].map((r) => <tr key={r[0]} className="border-b border-line">{r.map((c, i) => i ? <td key={i} className="py-2 tabular-nums">{c ? `${c}/40` : "–"}</td> : <th key={i} scope="row" className="py-2">{c}</th>)}</tr>)}</tbody></table>
        </div>
        <p className="mt-3 text-soft"><Src to="https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail">Nguồn: cách tính điểm IELTS</Src></p>
      </Block>
    </Page>
  );
}
