import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Clock, Copy, Languages, Maximize2, Minimize2 } from "lucide-react";
import type { Task1VisualSpec } from "@shared/schemas/content";
import type { GuideItem, GuideSection } from "@shared/schemas/learn";
import { countIeltsWords } from "@shared/utils/text";
import { hms, useClock } from "@/lib/attempts";
import { useData } from "@/lib/data";
import { rememberVisit } from "@/lib/progress";
import { useRecord } from "@/lib/store";
import { AutosaveText, Back, Head, LoadProblem, Missing, Page, Say, useTitle } from "@/ui/kit";
import { Block, Fold, Row } from "@/ui/list";
import { En } from "@/ui/Lookup";
import { TaskVisual } from "@/ui/Chart";
import { LanguageHints } from "./Hints";
import { KINDS } from "./writingKinds";
import { Phrases } from "./practice/Phrases";

interface Sentence {
  en: string;
  vi: string;
  p: number;
  role?: string;
}
interface Mcq {
  promptVi: string;
  sentenceEn: string;
  /** Không có lựa chọn thì người học tự điền. */
  options?: string[];
  hintVi?: string;
  correctAnswer: string;
  explanationVi: string;
}
interface IdeaLine {
  side: string;
  vi: string;
  en: string;
  why?: string;
  explain?: string;
  example?: string;
  result?: string;
  counter?: string;
}
interface ParaNote { does: string; strong: string; better: string }
export interface Task {
  id: string;
  task: 1 | 2;
  title: string;
  kind: string;
  prompt: string;
  promptVi: string;
  visual?: Task1VisualSpec;
  tense?: string;
  features?: string[];
  outline?: Record<string, string>;
  scope?: string;
  requirement?: string;
  trap?: string;
  keywords?: string[];
  approaches?: { stanceLabelVi: string; thesisEn: string; body1IdeaVi: string; body2IdeaVi: string }[];
  ideas?: IdeaLine[];
  choice?: string;
  plan?: string[];
  hints: string[];
  traps: string[];
  model: Sentence[];
  /** Ghi chú từng đoạn (content/learn/writing/lap-luan.txt), chỉ vài bài có. */
  paras?: ParaNote[];
  note?: string;
  expr: { en: string; vi: string; note?: string }[];
  micro?: Mcq[];
  transfer?: { en: string; vi: string };
}

export function WritingPage() {
  const { id = "" } = useParams();
  const state = useData<Task>(`writing/${id}.json`);
  if (!state.data) return <Page><Back to="/writing">Writing</Back><LoadProblem state={state} /></Page>;
  const t = state.data;
  const kind = KINDS[t.kind];
  return (
    <Desk key={id} id={id} title={t.title} to={`/writing/${id}`} back={`/writing/task-${t.task}`} prompt={t.prompt} promptVi={t.promptVi} min={t.task === 1 ? 150 : 250} minutes={t.task === 1 ? 20 : 40} check={kind?.check ?? []} taskName={t.task === 1 ? "IELTS Academic Writing Task 1" : "IELTS Writing Task 2"} kicker={`Writing Task ${t.task}`}>
      {t.visual ? <TaskVisual spec={t.visual} /> : null}
      <Help t={t} how={kind?.how} />
    </Desk>
  );
}

/** Bàn viết: đề và trợ giúp ở một bên, trang viết ở bên kia. Điện thoại chuyển qua lại giữa hai phần. */
export function Desk({ id, title, to, back, prompt, promptVi, min, minutes, check, taskName, kicker = "Viết thư", children }: { kicker?: string; id: string; title: string; to: string; back: string; prompt: ReactNode; promptVi?: string; min: number; minutes: number; check: string[]; taskName: string; children: ReactNode }) {
  const [draft, setDraft] = useRecord<{ text: string; secs?: number; checked?: string[] }>("draft", `essay/${id}`);
  const [pane, setPane] = useState<"task" | "write">("task");
  const [timing, setTiming] = useState(false);
  const [wide, setWide] = useState(false);
  const [vi, setVi] = useState(false);
  const [copied, setCopied] = useState("");
  const text = draft?.text ?? "";
  const words = countIeltsWords(text);
  const secs = useClock(timing, draft?.secs ?? 0, (s) => setDraft({ text, ...draft, secs: s }));
  useTitle(title);
  useEffect(() => rememberVisit({ to, title, kind: "bài viết" }), [to, title]);

  const copy = async () => {
    const plain = typeof prompt === "string" ? prompt : "";
    const msg = `I am practising ${taskName}. Here is the question and my answer. Please point out (1) whether I answer every part of the question, (2) unclear ideas, (3) grammar and word choice errors with corrections, in Vietnamese. Do not rewrite the whole essay and do not guess a band score.\n\nQUESTION:\n${plain}\n\nMY ANSWER:\n${text}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopied("Đã chép đề và bài viết. Dán vào ChatGPT, Claude hay gửi cho thầy cô đều được.");
    } catch {
      setCopied("Trình duyệt không cho chép. Hãy chọn và chép bài viết bằng tay.");
    }
  };

  return (
    <main id="main" className={`work lg:grid lg:h-[calc(100dvh-3.5rem)] lg:grid-rows-[auto_minmax(0,1fr)] ${wide ? "lg:grid-cols-1" : "lg:grid-cols-2"}`}>
      <div className="sticky top-14 z-20 border-b border-line bg-page px-4 py-2 lg:static lg:col-span-full lg:px-6">
        <div className="flex items-center gap-3">
          <Link to={back} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-soft hover:bg-sunken" aria-label="Quay lại"><ArrowLeft size={20} aria-hidden /></Link>
          <h1 className="min-w-0 flex-1 truncate text-lg" title={title}>{title}</h1>
          <button type="button" className="btn btn-text hidden shrink-0 text-soft lg:inline-flex" aria-pressed={wide} onClick={() => setWide(!wide)}>{wide ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />} {wide ? "Hiện gợi ý" : "Viết toàn trang"}</button>
          <button type="button" className={`btn btn-text shrink-0 tabular-nums ${timing ? "" : "text-soft"}`} aria-pressed={timing} onClick={() => { if (timing) setDraft({ text, ...draft, secs }); setTiming(!timing); }}><Clock size={17} aria-hidden /> {timing || secs ? hms(secs) : "Bấm giờ"}</button>
        </div>
        <div className="mt-1.5 flex gap-1 rounded-xl bg-sunken p-1 lg:hidden" role="tablist" aria-label="Phần đang xem">
          {(["task", "write"] as const).map((x) => <button key={x} type="button" role="tab" aria-selected={pane === x} onClick={() => setPane(x)} className={`min-h-11 flex-1 rounded-lg font-semibold ${pane === x ? "bg-surface text-ink shadow-sm" : "text-soft"}`}>{x === "task" ? "Đề và gợi ý" : `Bài viết${words ? ` (${words} từ)` : ""}`}</button>)}
        </div>
      </div>

      <div className={`px-4 py-6 pb-24 sm:px-8 lg:block lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-line lg:px-10 ${pane === "task" ? "" : "hidden"} ${wide ? "lg:hidden" : ""}`}>
        <div className="mx-auto max-w-2xl">
          <p className="kicker mb-3">{kicker}</p>
          <div className="whitespace-pre-line text-xl leading-relaxed">{typeof prompt === "string" ? <En>{prompt}</En> : prompt}</div>
          {promptVi ? <><button type="button" className="btn btn-text -ml-2 mt-1" aria-pressed={vi} onClick={() => setVi(!vi)}><Languages size={18} aria-hidden /> {vi ? "Ẩn bản dịch" : "Dịch đề"}</button>{vi ? <p className="text-soft">{promptVi}</p> : null}</> : null}
          {children}
          <button type="button" className="btn btn-main mt-8 lg:hidden" onClick={() => { setPane("write"); window.scrollTo({ top: 0 }); }}>Viết bài</button>
        </div>
      </div>

      <div className={`px-4 py-6 pb-24 sm:px-8 lg:block lg:min-h-0 lg:overflow-y-auto lg:px-10 ${pane === "write" ? "" : "hidden"}`}>
        <div className={`mx-auto ${wide ? "max-w-4xl" : "max-w-2xl"}`}>
          <details className={`mb-3 rounded-lg border-l-4 border-[var(--sk)] bg-surface px-4 py-1 ${wide ? "" : "lg:hidden"}`} open={wide}>
            <summary className="min-h-10 content-center font-semibold">Xem lại đề</summary>
            <div className="en whitespace-pre-line pb-3 text-lg leading-relaxed" lang="en">{prompt}</div>
          </details>
          <AutosaveText label="Bài viết của bạn" rows={17} className={`paper px-5 py-4 lg:min-h-88 ${wide ? "lg:h-[calc(100dvh-23rem)]" : "lg:h-[calc(100dvh-15rem)]"}`} value={text} onSave={(t) => setDraft({ ...draft, text: t })} placeholder="Start writing here" />
          <progress className="bar mt-2.5 block h-1.5 w-full" max={min} value={Math.min(words, min)} aria-label={`Số từ đã viết, cần ít nhất ${min}`} />
          <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-soft"><span className={words >= min ? "font-semibold text-good" : ""}>{words} từ{words < min ? `, cần ít nhất ${min}` : ""}</span><span>Tự lưu trên máy này. Nên dành khoảng {minutes} phút</span></p>
          <div className="mt-5"><LanguageHints text={text} from={title} /></div>
          <section className="mt-8 border-t border-line pt-5" aria-labelledby="self">
            <h2 id="self" className="text-xl">Tự soát trước khi dừng</h2>
            <ul className="mt-2">
              {[...check, "Mỗi đoạn có một ý chính, câu sau nối được với câu trước", "Đã đọc to cả bài một lần để bắt lỗi"].map((c) => {
                const on = !!draft?.checked?.includes(c);
                return <li key={c}><label className="flex min-h-11 items-start gap-3 py-1.5"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-(--accent)" checked={on} onChange={() => setDraft({ ...draft, text, checked: on ? draft!.checked!.filter((x) => x !== c) : [...(draft?.checked ?? []), c] })} /><span>{c}</span></label></li>;
              })}
            </ul>
          </section>
          <section className="mt-6 border-t border-line pt-5" aria-labelledby="ask">
            <h2 id="ask" className="text-xl">Muốn có người góp ý?</h2>
            <p className="mt-1 text-soft">Ứng dụng không chấm band cho bài viết, vì chấm bằng máy dễ sai. Bạn có thể chép sẵn đề và bài để nhờ thầy cô hoặc một trợ lý AI.</p>
            <button type="button" className="btn btn-line mt-3" disabled={words < 20} onClick={() => void copy()}><Copy size={17} aria-hidden /> Chép đề và bài viết</button>
            {copied ? <p role="status" className="mt-2 text-good">{copied}</p> : null}
          </section>
        </div>
      </div>
    </main>
  );
}

const OUTLINE: Record<string, string> = { introduction: "Mở bài", overview: "Tổng quan", body1: "Thân bài 1", body2: "Thân bài 2", body: "Thân bài", comparison: "So sánh" };

function Help({ t, how }: { t: Task; how?: string }) {
  const bullets = (items: string[]) => <ul className="space-y-2">{items.map((x) => <li key={x} className="flex gap-2.5"><span aria-hidden className="text-accent">•</span><span>{x}</span></li>)}</ul>;
  return (
    <section aria-label="Gợi ý" className="mt-7 border-b border-line">
      {t.task === 1 ? (
        <Fold title="Hình này có gì đáng nói">
          {how ? <p className="mb-3">{how}</p> : null}
          {bullets(t.features ?? [])}
          {t.tense ? <p className="mt-3"><strong>Thì của động từ:</strong> {t.tense}</p> : null}
        </Fold>
      ) : (
        <Fold title="Hiểu đề">
          {how ? <p className="mb-3">{how}</p> : null}
          <dl className="space-y-3">
            {t.scope ? <div><dt className="font-semibold">Đề nói về</dt><dd>{t.scope}</dd></div> : null}
            {t.requirement ? <div><dt className="font-semibold">Phải trả lời</dt><dd>{t.requirement}</dd></div> : null}
            {t.trap ? <div><dt className="font-semibold">Dễ lạc đề</dt><dd>{t.trap}</dd></div> : null}
            {t.keywords?.length ? <div><dt className="font-semibold">Từ khóa</dt><dd><En>{t.keywords.join(", ")}</En></dd></div> : null}
          </dl>
        </Fold>
      )}
      {t.approaches?.length || t.ideas?.length || t.choice ? (
        <Fold title="Chọn ý">
          {t.choice ? <p className="mb-3">{t.choice}</p> : null}
          {t.approaches?.map((a) => (
            <div key={a.thesisEn} className="mb-5">
              <p className="font-semibold">{a.stanceLabelVi}</p>
              <p className="mt-1 border-l-4 border-line pl-3.5"><En>{a.thesisEn}</En></p>
              <p className="mt-1.5">Đoạn 1: {a.body1IdeaVi}</p>
              <p>Đoạn 2: {a.body2IdeaVi}</p>
            </div>
          ))}
          <ul className="rows">{t.ideas?.map((i) => <li key={i.en} className="py-4"><IdeaLineView i={i} /></li>)}</ul>
        </Fold>
      ) : null}
      {t.outline && Object.keys(t.outline).length ? <Fold title="Dàn ý"><dl className="space-y-3">{Object.entries(t.outline).map(([k, v]) => <div key={k}><dt className="font-semibold">{OUTLINE[k] ?? k}</dt><dd>{v.replace(/^Paraphrase đề bài:/, "Diễn đạt lại đề bài:")}</dd></div>)}</dl></Fold> : null}
      {t.plan?.length ? <Fold title="Dàn ý">{bullets(t.plan)}</Fold> : null}
      {t.expr.length ? <Fold title="Cụm từ dùng được"><Phrases items={t.expr} link={`/writing/${t.id}`} /></Fold> : null}
      {t.hints.length || t.traps.length ? (
        <Fold title="Nhắc trước khi viết">
          {bullets(t.hints)}
          {t.traps.length ? <><p className="mb-2 mt-4 font-semibold">Hay sai ở đề này</p>{bullets(t.traps)}</> : null}
        </Fold>
      ) : null}
      {t.micro?.length ? <Fold title="Khởi động bằng vài câu nhỏ"><ol className="space-y-6">{t.micro.map((m) => <Micro key={m.sentenceEn} m={m} />)}</ol></Fold> : null}
      <Fold title="Bài tham khảo"><Model t={t} /></Fold>
      {t.transfer ? <Fold title="Đề tương tự để viết lại"><p className="text-lg"><En>{t.transfer.en}</En></p><p className="mt-1 text-soft">{t.transfer.vi}</p></Fold> : null}
    </section>
  );
}

function IdeaLineView({ i }: { i: IdeaLine }) {
  const rows = [["Vì", i.explain], ["Ví dụ", i.example], ["Nên", i.result]] as const;
  return (
    <div>
      <p className="font-semibold">{i.vi}</p>
      <p className="mt-1"><En vi={i.vi}>{i.en}</En></p>
      {rows.some(([, v]) => v) ? <dl className="mt-2 space-y-1.5 border-l-4 border-line pl-3.5">{rows.map(([k, v]) => v ? <div key={k} className="flex gap-2"><dt className="w-12 shrink-0 text-soft">{k}</dt><dd><En>{v}</En></dd></div> : null)}</dl> : null}
      {i.counter ? <p className="mt-2 text-soft">Phản biện có thể gặp: {i.counter}</p> : null}
    </div>
  );
}

function Micro({ m }: { m: Mcq }) {
  const [pick, setPick] = useState("");
  const [typed, setTyped] = useState("");
  const right = pick.trim().toLowerCase().replace(/’/g, "'") === m.correctAnswer.toLowerCase();
  return (
    <li>
      <p className="font-semibold">{m.promptVi}</p>
      <p className="mt-1 text-lg"><En>{m.sentenceEn}</En></p>
      {m.options ? null : (
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) setPick(typed); }}>
          <input className="field en w-52" lang="en" aria-label="Từ cần điền" autoCapitalize="off" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button type="submit" className="btn btn-line" disabled={!typed.trim()}>Kiểm tra</button>
          {m.hintVi && !pick ? <span className="w-full text-soft">{m.hintVi}</span> : null}
        </form>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {m.options?.map((o) => <button key={o} type="button" disabled={!!pick} onClick={() => setPick(o)} className={`en min-h-11 rounded-lg border-[1.5px] px-3.5 py-1.5 text-left ${pick && o === m.correctAnswer ? "border-good bg-good-soft" : pick === o ? "border-bad bg-bad-soft" : "border-line bg-surface hover:border-accent"}`} lang="en">{o}</button>)}
      </div>
      {pick ? <p className="mt-2" role="status"><strong className={right ? "text-good" : "text-bad"}>{right ? "Đúng." : <>Chưa đúng, đáp án là <span className="en" lang="en">{m.correctAnswer}</span>.</>}</strong> {m.explanationVi}</p> : null}
    </li>
  );
}

/** Tên và màu của từng đoạn, suy từ cấu trúc bài: Task 1 có đoạn tổng quan, Task 2 có mở, thân, kết. */
function paraName(paras: Sentence[][], i: number, task: 1 | 2): [name: string, sk: string] {
  const overview = (p: Sentence[] | undefined) => !!p?.some((s) => /^(Overall|In general),/.test(s.en));
  if (task === 1) {
    if (i === 0) return [overview(paras[0]) ? "Mở bài và tổng quan" : "Mở bài", "sk-read"];
    if (overview(paras[i])) return ["Tổng quan", "sk-vocab"];
    return [`Chi tiết ${i - (paras.slice(1).some(overview) ? 1 : 0)}`, "sk-listen"];
  }
  return i === 0 ? ["Mở bài", "sk-read"] : i === paras.length - 1 ? ["Kết bài", "sk-gram"] : [`Thân bài ${i}`, "sk-listen"];
}

/** Bài tham khảo trình bày như một bài báo đã biên tập: tên đoạn ở lề, chữ in, ghi chú nhẹ bên dưới. */
export function Model({ t, named = true, open = false }: { t: Pick<Task, "model" | "note" | "task" | "paras">; /** Thư không chia mở, thân, kết như bài luận. */ named?: boolean; /** Mở sẵn ghi chú từng đoạn. */ open?: boolean }) {
  const [vi, setVi] = useState(false);
  const paras = [...new Set(t.model.map((s) => s.p))].map((p) => t.model.filter((s) => s.p === p));
  return (
    <div>
      {open ? null : <p className="text-soft">Nên viết xong bài của mình rồi mới đọc. Đây là một cách trả lời, không phải bài để học thuộc.</p>}
      <button type="button" className="btn btn-text -ml-2" aria-pressed={vi} onClick={() => setVi(!vi)}><Languages size={18} aria-hidden /> {vi ? "Ẩn bản dịch" : "Hiện bản dịch"}</button>
      <div className="mt-1 space-y-6">
        {paras.map((p, i) => {
          const [name, sk] = named ? paraName(paras, i, t.task) : ["", "sk-write"];
          return (
            <section key={i} className={`${sk} border-l-[3px] border-[color-mix(in_srgb,var(--sk)_55%,transparent)] pl-4`} aria-label={name || `Đoạn ${i + 1}`}>
              <p className="flex items-center gap-1 text-sm font-bold text-[var(--sk)]">{name}<Say text={p.map((s) => s.en).join(" ")} size="sm" label={`Nghe đoạn ${i + 1}`} /></p>
              <p className="text-[1.1rem] leading-[1.8]">{p.map((s, k) => <span key={k}><En vi={s.vi}>{s.en}</En> </span>)}</p>
              {vi ? <p className="mt-1.5 text-soft">{p.map((s) => s.vi).join(" ")}</p> : null}
              {t.paras?.[i] ? <ParaNoteView n={t.paras[i]} open={open} /> : null}
              {p.some((s) => s.role) ? <details className="mt-1"><summary className="link inline-block min-h-9 content-center">Từng câu làm việc gì</summary><ol className="mt-1 space-y-1.5">{p.map((s, k) => s.role ? <li key={k} className="text-soft"><span className="en text-ink" lang="en">“{s.en.split(" ").slice(0, 5).join(" ")}…”</span> {s.role}</li> : null)}</ol></details> : null}
            </section>
          );
        })}
      </div>
      {t.note ? <p className="mt-6 border-t border-line pt-4"><strong>Vì sao viết như vậy:</strong> {t.note}</p> : null}
    </div>
  );
}

/* ------------------------------ Viết thư (General Training) ------------------------------ */

interface Letter {
  id: string;
  title: string;
  tone: "informal" | "semi" | "formal";
  prompt: string;
  promptVi: string;
  bullets: string[];
  bulletsVi: string[];
  tips: string[];
  model: Sentence[];
}
const TONE = { informal: "Thân mật", semi: "Nửa trang trọng", formal: "Trang trọng" } as const;

export function Letters() {
  const state = useData<Letter[]>("writing/letters.json");
  return (
    <Page>
      <Back to="/writing">Writing</Back>
      <Head title="Task 1 General Training: viết thư">Bạn chỉ cần phần này nếu thi IELTS General Training. Đề luôn cho ba ý phải có trong thư, viết ít nhất 150 từ. Giọng văn phải hợp với người nhận.</Head>
      {!state.data ? <LoadProblem state={state} /> : <ul className="rows">{state.data.map((l) => <Row key={l.id} to={`/writing/thu/${l.id}`} title={l.title} sub={l.promptVi} side={TONE[l.tone]} />)}</ul>}
    </Page>
  );
}

export function LetterPage() {
  const { id = "" } = useParams();
  const state = useData<Letter[]>("writing/letters.json");
  const l = state.data?.find((x) => x.id === id);
  if (!l) return <Page><Back to="/writing/thu">Viết thư</Back>{state.data ? <Missing /> : <LoadProblem state={state} />}</Page>;
  return (
    <Desk
      key={id} id={id} title={l.title} to={`/writing/thu/${id}`} back="/writing/thu" min={150} minutes={20} taskName="IELTS General Training Writing Task 1" check={["Có đủ ba ý đề yêu cầu", "Lời chào và lời kết hợp với người nhận", "Giọng văn giữ nguyên từ đầu đến cuối"]}
      prompt={`${l.prompt}\n\nIn your letter:\n${l.bullets.map((b) => `• ${b}`).join("\n")}`} promptVi={`${l.promptVi} Trong thư: ${l.bulletsVi.join("; ")}.`}
    >
      <section aria-label="Gợi ý" className="mt-7 border-b border-line">
        <Fold title={`Giọng văn: ${TONE[l.tone].toLowerCase()}`} open><ul className="space-y-2">{l.tips.map((t) => <li key={t}>{t}</li>)}</ul></Fold>
        <Fold title="Thư tham khảo"><Model t={{ task: 1, model: l.model }} named={false} /></Fold>
      </section>
    </Desk>
  );
}

/** Ghi chú một đoạn của bài tham khảo: làm gì, vì sao thuyết phục, chỗ nào còn chặt hơn được. */
function ParaNoteView({ n, open = false }: { n: ParaNote; open?: boolean }) {
  return (
    <details className="mt-1" open={open}>
      <summary className="link inline-block min-h-9 content-center">Đoạn này làm gì</summary>
      <dl className="mt-1.5 space-y-2.5 rounded-lg bg-sunken px-4 py-3">
        <div><dt className="text-sm font-bold text-accent">Làm gì</dt><dd>{n.does}</dd></div>
        <div><dt className="text-sm font-bold text-good">Vì sao thuyết phục</dt><dd>{n.strong}</dd></div>
        <div><dt className="text-sm font-bold text-[var(--sk-speak)]">Có thể chặt hơn</dt><dd>{n.better}</dd></div>
      </dl>
    </details>
  );
}

/* ------------------------------ Lập luận cho thuyết phục ------------------------------ */

const rows = (it: GuideItem, k: string) => it.lines.filter((l) => l.k === k).map((l) => l.parts);

/** Một câu tiếng Anh kèm nút nghe và bản dịch. */
function Said({ en, vi, className = "" }: { en: string; vi: string; className?: string }) {
  return (
    <div className={`flex items-start gap-1 ${className}`}>
      <span className="-ml-2 -mt-1.5"><Say text={en} size="sm" /></span>
      <div className="min-w-0"><p className="text-lg"><En vi={vi}>{en}</En></p><p className="text-soft">{vi}</p></div>
    </div>
  );
}

/** Câu yếu: không gạch là sai, vì phần lớn đúng ngữ pháp, chỉ là chưa thuyết phục. */
function Weak({ en, vi, label = "Yếu" }: { en: string; vi: string; label?: string }) {
  return (
    <div>
      <p className="text-sm font-semibold text-soft">{label}</p>
      <p className="en text-lg text-soft" lang="en">{en}</p>
      <p className="text-soft">{vi}</p>
    </div>
  );
}

function Chain({ it }: { it: GuideItem }) {
  const steps = rows(it, "+");
  const [n, setN] = useState(0);
  const [wl = "", wen = "", wvi = ""] = rows(it, "x")[0] ?? [];
  const why = rows(it, "!")[0]?.[0];
  return (
    <li className="py-5">
      <p className="text-sm font-semibold text-accent">Ý chính</p>
      <Said en={it.head[0] ?? ""} vi={it.head[1] ?? ""} />
      <ol className="mt-3 space-y-3">
        {steps.slice(0, n).map(([label = "", en = "", vi = ""]) => (
          <li key={en} className="border-l-2 border-accent/60 pl-4"><p className="text-sm font-semibold text-accent">{label}</p><Said en={en} vi={vi} /></li>
        ))}
      </ol>
      {n < steps.length
        ? <button type="button" className="btn btn-line mt-3" onClick={() => setN(n + 1)}>Bước tiếp: {steps[n]?.[0]?.toLowerCase()}</button>
        : <div className="mt-5 rounded-lg bg-sunken p-4"><Weak label={wl} en={wen} vi={wvi} />{why ? <p className="mt-2">{why}</p> : null}</div>}
    </li>
  );
}

function ModelRead({ id, title }: { id: string; title: string }) {
  const state = useData<Task>(`writing/${id}.json`);
  const t = state.data;
  return (
    <li className="py-5">
      <h3 className="text-xl"><Link className="link" to={`/writing/${id}`}>{title}</Link></h3>
      {!t ? <LoadProblem state={state} /> : (
        <>
          <p className="en mt-2 border-l-4 border-line pl-3.5" lang="en"><En vi={t.promptVi}>{t.prompt}</En></p>
          <div className="mt-3"><Model t={t} open /></div>
        </>
      )}
    </li>
  );
}

export function Argue() {
  const state = useData<GuideSection[]>("writing/argue.json");
  const secs = state.data ?? [];
  const sec = (id: string) => secs.find((s) => s.id === id);
  return (
    <Page>
      <Back to="/writing">Writing</Back>
      <Head title="Lập luận cho thuyết phục">Ở Task 2, bài thuyết phục là bài trả lời đúng điều đề hỏi, giữ một lập trường rõ, và mỗi ý được giải thích rồi chứng minh. Năm phần dưới đây đi lần lượt từng việc.</Head>
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <nav aria-label="Các phần" className="flex flex-wrap gap-x-5 gap-y-1">{secs.map((s) => <a key={s.id} className="link min-h-11 content-center" href={`#${s.id}`}>{s.title}</a>)}</nav>
          {sec("doc-de") ? (
            <Block id="doc-de" title={sec("doc-de")!.title} note={sec("doc-de")!.note} className="mt-9">
              <ul className="rows">{sec("doc-de")!.items.map((it) => (
                <li key={it.head[0]} className="py-5">
                  <p className="en border-l-4 border-line pl-3.5 text-lg" lang="en"><En vi={it.head[1]}>{it.head[0] ?? ""}</En></p>
                  <p className="mt-1 text-soft">{it.head[1]}</p>
                  <dl className="mt-3 space-y-2">{rows(it, "-").map(([k = "", v = ""]) => <div key={k}><dt className="font-semibold">{k}</dt><dd>{v}</dd></div>)}</dl>
                </li>
              ))}</ul>
            </Block>
          ) : null}
          {sec("cau-chu-de") ? (
            <Block id="cau-chu-de" title={sec("cau-chu-de")!.title} note={sec("cau-chu-de")!.note} className="mt-11">
              <ul className="rows">{sec("cau-chu-de")!.items.map((it) => {
                const [xen = "", xvi = ""] = rows(it, "x")[0] ?? [];
                const [ven = "", vvi = ""] = rows(it, "v")[0] ?? [];
                return (
                  <li key={it.head[0]} className="py-5">
                    <h3 className="text-lg">{it.head[0]}</h3>
                    <div className="mt-2"><Weak en={xen} vi={xvi} /></div>
                    <p className="mt-3 text-sm font-semibold text-accent">Tốt hơn</p>
                    <Said en={ven} vi={vvi} />
                    <p className="mt-2">{rows(it, "!")[0]?.[0]}</p>
                  </li>
                );
              })}</ul>
            </Block>
          ) : null}
          {sec("giai-thich") ? (
            <Block id="giai-thich" title={sec("giai-thich")!.title} note={sec("giai-thich")!.note} className="mt-11">
              <ul className="rows">{sec("giai-thich")!.items.map((it) => <Chain key={it.head[0]} it={it} />)}</ul>
            </Block>
          ) : null}
          {sec("lap-luan-yeu") ? (
            <Block id="lap-luan-yeu" title={sec("lap-luan-yeu")!.title} note={sec("lap-luan-yeu")!.note} className="mt-11">
              <ul className="grid gap-x-12 md:grid-cols-2">{sec("lap-luan-yeu")!.items.map((it) => {
                const [xen = "", xvi = ""] = rows(it, "x")[0] ?? [];
                const [ven = "", vvi = ""] = rows(it, "v")[0] ?? [];
                return (
                  <li key={it.head[0]} className="border-t border-line py-5">
                    <h3 className="text-lg">{it.head[0]}</h3>
                    <div className="mt-2"><Weak en={xen} vi={xvi} /></div>
                    <p className="mt-2">{rows(it, "!")[0]?.[0]}</p>
                    <p className="mt-3 text-sm font-semibold text-accent">Sửa lại</p>
                    <Said en={ven} vi={vvi} />
                  </li>
                );
              })}</ul>
            </Block>
          ) : null}
          {sec("bai-mau") ? (
            <Block id="bai-mau" title={sec("bai-mau")!.title} note={sec("bai-mau")!.note} className="mt-11">
              <ul className="rows">{sec("bai-mau")!.items.map((it) => <ModelRead key={it.head[0]} id={it.head[0] ?? ""} title={it.head[1] ?? ""} />)}</ul>
            </Block>
          ) : null}
        </>
      )}
    </Page>
  );
}
