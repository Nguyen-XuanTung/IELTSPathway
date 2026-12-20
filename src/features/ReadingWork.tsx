import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Languages } from "lucide-react";
import type { Passage, Question, TestSummary } from "@shared/schemas/practice";
import { QTYPES } from "@shared/domain/qtypes";
import { topicName } from "@shared/domain/topics";
import { scoreGroups, estimateBand } from "@shared/domain/practice";
import { hms, saveAttempt, saveMisses, setMissReason, useClock, useWork } from "@/lib/attempts";
import { loadData, useData } from "@/lib/data";
import { rememberVisit } from "@/lib/progress";
import { Back, LoadProblem, Missing, Page, useTitle } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import { Phrases } from "./practice/Phrases";
import { Questions } from "./practice/Questions";
import { Result, tally } from "./practice/Result";

export function ReadingPassage() {
  const { id = "" } = useParams();
  const only = useSearchParams()[0].get("dang") ?? "";
  const state = useData<Passage>(`reading/${id}.json`);
  if (!state.data) return <Page><Back to="/reading">Reading</Back><LoadProblem state={state} /></Page>;
  // Luyện riêng một dạng: giữ nguyên bài đọc, chỉ hiện nhóm câu của dạng đó.
  const groups = state.data.groups.filter((g) => g.type === only);
  if (groups.length) return <Work key={id + only} id={`${id}~${only}`} title={`${state.data.title} (${QTYPES[groups[0]!.type].en})`} passages={[{ ...state.data, groups }]} back={`/reading/dang/${only}`} to={`/reading/${id}?dang=${only}`} />;
  return <Work key={id} id={id} title={state.data.title} passages={[state.data]} back="/reading/bai" to={`/reading/${id}`} />;
}

export function ReadingTest() {
  const { id = "" } = useParams();
  const tests = useData<TestSummary[]>("reading/tests.json");
  const test = tests.data?.find((t) => t.id === id);
  const [passages, setPassages] = useState<Passage[] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [tryNo, setTryNo] = useState(0);
  useEffect(() => {
    if (!test) return;
    let alive = true;
    setError(null);
    Promise.all(test.parts.map((p) => loadData<Passage>(`reading/${p}.json`))).then((all) => {
      if (!alive) return;
      // Đánh số liền mạch 1 đến 40 như đề thật.
      let n = 0;
      setPassages(all.map((p) => ({ ...p, groups: p.groups.map((g) => ({ ...g, qs: g.qs.map((q) => ({ ...q, n: ++n })) })) })));
    }, (e: Error) => alive && setError(e));
    return () => {
      alive = false;
    };
  }, [test, tryNo]);
  if (!passages || !test) return <Page><Back to="/tests">Thi thử</Back>{tests.data && !test ? <Missing /> : <LoadProblem state={{ data: null, error: error ?? tests.error, retry: () => { tests.retry(); setTryNo(tryNo + 1); } }} />}</Page>;
  return <Work key={id} id={id} title={test.title} passages={passages} back="/tests" to={`/tests/reading/${id}`} minutes={60} />;
}

function Work({ id, title, passages, back, to, minutes }: { id: string; title: string; passages: Passage[]; back: string; to: string; minutes?: number }) {
  const exam = minutes !== undefined;
  const [work, update, reset] = useWork(id);
  const [started, setStarted] = useState(!exam || work.secs > 0 || !!work.submitted);
  const done = !!work.submitted;
  const secs = useClock(started && !done, work.secs, (s) => update({ secs: s }), exam);
  const [pane, setPane] = useState<"text" | "questions">("text");
  const [focus, setFocus] = useState<Question | null>(null);
  const [vi, setVi] = useState(false);
  const part = Math.min(work.part ?? 0, passages.length - 1);
  const p = passages[part]!;
  const textRef = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => passages.flatMap((x) => x.groups), [passages]);
  useTitle(title);
  useEffect(() => rememberVisit({ to, title, kind: exam ? "đề đọc" : "bài đọc" }), [to, title, exam]);

  const submit = () => {
    const s = scoreGroups(groups, work.answers);
    if (!done && s.answered > 0) {
      saveAttempt({ skill: "reading", ref: id, title, to, mode: exam ? "test" : "practice", ...s, ...(exam ? { band: estimateBand("reading", s) } : {}), secs, ...tally(groups, work.answers) });
      saveMisses({ skill: "reading", title, to }, groups, work.answers, work.reasons);
    }
    update({ submitted: true, secs, checked: passages.flatMap((x, pi) => x.groups.map((_, i) => pi * 100 + i)) });
    setPane("questions");
    requestAnimationFrame(() => {
      qRef.current?.scrollTo({ top: 0 });
      window.scrollTo({ top: 0 });
    });
  };
  const left = minutes ? minutes * 60 - secs : 0;
  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    if (exam && started && !done && left <= 0) submitRef.current();
  }, [exam, started, done, left]);

  const show = (q: Question) => {
    setFocus(q);
    setPane("text");
    requestAnimationFrame(() => requestAnimationFrame(() => textRef.current?.querySelector("mark, [data-hit]")?.scrollIntoView({ block: "center", behavior: "smooth" })));
  };
  const go = (n: number) => {
    update({ part: n });
    setFocus(null);
    textRef.current?.scrollTo({ top: 0 });
    qRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };
  const blank = groups.reduce((a, g) => a + g.qs.filter((q) => !work.answers[q.id]?.trim()).length, 0);
  const again = () => {
    if (!confirm("Xóa câu trả lời của bài này để làm lại? Kết quả đã lưu trong lịch sử vẫn còn.")) return;
    reset();
    setStarted(!exam);
    setFocus(null);
    setPane("text");
  };

  if (!started) {
    return (
      <Page>
        <Back to={back}>Thi thử</Back>
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-3 text-lg">Ba bài đọc, 40 câu, {minutes} phút. Đồng hồ chạy liên tục kể cả khi bạn rời trang, và không có thời gian riêng để chép đáp án.</p>
        <ul className="rows mt-4">{passages.map((x, i) => <li key={x.id} className="py-2.5"><span className="text-soft">Bài {i + 1}:</span> <span className="en" lang="en">{x.title}</span></li>)}</ul>
        <p className="mt-4 text-soft">Đề do dự án tự soạn theo định dạng IELTS Academic, không phải đề thi chính thức. Khi thi, phần tra từ và bản dịch được tắt.</p>
        <button type="button" className="btn btn-main mt-5 text-lg" onClick={() => setStarted(true)}>Bắt đầu làm bài</button>
      </Page>
    );
  }

  return (
    <main id="main" className="work lg:grid lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-2">
      <div className="sticky top-14 z-20 border-b border-line bg-page px-4 py-2 lg:static lg:col-span-2 lg:px-6">
        <div className="flex items-center gap-2 sm:gap-3">
          <Link to={back} className="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-soft hover:bg-sunken" aria-label="Quay lại"><ArrowLeft size={20} aria-hidden /></Link>
          {passages.length > 1 ? (
            <div className="flex gap-1" role="group" aria-label="Chọn bài đọc">
              {passages.map((x, i) => <button key={x.id} type="button" aria-pressed={i === part} onClick={() => go(i)} aria-label={`Bài ${i + 1}`} className={`btn min-w-9 px-2 sm:px-3 ${i === part ? "bg-accent-soft text-accent" : "text-soft"}`}><span className="hidden sm:inline">Bài</span>{i + 1}</button>)}
            </div>
          ) : <p className="en min-w-0 flex-1 truncate font-semibold" lang="en">{p.title}</p>}
          <p className={`ml-auto shrink-0 font-semibold tabular-nums ${exam && left < 300 && !done ? "text-bad" : "text-soft"}`} aria-label={exam ? "Thời gian còn lại" : "Thời gian đã dùng"}>{exam && !done ? hms(left) : hms(done ? work.secs : secs)}</p>
          {done ? null : <button type="button" className="btn btn-main shrink-0 px-3 sm:px-[1.1rem]" onClick={() => { if (!blank || confirm(`Còn ${blank} câu trống. Nộp bài luôn?`)) submit(); }}>Nộp bài</button>}
        </div>
        <div className="mt-1 flex gap-1 lg:hidden" role="tablist" aria-label="Phần đang xem">
          {(["text", "questions"] as const).map((x) => (
            <button key={x} type="button" role="tab" aria-selected={pane === x} onClick={() => setPane(x)} className={`min-h-11 flex-1 rounded-lg font-semibold ${pane === x ? "bg-accent-soft text-accent" : "text-soft"}`}>{x === "text" ? "Bài đọc" : "Câu hỏi"}</button>
          ))}
        </div>
      </div>

      <article ref={textRef} className={`px-4 py-6 sm:px-8 lg:block lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-line lg:px-10 ${pane === "text" ? "" : "hidden"}`}>
        <div className="mx-auto max-w-2xl">
          <h1 className="en text-3xl font-semibold leading-tight" lang="en" style={{ fontFamily: "var(--font-en)" }}>{p.title}</h1>
          <p className="en mt-2 text-soft" lang="en">{p.subtitle}</p>
          <p className="mt-2 text-sm text-soft">Bài tự soạn để luyện đọc. Nhân vật, nghiên cứu và con số trong bài có thể là hư cấu, đừng dùng làm nguồn trích dẫn.</p>
          {exam && !done ? null : (
            <div className="mt-3 flex flex-wrap items-center gap-x-4">
              <button type="button" className="btn btn-text -ml-2" aria-pressed={vi} onClick={() => setVi(!vi)}><Languages size={18} aria-hidden /> {vi ? "Ẩn bản dịch" : "Hiện bản dịch"}</button>
              <span className="text-soft">Chạm vào từ để tra nghĩa</span>
            </div>
          )}
          <div className="mt-5 space-y-6">
            {p.paras.map((x) => {
              const hit = focus && focus.para === x.label;
              const at = hit && focus.quote ? x.text.indexOf(focus.quote) : -1;
              const plain = exam && !done;
              const T = ({ children }: { children: string }) => (plain ? <span className="en" lang="en">{children}</span> : <En>{children}</En>);
              return (
                <section key={x.label} aria-label={`Đoạn ${x.label}`} data-hit={hit && at < 0 ? "" : undefined} className={hit && at < 0 ? "rounded-lg bg-accent-soft p-3" : ""}>
                  <p className="text-[1.06rem] leading-[1.75]">
                    <strong className="mr-2">{x.label}</strong>
                    {at >= 0 ? <><T>{x.text.slice(0, at)}</T><mark><T>{focus!.quote!}</T></mark><T>{x.text.slice(at + focus!.quote!.length)}</T></> : <T>{x.text}</T>}
                  </p>
                  {vi && !plain ? <p className="mt-2 text-soft">{x.vi}</p> : null}
                </section>
              );
            })}
          </div>
          {done && p.phrases.length ? <div className="mt-12"><h2 className="text-2xl">Từ và cụm đáng giữ trong bài</h2><Phrases items={p.phrases.map((x) => ({ en: x.en, vi: x.vi, note: x.note, ex: x.ex, exVi: x.exVi }))} link={`/reading/${p.id}`} /></div> : null}
        </div>
      </article>

      <div ref={qRef} className={`px-4 py-6 pb-24 sm:px-8 lg:block lg:min-h-0 lg:overflow-y-auto lg:px-10 ${pane === "questions" ? "" : "hidden"}`}>
        <div className="mx-auto max-w-2xl">
          {done ? <div className="mb-10"><Result skill="reading" groups={groups} answers={work.answers} secs={work.secs} retry={again} /></div> : null}
          <Questions
            groups={p.groups} answers={work.answers} onAnswer={(k, v) => update({ answers: { ...work.answers, [k]: v } })}
            checked={(i) => done || work.checked.includes(part * 100 + i)}
            {...(exam ? {} : { onCheck: (i: number) => { saveMisses({ skill: "reading", title, to }, [p.groups[i]!], work.answers, work.reasons); update({ checked: [...work.checked, part * 100 + i] }); } })}
            onEvidence={show} reasons={work.reasons ?? {}} onReason={(k, r) => { update({ reasons: { ...work.reasons, [k]: r } }); setMissReason(k, r); }}
          />
          {exam && part < passages.length - 1 ? <button type="button" className="btn btn-line mt-10" onClick={() => go(part + 1)}>Sang bài {part + 2}</button> : null}
          {!exam && !done ? <p className="mt-10 text-soft">Chủ đề {topicName(p.topic).toLowerCase()}, {p.words} từ. Thời gian gợi ý {p.mins} phút, nhưng không giới hạn.</p> : null}
        </div>
      </div>
    </main>
  );
}
