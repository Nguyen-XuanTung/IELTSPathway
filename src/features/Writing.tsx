import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { countIeltsWords } from "@shared/utils/text";
import { topicName } from "@shared/domain/topics";
import { useAttempts } from "@/lib/attempts";
import { useData } from "@/lib/data";
import { useList, useRecord } from "@/lib/store";
import { AutosaveText, Back, Head, LoadProblem, Page, Say, Tabs } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import { TaskGlyph } from "@/ui/Glyph";
import { Block, Long, Pick, Row } from "@/ui/list";
import { FixOne } from "./Openers";
import { LanguageHints, type Mistake } from "./Hints";
import { T1_KINDS, T2_KINDS } from "./writingKinds";

export const WRITING_TABS = [
  { to: "/writing", label: "Luyện viết", end: true },
  { to: "/writing/task-1", label: "Đề Task 1" },
  { to: "/writing/task-2", label: "Đề Task 2" },
  { to: "/writing/bai-cua-toi", label: "Bài của tôi" },
];

interface WritingIndex {
  t1: { id: string; title: string; kind: string }[];
  t2: { id: string; title: string; kind: string; topic: string }[];
}

export function Writing() {
  const index = useData<WritingIndex>("writing/index.json");
  return (
    <Page wide>
      <Head title="Writing" />
      <Tabs items={WRITING_TABS} />
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
        <section aria-labelledby="exam">
          <h2 id="exam" className="text-2xl">Viết theo đề</h2>
          <ul className="rows mt-1">
            <Row pic={<TaskGlyph kind="chart" />} to="/writing/task-1" title="Task 1 Academic" sub="Mô tả biểu đồ, bảng, bản đồ, quy trình. Ít nhất 150 từ, khoảng 20 phút" side={index.data ? `${index.data.t1.length} đề` : null} />
            <Row pic={<TaskGlyph kind="essay" />} to="/writing/task-2" title="Task 2" sub="Viết luận. Ít nhất 250 từ, khoảng 40 phút, tính điểm gấp đôi Task 1" side={index.data ? `${index.data.t2.length} đề` : null} />
            <Row pic={<TaskGlyph kind="letter" />} to="/writing/thu" title="Task 1 General Training" sub="Viết thư thân mật, nửa trang trọng và trang trọng" side="6 đề" />
          </ul>
        </section>
        <section aria-labelledby="try" className="oly -mx-4 border-y border-line p-5 sm:mx-0 sm:rounded-xl sm:border sm:p-7">
          <h2 id="try" className="mb-2 text-2xl">Sửa thử một câu</h2>
          <FixOne />
        </section>
        <section aria-labelledby="parts" className="border-t border-line pt-8 md:col-span-2">
          <h2 id="parts" className="text-2xl">Tập từng phần của bài viết</h2>
          <ul className="mt-1 grid gap-x-12 md:grid-cols-2 [&>li]:border-b [&>li]:border-line">
            <Row to="/writing/y-tuong" title="Tìm ý theo chủ đề" sub="Ý chính, giải thích, ví dụ và ý phản biện" />
            <Row to="/writing/lap-luan" title="Lập luận cho thuyết phục" sub="Đọc đề, câu chủ đề, giải thích rồi mới ví dụ, đọc bài mẫu theo đoạn" />
            <Row to="/writing/bo-cuc" title="Dựng bố cục" sub="Từng đoạn cần làm gì, cho mỗi dạng đề" />
            <Row to="/writing/cau" title="Viết câu và nối câu" sub="Sửa câu gượng thành câu rõ, rồi thành câu hay" />
            <Row to="/writing/dien-dat" title="Cách diễn đạt" sub="Nêu quan điểm, so sánh, nói về nguyên nhân, nhượng bộ" />
            <Row to="/writing/loi-thuong-gap" title="Lỗi người Việt hay mắc" sub="Đúng và sai đặt cạnh nhau, kèm cách nhớ" />
          </ul>
        </section>
      </div>
    </Page>
  );
}

export function WritingTasks({ task }: { task: 1 | 2 }) {
  const index = useData<WritingIndex>("writing/index.json");
  const [q, setQ] = useSearchParams();
  const tried = new Set(useList<{ text: string }>("draft").filter((d) => d.id.startsWith("essay/") && d.value.text?.trim()).map((d) => d.id.slice(6)));
  const kind = q.get("dang") ?? "";
  const topic = q.get("chu-de") ?? "";
  const set = (k: string, v: string) => setQ((old) => { if (v) old.set(k, v); else old.delete(k); return old; }, { replace: true });
  const kinds = task === 1 ? T1_KINDS : T2_KINDS;
  const all = index.data ? (task === 1 ? index.data.t1.map((x) => ({ ...x, topic: "" })) : index.data.t2) : [];
  const topics = [...new Set(all.map((x) => x.topic))].filter(Boolean).sort((a, b) => topicName(a).localeCompare(topicName(b), "vi"));
  const list = all.filter((x) => (!kind || x.kind === kind) && (!topic || x.topic === topic));
  return (
    <Page wide>
      <Head title="Writing" />
      <Tabs items={WRITING_TABS} />
      {!index.data ? <LoadProblem state={index} /> : (
        <>
          <div className="mb-2 flex gap-2">
            <Pick label="Dạng đề" value={kind} onChange={(v) => set("dang", v)} options={[["", "Mọi dạng"], ...Object.entries(kinds).filter(([k]) => all.some((x) => x.kind === k)).map(([k, v]): [string, string] => [k, v.vi])]} />
            {topics.length ? <Pick label="Chủ đề" value={topic} onChange={(v) => set("chu-de", v)} options={[["", "Mọi chủ đề"], ...topics.map((t): [string, string] => [t, topicName(t)])]} /> : null}
          </div>
          {kind && kinds[kind] ? <p className="mb-3 max-w-2xl text-lg">{kinds[kind]!.how}</p> : null}
          <Long key={kind + topic} items={list} step={20}>
            {(x) => <Row key={x.id} to={`/writing/${x.id}`} title={x.title} sub={kinds[x.kind]?.vi ?? x.kind} side={tried.has(x.id) ? <span className="font-semibold text-good">Đã viết</span> : null} />}
          </Long>
        </>
      )}
    </Page>
  );
}

/* ------------------------------ Bài của tôi ------------------------------ */

export function MyWriting() {
  const index = useData<WritingIndex>("writing/index.json");
  const drafts = useList<{ text: string }>("draft").filter((d) => d.id.startsWith("essay/") && d.value.text?.trim()).sort((a, b) => b.at - a.at);
  const attempts = useAttempts().filter((a) => a.value.skill === "writing" && a.value.mode === "test" && a.value.text);
  const titles = new Map([...(index.data?.t1 ?? []), ...(index.data?.t2 ?? [])].map((x) => [x.id, x.title]));
  return (
    <Page wide>
      <Head title="Writing" />
      <Tabs items={WRITING_TABS} />
      <div className="max-w-3xl">
        {drafts.length === 0 && attempts.length === 0 ? <p className="text-lg">Bài bạn viết sẽ tự lưu và nằm ở đây. <Link className="link" to="/writing/task-2">Chọn một đề để bắt đầu</Link></p> : null}
        <ul className="rows">
          {drafts.map((d) => {
            const id = d.id.slice(6);
            return <Row key={d.id} to={id.startsWith("letter") ? `/writing/thu/${id}` : `/writing/${id}`} title={titles.get(id) ?? (id.startsWith("letter") ? "Viết thư" : "Bài viết")} sub={<span className="en line-clamp-2" lang="en">{d.value.text.slice(0, 180)}</span>} side={<>{countIeltsWords(d.value.text)} từ<br />{new Date(d.at).toLocaleDateString("vi-VN")}</>} />;
          })}
        </ul>
        {attempts.length ? (
          <Block id="exams" title="Bài viết khi thi thử">
            <ul className="rows">{attempts.map((a) => <li key={a.id} className="py-3"><details><summary className="min-h-11 content-center font-semibold">{a.value.title}, {new Date(a.value.at).toLocaleDateString("vi-VN")}</summary><p className="en mt-2 whitespace-pre-wrap text-lg" lang="en">{a.value.text}</p></details></li>)}</ul>
          </Block>
        ) : null}
      </div>
    </Page>
  );
}

/* ------------------------------ Tìm ý ------------------------------ */

export interface Idea {
  id: string;
  side: string;
  en: string;
  vi: string;
  why: string;
  whyVi: string;
  ex: string;
  exVi: string;
  but: string;
  butVi: string;
  col?: { en: string; vi: string }[];
}

export function Ideas() {
  const index = useData<{ id: string; name: string; n: number }[]>("ideas/index.json");
  return (
    <Page>
      <Back to="/writing">Writing</Back>
      <Head title="Tìm ý theo chủ đề">Mỗi ý được viết đủ: nói gì, vì sao, ví dụ nào, dẫn tới đâu. Đọc để mở đầu suy nghĩ, rồi viết lại bằng ý của chính bạn.</Head>
      {!index.data ? <LoadProblem state={index} /> : <ul className="grid gap-x-10 sm:grid-cols-2">{index.data.map((t) => <Row key={t.id} line to={`/writing/y-tuong/${t.id}`} title={t.name} side={`${t.n} ý`} />)}</ul>}
    </Page>
  );
}

const SIDE: Record<string, string> = { pro: "Ủng hộ", con: "Phản đối", cause: "Nguyên nhân", effect: "Hệ quả", solution: "Giải pháp", balanced: "Nhìn cả hai phía", problem: "Vấn đề" };

export function IdeaTopic() {
  const { id = "" } = useParams();
  const state = useData<{ name: string; items: Idea[] }>(`ideas/${id}.json`);
  const [side, setSide] = useState("");
  const all = state.data?.items ?? [];
  const sides = [...new Set(all.map((i) => i.side))];
  return (
    <Page>
      <Back to="/writing/y-tuong">Tìm ý theo chủ đề</Back>
      <Head title={state.data?.name ?? "Ý tưởng"} />
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          {sides.length > 1 ? <div className="flex"><Pick label="Loại ý" value={side} onChange={setSide} options={[["", "Mọi loại ý"], ...sides.map((s): [string, string] => [s, SIDE[s] ?? s])]} /></div> : null}
          <Long key={side} items={all.filter((i) => !side || i.side === side)} step={10}>{(i) => <li key={i.id} className="py-5"><IdeaView i={i} /></li>}</Long>
        </>
      )}
    </Page>
  );
}

/** Một ý đã phát triển: nói gì, vì sao, ví dụ, và người khác có thể phản biện ra sao. */
export function IdeaView({ i }: { i: Idea }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {SIDE[i.side] ? <p className="text-sm font-semibold text-soft">{SIDE[i.side]}</p> : null}
      <p className="text-lg font-semibold leading-snug">{i.vi}</p>
      <p className="mt-1 flex items-start gap-1"><En vi={i.vi}>{i.en}</En><span className="-mt-1.5"><Say text={i.en} size="sm" /></span></p>
      <button type="button" className="btn btn-text -ml-2" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Thu gọn" : "Xem cách phát triển ý này"}</button>
      {open ? (
        <div className="mt-1 space-y-3 border-l-4 border-line pl-4">
          {([["Vì sao", i.why, i.whyVi], ["Ví dụ", i.ex, i.exVi], ["Phía bên kia có thể nói", i.but, i.butVi]] as const).map(([k, en, vi]) => en ? <div key={k}><p className="text-sm font-semibold text-soft">{k}</p><p><En vi={vi}>{en}</En></p><p className="text-soft">{vi}</p></div> : null)}
          {i.col?.length ? <div><p className="text-sm font-semibold text-soft">Cụm từ trong ý này</p><ul>{i.col.map((c) => <li key={c.en}><En className="font-semibold">{c.en}</En> <span className="text-soft">{c.vi}</span></li>)}</ul></div> : null}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------ Bố cục ------------------------------ */

interface Frame {
  id: string;
  name: string;
  en: string;
  parts: { name: string; goal: string; en: string; vi: string }[];
}
interface ParagraphModel {
  id: string;
  titleVi: string;
  summaryVi: string;
  flexibilityNoteVi: string;
  steps: { key: string; labelVi: string; guideVi: string }[];
  examples: { id: string; topicTitleVi: string; ideaSummaryVi: string; sentences: { stepKey: string; en: string; vi: string }[] }[];
}

export function Frames() {
  const state = useData<{ t1: Frame[]; t2: Frame[]; paragraphs: ParagraphModel[] }>("writing/frames.json");
  const [q, setQ] = useSearchParams();
  const at = q.get("dang") ?? "doan";
  const [ex, setEx] = useState(0);
  if (!state.data) return <Page><Back to="/writing">Writing</Back><LoadProblem state={state} /></Page>;
  const d = state.data;
  const frame = [...d.t1, ...d.t2].find((f) => f.id === at);
  return (
    <Page>
      <Back to="/writing">Writing</Back>
      <Head title="Dựng bố cục">Xem mỗi đoạn phải làm được việc gì. Câu tiếng Anh bên dưới chỉ để hình dung, đừng học thuộc: giám khảo nhận ra câu thuộc lòng và câu đó không trả lời đề của bạn.</Head>
      <div className="flex">
        <Pick label="Dạng bài" value={at} onChange={(v) => { setQ({ dang: v }, { replace: true }); setEx(0); }} options={[["doan", "Một đoạn thân bài"], ...d.t2.map((f): [string, string] => [f.id, `Task 2: ${f.name}`]), ...d.t1.map((f): [string, string] => [f.id, `Task 1: ${f.name}`])]} />
      </div>
      {frame ? (
        <ol className="mt-6 space-y-6">
          {frame.parts.map((p, i) => (
            <li key={i}>
              <h2 className="text-xl">{p.name.replace(/\s*\(.*\)$/, "")}</h2>
              <p className="mt-1">{p.goal}</p>
              <p className="mt-2 border-l-4 border-line pl-4 text-soft"><En>{p.en}</En></p>
            </li>
          ))}
        </ol>
      ) : d.paragraphs.map((m) => (
        <section key={m.id} className="mt-9" aria-label={m.titleVi}>
          <h2 className="text-2xl">{m.titleVi}</h2>
          <p className="mt-1">{m.summaryVi}</p>
          <p className="mt-1 text-soft">{m.flexibilityNoteVi}</p>
          {(() => {
            const e = m.examples[ex % m.examples.length]!;
            return (
              <div className="mt-4 rounded-2xl bg-surface p-5 shadow-lift">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg">Ví dụ: {e.topicTitleVi}</h3>{m.examples.length > 1 ? <button type="button" className="btn btn-text" onClick={() => setEx(ex + 1)}>Ví dụ khác</button> : null}</div>
                <ol className="mt-2 space-y-3">
                  {e.sentences.map((s, i) => (
                    <li key={i}>
                      <p className="text-sm font-semibold text-soft">{m.steps.find((x) => x.key === s.stepKey)?.labelVi ?? ""}</p>
                      <p className="text-lg leading-snug"><En vi={s.vi}>{s.en}</En></p>
                      <p className="text-soft">{s.vi}</p>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })()}
        </section>
      ))}
    </Page>
  );
}

/* ------------------------------ Câu ------------------------------ */

interface LabItem {
  id: string;
  title: string;
  cat: string;
  band: string;
  task: string;
  input: string;
  weak: string;
  clear: string;
  flex: string;
  why: string;
}
const LAB: Record<string, string> = {
  simple_sentence: "Câu đơn rõ ràng", compound_sentence: "Câu ghép", complex_sentence: "Câu phức", error_correction: "Sửa câu sai", vi_to_en: "Từ ý tiếng Việt sang tiếng Anh", sentence_combining: "Gộp câu",
  sentence_rewrite: "Viết lại câu", paraphrase: "Diễn đạt lại", topic_sentence: "Câu chủ đề", explanation_sentence: "Câu giải thích", example_sentence: "Câu ví dụ", argument_expansion: "Mở rộng lập luận", full_paragraph: "Cả đoạn văn",
};

export function SentenceLab() {
  const state = useData<LabItem[]>("writing/lab.json");
  const [q, setQ] = useSearchParams();
  const cat = q.get("nhom") ?? "";
  const cats = [...new Set((state.data ?? []).map((i) => i.cat))];
  const list = (state.data ?? []).filter((i) => !cat || i.cat === cat);
  const [at, setAt] = useState(0);
  const item = list[at % Math.max(1, list.length)];
  return (
    <Page>
      <Back to="/writing">Writing</Back>
      <Head title="Viết câu và nối câu">Viết câu của bạn trước, rồi so với ba cách viết: gượng, rõ, và linh hoạt.</Head>
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <div className="flex"><Pick label="Nhóm câu" value={cat} onChange={(v) => { setQ(v ? { nhom: v } : {}, { replace: true }); setAt(0); }} options={[["", "Mọi nhóm"], ...cats.map((c): [string, string] => [c, LAB[c] ?? c.replaceAll("_", " ")])]} /></div>
          {item ? <Lab key={item.id} i={item} /> : null}
          <div className="mt-8 flex gap-2">
            <button type="button" className="btn btn-line" disabled={at === 0} onClick={() => setAt(at - 1)}>Câu trước</button>
            <button type="button" className="btn btn-line" onClick={() => setAt((at + 1) % list.length)}>Câu tiếp theo</button>
            <span className="self-center text-soft">{(at % list.length) + 1} trên {list.length}</span>
          </div>
        </>
      )}
    </Page>
  );
}

function Lab({ i }: { i: LabItem }) {
  const [mine, setMine] = useRecord<{ text: string }>("draft", `lab/${i.id}`);
  const [open, setOpen] = useState(false);
  const text = mine?.text ?? "";
  return (
    <section className="mt-7" aria-labelledby="lab">
      <h2 id="lab" className="text-2xl">{i.title}</h2>
      <p className="mt-1.5 text-lg">{i.task}</p>
      <p className="my-3 rounded-lg bg-sunken px-4 py-3 text-lg">{i.input.replace(/^Ý cần viết:\s*/, "")}</p>
      <AutosaveText label="Câu của bạn" rows={2} value={text} onSave={(t) => setMine({ text: t })} placeholder="Write your sentence here" />
      <div className="mt-3 flex flex-wrap gap-2">{open ? null : <button type="button" className="btn btn-main" onClick={() => setOpen(true)}>So với câu tham khảo</button>}</div>
      {text.trim().length > 8 ? <div className="mt-3"><LanguageHints text={text} from="Viết câu" /></div> : null}
      {open ? (
        <dl className="mt-5 space-y-4">
          <div><dt className="font-semibold text-bad">Còn gượng</dt><dd className="text-lg"><En>{i.weak}</En></dd></div>
          <div><dt className="font-semibold text-good">Rõ và đúng</dt><dd className="flex items-start gap-1 text-lg"><En>{i.clear}</En><span className="-mt-1.5"><Say text={i.clear} size="sm" /></span></dd></div>
          <div><dt className="font-semibold text-accent">Linh hoạt hơn</dt><dd className="flex items-start gap-1 text-lg"><En>{i.flex}</En><span className="-mt-1.5"><Say text={i.flex} size="sm" /></span></dd></div>
          <div><dt className="font-semibold">Khác nhau ở đâu</dt><dd>{i.why}</dd></div>
        </dl>
      ) : null}
    </section>
  );
}

/* ------------------------------ Cách diễn đạt ------------------------------ */

interface Pattern {
  id: string;
  en: string;
  vi: string;
  reg: string;
  ex: string;
  exVi: string;
  use: string;
  err: string;
  simple: string;
}

export function Expressions() {
  const index = useData<{ id: string; name: string; n: number }[]>("express/index.json");
  return (
    <Page>
      <Back to="/writing">Writing</Back>
      <Head title="Cách diễn đạt">Xếp theo điều bạn muốn làm với câu nói: nêu ý, so sánh, nhượng bộ, giải thích. Mỗi mẫu có câu ví dụ và ghi rõ hợp với viết hay nói.</Head>
      {!index.data ? <LoadProblem state={index} /> : <ul className="grid gap-x-10 sm:grid-cols-2">{index.data.map((t) => <Row key={t.id} line to={`/writing/dien-dat/${t.id}`} title={t.name} side={`${t.n} mẫu`} />)}</ul>}
    </Page>
  );
}

export function ExpressionGroup() {
  const { id = "" } = useParams();
  const state = useData<{ name: string; items: Pattern[] }>(`express/${id}.json`);
  const [use, setUse] = useState("");
  const list = (state.data?.items ?? []).filter((p) => !use || p.reg === "both" || p.reg.includes(use));
  return (
    <Page>
      <Back to="/writing/dien-dat">Cách diễn đạt</Back>
      <Head title={state.data?.name ?? "Cách diễn đạt"} />
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <div className="flex"><Pick label="Dùng khi" value={use} onChange={setUse} options={[["", "Viết và nói"], ["writing", "Khi viết"], ["speaking", "Khi nói"]]} /></div>
          <Long key={use} items={list} step={12}>
            {(p) => (
              <li key={p.id} className="py-5">
                <p className="text-lg font-semibold leading-snug"><En>{p.en.replace(/[[\]]/g, "").replace(/\b(concession|rebuttal) clause\b/g, "…")}</En></p>
                <div className="mt-2 flex items-start gap-1"><span className="-ml-2 -mt-1.5"><Say text={p.ex} size="sm" /></span><p className="text-lg"><En vi={p.exVi}>{p.ex}</En><span className="block text-base text-soft">{p.exVi}</span></p></div>
                {p.simple ? <p className="mt-2"><span className="text-soft">Nói đơn giản hơn: </span><En>{p.simple}</En></p> : null}
                <p className="mt-2">{p.use}</p>
                {p.err ? <p className="mt-1"><strong>Hay sai:</strong> {p.err}</p> : null}
              </li>
            )}
          </Long>
        </>
      )}
    </Page>
  );
}

/* ------------------------------ Lỗi thường gặp ------------------------------ */

interface CommonMistake {
  group: string;
  items: { no: string; ok: string; vi: string; why: string }[];
}

export function CommonMistakes() {
  const state = useData<CommonMistake[]>("writing/mistakes.json");
  const mine = useList<Mistake>("mistake").length;
  return (
    <Page>
      <Back to="/writing">Writing</Back>
      <Head title="Lỗi người Việt hay mắc">Phần lớn đến từ việc dịch từng chữ từ tiếng Việt. Đọc to câu đúng vài lần, tai quen rồi tay sẽ ít viết sai.</Head>
      {mine ? <p className="mb-2"><Link className="link" to="/saved/so-loi">Xem {mine} lỗi bạn đã tự ghi lại</Link></p> : null}
      {!state.data ? <LoadProblem state={state} /> : state.data.map((g, k) => (
        <Block key={g.group} id={`m${k}`} title={g.group} className="mt-9">
          <ul className="rows">
            {g.items.map((m) => (
              <li key={m.no} className="py-4">
                <p className="en text-lg text-bad" lang="en"><span className="sr-only">Sai: </span><del>{m.no}</del></p>
                <p className="flex items-start gap-1 text-lg"><span className="sr-only">Đúng: </span><En className="font-semibold" vi={m.vi}>{m.ok}</En><span className="-mt-1.5"><Say text={m.ok} size="sm" /></span></p>
                <p className="text-soft">{m.vi}</p>
                <p className="mt-1">{m.why}</p>
              </li>
            ))}
          </ul>
        </Block>
      ))}
    </Page>
  );
}
