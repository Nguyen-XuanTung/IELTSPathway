import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { LEVEL_NAME, type Listening as Part, type ListeningSummary, type QType, type Question, type TestSummary } from "@shared/schemas/practice";
import type { Cue } from "@shared/schemas/learn";
import { estimateBand, scoreGroups } from "@shared/domain/practice";
import { QTYPES } from "@shared/domain/qtypes";
import { topicName } from "@shared/domain/topics";
import { saveAttempt, saveMisses, setMissReason, useAttempts, useWork } from "@/lib/attempts";
import { loadData, useData } from "@/lib/data";
import { play, preload, stop, unlock, usePlayer } from "@/lib/player";
import { rememberVisit } from "@/lib/progress";
import { Back, Head, LoadProblem, Missing, Page, Say, Tabs, useTitle } from "@/ui/kit";
import { AudioBar, clock, Dictation, Transcript, useFollow } from "@/ui/Listen";
import { En } from "@/ui/Lookup";
import { SiteMap, type SiteMapSpec } from "@/ui/SiteMap";
import { Long, Part as PartLink, Pick, Row } from "@/ui/list";
import { ListenOne } from "./Openers";
import { LISTEN_REASONS, Questions } from "./practice/Questions";
import { Result, tally } from "./practice/Result";
import { countTypes, Done, GuideView, lastOf, TypeList, type Guide } from "./Reading";

const TABS = [
  { to: "/listening", label: "Luyện nghe", end: true },
  { to: "/listening/dang", label: "Theo dạng câu hỏi" },
  { to: "/listening/bai", label: "Bài nghe" },
];
export const SECTIONS: Record<number, [name: string, about: string]> = {
  1: ["Part 1", "Hai người trao đổi chuyện đời thường, như đặt chỗ hay đăng ký"],
  2: ["Part 2", "Một người giới thiệu, như hướng dẫn tham quan"],
  3: ["Part 3", "Vài người bàn chuyện học, như sinh viên với giảng viên"],
  4: ["Part 4", "Bài giảng ngắn về một chủ đề học thuật"],
};
/** Nói rõ đề nghe ở đây khác bài thi thật chỗ nào. */
export const SHORT_TEST = "Đủ bốn phần và 40 câu, nhưng lời thoại chỉ khoảng 13 phút, còn bài thi thật khoảng 30 phút. Đề đủ độ dài chưa có.";
const useIndex = () => useData<ListeningSummary[]>("listening/index.json");

/** Số câu và độ dài lời thoại của cả đề, tính từ âm thanh thật. */
export function testNote(t: TestSummary, index: ListeningSummary[] | null): string {
  const secs = index ? t.parts.reduce((a, id) => a + (index.find((p) => p.id === id)?.dur ?? 0), 0) : 0;
  return secs ? `Rút gọn: 40 câu, ${Math.round(secs / 60)} phút lời thoại` : "Rút gọn: 40 câu, bốn phần";
}

export function Listening() {
  const index = useIndex();
  const tests = useData<TestSummary[]>("listening/tests.json");
  return (
    <Page wide>
      <Head title="Listening" />
      <Tabs items={TABS} />
      <section aria-labelledby="warm" className="board -mx-4 p-5 sm:mx-0 sm:rounded-xl sm:p-8">
        <h2 id="warm" className="mb-4 text-2xl">Khởi động bằng một câu</h2>
        <ListenOne wide />
      </section>
      <section aria-labelledby="exam" className="mt-10">
        <h2 id="exam" className="text-2xl">Luyện từng phần</h2>
        <ul className="mt-2 md:mt-4 md:grid md:grid-cols-4 md:gap-x-5">
          {Object.entries(SECTIONS).map(([n, [name, about]]) => <PartLink key={n} n={Number(n)} to={`/listening/bai?phan=${n}`} title={name} sub={about} side={index.data ? `${index.data.filter((x) => x.section === Number(n)).length} bài` : null} />)}
        </ul>
      </section>
      <div className="mt-10 grid gap-x-14 gap-y-10 border-t border-line pt-8 md:grid-cols-2">
        <section aria-labelledby="full">
          <h2 id="full" className="text-2xl">Đề nghe rút gọn</h2>
          <p className="mt-1 text-soft">{SHORT_TEST}</p>
          <ul className="rows mt-1">
            {(tests.data ?? []).map((t) => <Row key={t.id} to={`/tests/listening/${t.id}`} title={t.title} sub={testNote(t, index.data)} />)}
          </ul>
        </section>
        <section aria-labelledby="ear">
          <h2 id="ear" className="text-2xl">Tập tai</h2>
          <ul className="rows mt-1">
            <Row to="/listening/chinh-ta" title="Chép chính tả" sub="Nghe từng câu, gõ lại, xem mình hụt chữ nào" />
            <Row to="/explore/tinh-huong" title="Nghe chuyện hằng ngày" sub="Hội thoại ngắn, chậm hơn bài thi, có lời và bản dịch" side="12 bài" />
            <Row to="/speaking/nhai-cau" title="Nhại theo" sub="Nói đuổi theo từng câu để quen nhịp và nối âm" />
            <Row to="/listening/dang" title="Cách làm từng dạng câu hỏi" sub="Đọc trước khi nghe, nhận ra bẫy" />
          </ul>
        </section>
      </div>
      <p className="mt-9 max-w-2xl text-sm text-soft">Bài nghe do dự án tự soạn theo định dạng IELTS, dùng giọng tổng hợp và đã được máy nghe lại để đối chiếu với lời thoại. Đây không phải đề hay âm thanh chính thức của IELTS.</p>
    </Page>
  );
}

export function ListeningTypes() {
  const index = useIndex();
  return (
    <Page wide>
      <Head title="Listening" />
      <Tabs items={TABS} />
      {!index.data ? <LoadProblem state={index} /> : <TypeList skill="listening" counts={countTypes(index.data)} unit="bài" />}
    </Page>
  );
}

export function ListeningType() {
  const { type = "" } = useParams();
  const info = QTYPES[type as QType];
  const guides = useData<Record<string, Guide>>("listening/guides.json");
  const index = useIndex();
  const attempts = useAttempts();
  if (!info) return <Page><Back to="/listening/dang">Listening</Back><Missing /></Page>;
  const g = guides.data?.[type];
  const list = (index.data ?? []).filter((p) => p.types.includes(type as QType)).sort((a, b) => a.level - b.level);
  return (
    <Page>
      <Back to="/listening/dang">Các dạng câu hỏi</Back>
      <Head title={info.en}>{info.vi}</Head>
      {!guides.data ? <LoadProblem state={guides} /> : g ? <GuideView g={g} /> : null}
      <section aria-labelledby="do" className="mt-10">
        <h2 id="do" className="text-2xl">Nghe và làm dạng này</h2>
        <ul className="rows mt-1">{list.map((p) => <Row key={p.id} to={`/listening/${p.id}?dang=${type}`} title={p.title} sub={`Part ${p.section}, ${clock(p.dur)}`} side={<>{LEVEL_NAME[p.level]}<br /><Done a={lastOf(attempts, `${p.id}~${type}`)} /></>} />)}</ul>
      </section>
    </Page>
  );
}

export function ListeningParts() {
  const index = useIndex();
  const attempts = useAttempts();
  const [q, setQ] = useSearchParams();
  const part = q.get("phan") ?? "";
  const topic = q.get("chu-de") ?? "";
  const type = q.get("dang") ?? "";
  const level = q.get("do-kho") ?? "";
  const set = (k: string, v: string) => setQ((old) => { if (v) old.set(k, v); else old.delete(k); return old; }, { replace: true });
  const all = index.data ?? [];
  const types = [...new Set(all.flatMap((p) => p.types))].sort((a, b) => QTYPES[a].en.localeCompare(QTYPES[b].en));
  const topics = [...new Set(all.map((p) => p.topic))].sort((a, b) => topicName(a).localeCompare(topicName(b), "vi"));
  const list = all.filter((p) => (!part || p.section === Number(part)) && (!topic || p.topic === topic) && (!type || p.types.includes(type as QType)) && (!level || p.level === Number(level))).sort((a, b) => a.section - b.section || a.level - b.level);
  return (
    <Page wide>
      <Head title="Listening" />
      <Tabs items={TABS} />
      {!index.data ? <LoadProblem state={index} /> : (
        <>
          <div className="mb-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Pick label="Phần thi" value={part} onChange={(v) => set("phan", v)} options={[["", "Cả bốn phần"], ...Object.keys(SECTIONS).map((n): [string, string] => [n, `Part ${n}`])]} />
            <Pick label="Dạng câu hỏi" value={type} onChange={(v) => set("dang", v)} options={[["", "Mọi dạng câu"], ...types.map((t): [string, string] => [t, QTYPES[t].en])]} />
            <Pick label="Độ khó" value={level} onChange={(v) => set("do-kho", v)} options={[["", "Mọi độ khó"], ...Object.entries(LEVEL_NAME)]} />
            <Pick label="Chủ đề" value={topic} onChange={(v) => set("chu-de", v)} options={[["", "Mọi chủ đề"], ...topics.map((t): [string, string] => [t, topicName(t)])]} />
          </div>
          <p className="mb-1 text-sm text-soft" aria-live="polite">{list.length} bài</p>
          <Long key={part + topic + type + level} items={list}>{(p) => <Row key={p.id} to={type ? `/listening/${p.id}?dang=${type}` : `/listening/${p.id}`} title={p.title} sub={`Part ${p.section}, ${clock(p.dur)}. ${p.types.map((t) => QTYPES[t].en).join(", ")}`} side={<>{LEVEL_NAME[p.level]}<br /><Done a={lastOf(attempts, p.id)} /></>} />}</Long>
        </>
      )}
    </Page>
  );
}

/* ------------------------------ Luyện một phần ------------------------------ */

export function ListeningPage() {
  const { id = "" } = useParams();
  const only = useSearchParams()[0].get("dang") ?? "";
  const state = useData<Part>(`listening/${id}.json`);
  if (!state.data) return <Page><Back to="/listening/bai">Bài nghe</Back><LoadProblem state={state} /></Page>;
  const groups = state.data.groups.filter((g) => g.type === only);
  return <Work key={id + only} p={groups.length ? { ...state.data, groups } : state.data} ref1={groups.length ? `${id}~${only}` : id} to={groups.length ? `/listening/${id}?dang=${only}` : `/listening/${id}`} back={groups.length ? `/listening/dang/${only}` : "/listening/bai"} />;
}

type View = "questions" | "script" | "dictation";

function Work({ p, ref1, to, back }: { p: Part; ref1: string; to: string; back: string }) {
  const [work, update, reset] = useWork(ref1);
  const [view, setView] = useState<View>("questions");
  const [vi, setVi] = useState(false);
  const maps = useData<Record<string, SiteMapSpec>>(p.groups.some((g) => g.map) ? "listening/maps.json" : null);
  const player = usePlayer();
  const done = !!work.submitted;
  const src = p.audio?.src;
  const current = p.lines.findIndex((l, i) => l.t && player.src === src && player.status !== "idle" && player.time >= l.t[0] - 0.1 && player.time < (p.lines[i + 1]?.t?.[0] ?? Infinity) - 0.1);
  useTitle(p.title);
  useEffect(() => rememberVisit({ to, title: p.title, kind: "bài nghe" }), [to, p.title]);
  useEffect(() => () => stop(), []);

  const submit = () => {
    const s = scoreGroups(p.groups, work.answers);
    if (s.answered) saveMisses({ skill: "listening", title: p.title, to }, p.groups, work.answers, work.reasons);
    if (s.answered) saveAttempt({ skill: "listening", ref: ref1, title: p.title, to, mode: "practice", ...s, secs: p.dur, ...tally(p.groups, work.answers) });
    update({ submitted: true });
    window.scrollTo({ top: 0 });
  };
  const replay = (q: Question) => {
    const from = p.lines[Math.max(0, (q.line ?? 0) - 1)]?.t?.[0];
    const to = p.lines[q.line ?? 0]?.t?.[1];
    if (src && from !== undefined && to !== undefined) void play(src, [[from, to]], { tag: `ev-${q.id}` });
  };
  const box = useRef<HTMLDivElement>(null);
  useFollow(box, current, view === "script" && player.status === "playing");
  const script = <Transcript lines={p.lines} vi={vi} src={src} current={current} marks={done ? new Map(p.groups.flatMap((g) => g.qs.map((q): [number, number] => [q.line ?? -1, q.n]))) : undefined} />;
  return (
    <Page wide>
      <Back to={back}>Bài nghe</Back>
      <p className="kicker">Listening · Part {p.section}</p>
      <h1 className="mt-2 text-3xl md:text-4xl">{p.title}</h1>
      <p className="mt-1.5 text-soft">{p.setting}</p>
      <div className="tabs mt-5 overflow-x-auto" role="tablist" aria-label="Cách luyện">
        {([["questions", "Câu hỏi"], ["script", "Lời thoại"], ["dictation", "Chép chính tả"]] as const).map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)} className="tab shrink-0">{label}</button>)}
      </div>
      {!p.audio ? <p role="alert" className="mt-5 rounded-lg bg-bad-soft px-4 py-3">Bài này chưa có âm thanh.</p> : view === "dictation" ? null : <AudioBar className="mt-5" audio={p.audio} lines={p.lines} />}
      <div className="mt-6">
        {view === "questions" ? (
          <div className={done ? "grid gap-x-12 lg:grid-cols-2" : "max-w-3xl"}>
            <div>
              {done ? <div className="mb-9"><Result skill="listening" groups={p.groups} answers={work.answers} retry={() => { if (confirm("Xóa câu trả lời của bài này để nghe lại từ đầu?")) reset(); }} /></div> : <p className="mb-6 text-soft">Đọc câu hỏi trước rồi bấm nghe. Khi luyện bạn có thể dừng và nghe lại tùy ý, còn khi thi chỉ được nghe một lần.</p>}
              <Questions
                groups={p.groups} answers={work.answers} onAnswer={(k, v) => update({ answers: { ...work.answers, [k]: v } })} checked={(i) => done || work.checked.includes(i)} onEvidence={replay} evidenceLabel="Nghe lại đoạn này"
                {...(p.groups.length > 1 ? { onCheck: (i: number) => { saveMisses({ skill: "listening", title: p.title, to }, [p.groups[i]!], work.answers, work.reasons); update({ checked: [...work.checked, i] }); } } : {})}
                reasons={work.reasons ?? {}} onReason={(k, r) => { update({ reasons: { ...work.reasons, [k]: r } }); setMissReason(k, r); }} reasonList={LISTEN_REASONS} renderMap={(m) => (maps.data?.[m] ? <SiteMap spec={maps.data[m]!} /> : null)}
              />
              {done ? null : <button type="button" className="btn btn-main mt-9 text-lg" onClick={submit}>Chấm cả bài</button>}
            </div>
            {done ? (
              <section aria-labelledby="sc" className="mt-12 lg:mt-0">
                <h2 id="sc" className="text-2xl">Lời thoại</h2>
                <p className="mb-2 text-soft">Số trong khung là câu hỏi có đáp án nằm ở dòng đó. <button type="button" className="link" aria-pressed={vi} onClick={() => setVi(!vi)}>{vi ? "Ẩn bản dịch" : "Hiện bản dịch"}</button></p>
                {script}
                {p.signals.length ? <Signals p={p} /> : null}
              </section>
            ) : null}
          </div>
        ) : view === "script" ? (
          <div ref={box} className="max-w-3xl">
            <p className="mb-2"><button type="button" className="link" aria-pressed={vi} onClick={() => setVi(!vi)}>{vi ? "Ẩn bản dịch" : "Hiện bản dịch"}</button></p>
            {script}
            {p.signals.length ? <Signals p={p} /> : null}
          </div>
        ) : src ? <div className="max-w-3xl"><Dictation src={src} lines={p.lines.filter((l) => l.t && l.en.split(" ").length <= 16)} /></div> : <p>Bài này chưa có âm thanh để chép.</p>}
      </div>
    </Page>
  );
}

function Signals({ p }: { p: Part }) {
  return (
    <section aria-labelledby="sig" className="mt-10">
      <h2 id="sig" className="text-2xl">Từ báo hiệu trong bài</h2>
      <p className="mt-1 text-soft">Nghe được những từ này là biết điều quan trọng sắp tới, hoặc người nói sắp đổi ý.</p>
      <ul className="rows mt-2">{p.signals.map((s) => <li key={s.line + s.en} className="flex items-start gap-1 py-2.5"><span className="-ml-2 -mt-1.5"><Say text={p.lines[s.line]!.en} src={p.audio?.src} t={p.lines[s.line]!.t} size="sm" /></span><p><En className="font-semibold">{s.en}</En><span className="block text-soft">{s.vi}</span></p></li>)}</ul>
    </section>
  );
}

/* ------------------------------ Chép chính tả ------------------------------ */

export function DictationHome() {
  const units = useData<{ id: string; title: string; level: string; dur: number }[]>("units/index.json");
  const parts = useIndex();
  const [q, setQ] = useSearchParams();
  const id = q.get("bai") ?? "";
  const unit = useData<{ title: string; scene: Part["lines"]; sceneAudio?: Part["audio"] }>(id && !id.startsWith("ls-") ? `units/${id}.json` : null);
  const part = useData<Part>(id.startsWith("ls-") ? `listening/${id}.json` : null);
  const pick = unit.data ? { title: unit.data.title, lines: unit.data.scene, src: unit.data.sceneAudio?.src } : part.data ? { title: part.data.title, lines: part.data.lines, src: part.data.audio?.src } : null;
  useEffect(() => () => stop(), [id]);
  return (
    <Page>
      <Back to={id ? "/listening/chinh-ta" : "/listening"}>{id ? "Chọn bài khác" : "Listening"}</Back>
      <Head title={pick ? `Chép chính tả: ${pick.title}` : "Chép chính tả"}>{id ? null : "Cách chắc chắn nhất để biết tai mình hụt ở đâu. Bắt đầu với bài ngắn, mỗi ngày vài câu."}</Head>
      {id ? (pick?.src ? <Dictation src={pick.src} lines={pick.lines.filter((l) => l.t)} /> : <LoadProblem state={id.startsWith("ls-") ? part : unit} />) : !units.data ? <LoadProblem state={units} /> : (
        <>
          <h2 className="text-xl">Chuyện hằng ngày, câu ngắn</h2>
          <ul className="rows mt-1">{units.data.map((u) => <li key={u.id}><button type="button" className="row-link w-full text-left" onClick={() => setQ({ bai: u.id })}><span className="row-title flex-1 text-[1.08rem] font-semibold">{u.title}</span><span className="text-soft">{u.level}</span></button></li>)}</ul>
          {parts.data?.length ? <><h2 className="mt-9 text-xl">Bài thi, câu dài hơn</h2><ul className="rows mt-1">{parts.data.map((u) => <li key={u.id}><button type="button" className="row-link w-full text-left" onClick={() => setQ({ bai: u.id })}><span className="row-title flex-1 text-[1.08rem] font-semibold">{u.title}</span><span className="text-soft">Part {u.section}</span></button></li>)}</ul></> : null}
        </>
      )}
    </Page>
  );
}

/* ------------------------------ Đề đủ bốn phần ------------------------------ */

export function ListeningTest() {
  const { id = "" } = useParams();
  const tests = useData<TestSummary[]>("listening/tests.json");
  const test = tests.data?.find((t) => t.id === id);
  const [parts, setParts] = useState<Part[] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [tryNo, setTryNo] = useState(0);
  useEffect(() => {
    if (!test) return;
    let alive = true;
    setError(null);
    Promise.all(test.parts.map((p) => loadData<Part>(`listening/${p}.json`))).then((all) => {
      if (!alive) return;
      let n = 0;
      setParts(all.map((p) => ({ ...p, groups: p.groups.map((g) => ({ ...g, qs: g.qs.map((q) => ({ ...q, n: ++n })) })) })));
    }, (e: Error) => alive && setError(e));
    return () => {
      alive = false;
    };
  }, [test, tryNo]);
  if (!parts || !test) return <Page><Back to="/tests">Thi thử</Back>{tests.data && !test ? <Missing /> : <LoadProblem state={{ data: null, error: error ?? tests.error, retry: () => { tests.retry(); setTryNo(tryNo + 1); } }} />}</Page>;
  return <TestWork key={id} id={id} title={test.title} parts={parts} />;
}

/** Trình tự mỗi phần: đọc trước câu hỏi, nghe đúng một lần, rồi có ít giây soát lại. */
type Stage = "ready" | "read" | "hear" | "check" | "final";
const READ = 40;
const CHECK = 30;
const FINAL = 120;

function TestWork({ id, title, parts }: { id: string; title: string; parts: Part[] }) {
  const [work, update, reset] = useWork(id);
  const [stage, setStage] = useState<Stage>("ready");
  const [left, setLeft] = useState(0);
  const maps = useData<Record<string, SiteMapSpec>>("listening/maps.json");
  const player = usePlayer();
  const done = !!work.submitted;
  const at = Math.min(work.part ?? 0, parts.length - 1);
  const [shown, setShown] = useState(at);
  const p = parts[done ? shown : at]!;
  const groups = parts.flatMap((x) => x.groups);
  const to = `/tests/listening/${id}`;
  useTitle(title);
  useEffect(() => rememberVisit({ to, title, kind: "đề nghe" }), [to, title]);
  useEffect(() => () => stop(), []);
  useEffect(() => {
    if (stage === "read") for (const x of [parts[at], parts[at + 1]]) if (x?.audio) void preload(x.audio.src).catch(() => undefined);
  }, [stage, at, parts]);

  const submit = () => {
    stop();
    const s = scoreGroups(groups, work.answers);
    if (s.answered) saveMisses({ skill: "listening", title, to }, groups, work.answers, work.reasons);
    if (s.answered) saveAttempt({ skill: "listening", ref: id, title, to, mode: "test", ...s, band: estimateBand("listening", s), secs: parts.reduce((a, x) => a + x.dur, 0), ...tally(groups, work.answers) });
    update({ submitted: true });
    setShown(0);
    window.scrollTo({ top: 0 });
  };
  const hear = async () => {
    if (!p.audio) return;
    setStage("hear");
    await play(p.audio.src, [], { tag: "exam", rate: 1 });
  };
  const after = () => {
    if (at < parts.length - 1) {
      update({ part: at + 1 });
      setStage("read");
      window.scrollTo({ top: 0 });
    } else setStage("final");
  };
  const act = useRef<() => void>(() => undefined);
  act.current = () => {
    if (stage === "read") void hear();
    else if (stage === "check") after();
    else if (stage === "final") submit();
  };
  useEffect(() => {
    if (stage !== "read" && stage !== "check" && stage !== "final") return;
    const end = Date.now() + (stage === "read" ? READ : stage === "check" ? CHECK : FINAL) * 1000;
    const tick = () => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(t);
        act.current();
      }
    };
    const t = window.setInterval(tick, 250);
    tick();
    return () => clearInterval(t);
  }, [stage, at]);
  // Âm thanh phát hết thì sang bước soát lại.
  const was = useRef("");
  useEffect(() => {
    const mine = player.tag === "exam" ? player.status : "idle";
    if (stage === "hear" && was.current === "playing" && mine === "idle") setStage("check");
    was.current = mine;
  }, [player.status, player.tag, stage]);

  if (!done && stage === "ready") {
    return (
      <Page>
        <Back to="/tests">Thi thử</Back>
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-3 text-lg"><strong>Đề rút gọn.</strong> Bốn phần, 40 câu, khoảng {Math.round((parts.reduce((a, x) => a + x.dur, 0) + 4 * READ + 3 * CHECK + FINAL) / 60)} phút. Mỗi phần có {READ} giây đọc câu hỏi, phát đúng một lần, rồi {CHECK} giây soát lại.</p>
        <ul className="rows mt-4">{parts.map((x, i) => <li key={x.id} className="py-2.5"><span className="text-soft">Part {i + 1}:</span> {x.title}</li>)}</ul>
        {work.part ? <p className="mt-4">Lần trước bạn đang ở Part {at + 1}. Phần đó sẽ phát lại từ đầu, câu trả lời cũ vẫn còn.</p> : null}
        <p className="mt-4 text-soft">Bài thi thật có khoảng 30 phút lời thoại, nên câu hỏi ở đây đến dồn dập hơn và band ước lượng chỉ để tham khảo. Đề tự soạn, giọng tổng hợp, không phải đề chính thức. Nên đeo tai nghe.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Say text="Can you hear this clearly?" label="Thử âm thanh" /><span className="text-soft">Thử loa</span>
          <button type="button" className="btn btn-main text-lg" onClick={() => { unlock(); setStage("read"); }}>{work.part ? "Làm tiếp" : "Bắt đầu nghe"}</button>
        </div>
      </Page>
    );
  }
  const label = stage === "read" ? `Đọc câu hỏi, còn ${left} giây` : stage === "hear" ? (player.status === "error" ? "Không tải được âm thanh" : player.status === "loading" ? "Đang tải âm thanh" : "Đang phát, chỉ một lần") : stage === "check" ? `Soát lại, còn ${left} giây` : `Soát toàn bài, còn ${clock(left)}`;
  return (
    <Page>
      <div className="sticky top-14 z-20 -mx-4 mb-6 flex flex-wrap items-center gap-3 border-b border-line bg-page px-4 py-2.5 sm:-mx-6 sm:px-6">
        {done ? (
          <>
            <Link to="/tests" className="btn btn-text -ml-2">Thi thử</Link>
            <div className="flex gap-1" role="group" aria-label="Chọn phần">{parts.map((x, i) => <button key={x.id} type="button" aria-pressed={i === shown} onClick={() => setShown(i)} className={`btn px-3 ${i === shown ? "bg-accent-soft text-accent" : "text-soft"}`}>Part {i + 1}</button>)}</div>
          </>
        ) : (
          <>
            <strong>Part {at + 1}</strong><span role="status" className="text-soft">{label}</span>
            <span className="ml-auto flex gap-2">
              {stage === "read" ? <button type="button" className="btn btn-line" onClick={() => void hear()}>Nghe luôn</button> : null}
              {stage === "hear" && player.status === "error" ? <button type="button" className="btn btn-line" onClick={() => void hear()}>Thử lại</button> : null}
              {stage === "check" ? <button type="button" className="btn btn-line" onClick={after}>{at < parts.length - 1 ? "Sang phần sau" : "Soát cả bài"}</button> : null}
              {stage === "final" ? <button type="button" className="btn btn-main" onClick={submit}>Nộp bài</button> : null}
            </span>
          </>
        )}
      </div>
      {done ? <div className="mb-9"><Result skill="listening" groups={groups} answers={work.answers} secs={parts.reduce((a, x) => a + x.dur, 0)} retry={() => { if (confirm("Xóa câu trả lời để làm lại đề này?")) { reset(); setStage("ready"); } }} /></div> : null}
      {(stage === "final" && !done ? parts : [p]).map((x) => (
        <div key={x.id} className="mb-11">
          <Questions
            groups={x.groups} answers={work.answers} onAnswer={(k, v) => update({ answers: { ...work.answers, [k]: v } })} checked={() => done} evidenceLabel="Nghe lại đoạn này"
            {...(done ? { onEvidence: (q: Question) => { const a = x.lines[Math.max(0, (q.line ?? 0) - 1)]?.t?.[0]; const b = x.lines[q.line ?? 0]?.t?.[1]; if (x.audio && a !== undefined && b !== undefined) void play(x.audio.src, [[a, b] as Cue], { tag: `ev-${q.id}` }); } } : {})}
            reasons={work.reasons ?? {}} onReason={(k, r) => { update({ reasons: { ...work.reasons, [k]: r } }); setMissReason(k, r); }} reasonList={LISTEN_REASONS} renderMap={(m) => (maps.data?.[m] ? <SiteMap spec={maps.data[m]!} /> : null)}
          />
        </div>
      ))}
      {done ? <><h2 className="text-2xl">Lời thoại Part {shown + 1}</h2><div className="mt-2"><Transcript lines={p.lines} vi={false} src={p.audio?.src} current={-1} /></div><p className="mt-4"><Link className="link" to={`/listening/${p.id}`}>Luyện kỹ lại phần này</Link></p></> : null}
    </Page>
  );
}
