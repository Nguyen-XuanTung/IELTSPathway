import { useId, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { markAnswer } from "@shared/domain/practice";
import { saveShortMiss } from "@/lib/attempts";
import { useData } from "@/lib/data";
import { useProgress, useProgressMap } from "@/lib/progress";
import { Back, Head, LoadProblem, Page } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import { Row } from "@/ui/list";

export interface Mcq {
  ask: string;
  s?: string;
  options?: string[];
  answer?: number;
  accepted?: string[];
  why: string;
  vi?: string;
}

/** Nơi câu hỏi thuộc về, để câu sai vào Sổ lỗi có đường quay lại. */
export interface McqSource {
  key: string;
  /** Tên nhóm trong Sổ lỗi. */
  group: string;
  title: string;
  to: string;
}

/** Danh sách câu hỏi ngắn, trả lời câu nào biết kết quả câu đó. Câu sai vào Sổ lỗi ngay. */
export function Mcqs({ items, onScore, from }: { items: Mcq[]; onScore?: (right: number, done: number) => void; from?: McqSource }) {
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  const set = (i: number, ok: boolean, given: string) => {
    if (i in marks) return;
    const m = items[i]!;
    if (from) saveShortMiss(`q/${from.key}/${i}`, ok, { type: from.group, prompt: m.s || m.ask, given, answer: m.options?.[m.answer ?? -1] ?? m.accepted?.[0] ?? "", why: m.why, title: from.title, to: from.to });
    const next = { ...marks, [i]: ok };
    setMarks(next);
    onScore?.(Object.values(next).filter(Boolean).length, Object.keys(next).length);
  };
  return <ol className="space-y-9">{items.map((m, i) => <One key={i} m={m} n={i + 1} onDone={(ok, given) => set(i, ok, given)} />)}</ol>;
}

function One({ m, n, onDone }: { m: Mcq; n: number; onDone: (ok: boolean, given: string) => void }) {
  const letters = useId();
  const [pick, setPick] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const typed = !m.options?.length;
  const done = typed ? sent : pick !== null;
  const ok = typed ? (m.accepted ?? []).some((a) => markAnswer({ type: "sentence_completion" }, { accepted: [a] }, text) === "right") : pick === m.answer;
  return (
    <li>
      <p className="font-semibold"><span className="mr-2 text-accent">{n}</span>{m.ask}</p>
      {m.s ? <p className="mt-1 text-lg"><En>{m.s}</En></p> : null}
      {typed ? (
        <form className="mt-2 flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !sent) { setSent(true); onDone((m.accepted ?? []).some((a) => markAnswer({ type: "sentence_completion" }, { accepted: [a] }, text) === "right"), text.trim()); } }}>
          <input className="field en flex-1" lang="en" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label={`Câu trả lời ${n}`} value={text} disabled={sent} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn btn-line" disabled={!text.trim() || sent}>Kiểm tra</button>
        </form>
      ) : (
        <div className="mt-2 space-y-2">
          {m.options!.map((o, i) => (
            <button key={o} type="button" aria-describedby={`${letters}-${i}`} disabled={done} onClick={() => { setPick(i); onDone(i === m.answer, o); }} className={`choice flex min-h-11 w-full items-baseline gap-3 rounded-lg border-[1.5px] px-3.5 py-2 text-left ${done && i === m.answer ? "border-good bg-good-soft" : pick === i ? "border-bad bg-bad-soft" : "border-line bg-surface"} ${done ? "" : "hover:border-accent"}`}>
              <span aria-hidden id={`${letters}-${i}`} className="w-4 shrink-0 font-semibold text-soft">{String.fromCharCode(65 + i)}</span>
              <span className="en" lang="en">{o}</span>
            </button>
          ))}
        </div>
      )}
      {done ? (
        <div className="mt-2" role="status">
          <p><strong className={ok ? "text-good" : "text-bad"}>{ok ? "Đúng." : "Chưa đúng."}</strong> {!ok && typed ? <>Đáp án: <strong className="en" lang="en">{m.accepted?.[0]}</strong>. </> : null}{m.why}</p>
          {m.vi ? <p className="mt-0.5 text-soft">{m.vi}</p> : null}
        </div>
      ) : null}
    </li>
  );
}

/* ------------------------------ Bộ bài tập 20 câu ------------------------------ */

const HOME: Record<string, [string, string]> = { grammar: ["/grammar", "Ngữ pháp"], vocabulary: ["/vocabulary", "Từ vựng"], paraphrasing: ["/writing", "Writing"], writing_task_1: ["/writing", "Writing"], writing_task_2: ["/writing", "Writing"], reading: ["/reading", "Reading"], speaking: ["/speaking", "Speaking"] };
interface DrillIndex {
  id: string;
  name: string;
  n: number;
  parts: number;
}

export function DrillSets() {
  const { skill = "" } = useParams();
  const index = useData<DrillIndex[]>("drills/index.json");
  const done = useProgressMap();
  const set = index.data?.find((x) => x.id === skill);
  const [to, label] = HOME[skill] ?? ["/", "Trang chủ"];
  return (
    <Page>
      <Back to={to}>{label}</Back>
      <Head title={`Bài tập: ${(set?.name ?? label).replace(/^(?!Writing|Reading|Speaking)./, (c) => c.toLowerCase())}`}>Mỗi lượt 20 câu, trả lời câu nào có giải thích câu đó.</Head>
      {!index.data ? <LoadProblem state={index} /> : !set ? <p>Không có bộ bài tập này.</p> : (
        <ul className="grid gap-x-10 sm:grid-cols-2">{Array.from({ length: set.parts }, (_, i) => <div key={i} className="border-b border-line"><Row to={`/bai-tap/${skill}/${i + 1}`} title={`Lượt ${i + 1}`} side={done.get(`drill/${skill}-${i + 1}`)?.section ?? null} /></div>)}</ul>
      )}
    </Page>
  );
}

export function DrillPage() {
  const { skill = "", n = "1" } = useParams();
  const state = useData<Mcq[]>(`drills/${skill}-${n}.json`);
  const [, setProgress] = useProgress(`drill/${skill}-${n}`);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  return (
    <Page>
      <Back to={`/bai-tap/${skill}`}>Các lượt bài tập</Back>
      <Head title={`Lượt ${n}`} />
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <Mcqs key={`${skill}${n}`} items={state.data} from={{ key: `${skill}-${n}`, group: HOME[skill]?.[1] ?? "Bài tập", title: `Bài tập, lượt ${n}`, to: `/bai-tap/${skill}/${n}` }} onScore={(r, d) => { setScore([r, d]); if (d === state.data!.length) setProgress({ status: "done", section: `${r}/${d}` }); }} />
          <div className="mt-10 border-t border-line pt-5" role="status">
            {score[1] === state.data.length ? <p className="text-xl font-semibold">Đúng {score[0]} trên {score[1]} câu.</p> : <p className="text-soft">Đã trả lời {score[1]} trên {state.data.length} câu.</p>}
            <Link className="btn btn-line mt-3" to={`/bai-tap/${skill}/${Number(n) + 1}`}>Lượt tiếp theo</Link>
          </div>
        </>
      )}
    </Page>
  );
}
