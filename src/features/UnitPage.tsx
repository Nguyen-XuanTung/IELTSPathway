import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BookmarkCheck, BookmarkPlus, Check } from "lucide-react";
import type { Phrase, Unit, UnitSummary } from "@shared/schemas/learn";
import { saveCard, toExample, useCard, useCards } from "@/lib/cards";
import { useData } from "@/lib/data";
import { ccLink } from "@/lib/cc";
import { play } from "@/lib/player";
import { rememberVisit, useProgress, useProgressMap } from "@/lib/progress";
import { useRecord } from "@/lib/store";
import { AutosaveText, Back, LoadProblem, Page, PlayButton, Say, useTitle } from "@/ui/kit";
import { Dictation, ListenBox } from "@/ui/Listen";
import { En } from "@/ui/Lookup";
import { Recorder } from "@/ui/Recorder";
import { Drills } from "./Drills";
import { LanguageHints } from "./Hints";
import { Quiz } from "./Quiz";
import { themeName } from "./themes";
import { nextUnit } from "./units";

const SECTIONS = [
  ["nghe", "Nghe"], ["cum-tu", "Cụm từ"], ["mau-cau", "Mẫu câu"], ["noi", "Nói"], ["cua-ban", "Chuyện của bạn"], ["ielts", "IELTS"],
] as const;

export function phraseCard(u: Pick<Unit, "id" | "extraAudio">, p: Phrase) {
  return {
    type: "item" as const, en: p.en, vi: p.vi, note: p.pitfall ?? p.note, link: `/explore/tinh-huong/${u.id}#cum-tu`,
    examples: p.examples.map((e) => toExample(e, u.extraAudio?.src)),
  };
}

export function UnitPage() {
  const { id = "" } = useParams();
  const state = useData<Unit>(`units/${id}.json`);
  useTitle(state.data?.title);
  if (!state.data) return <Page><Back to="/explore/tinh-huong">Nghe tình huống</Back><LoadProblem state={state} /></Page>;
  return <UnitView key={id} u={state.data} />;
}

function UnitView({ u }: { u: Unit }) {
  const [progress, update] = useProgress(`unit/${u.id}`);
  const [section, setSection] = useState<string>("nghe");
  const started = useRef(!!progress);
  const body = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useRecord<{ text: string }>("draft", `unit/${u.id}`);
  const cards = useCards();
  const [savedNow, setSavedNow] = useState(false);
  const src = u.extraAudio?.src;
  const short = useMemo(() => u.scene.filter((l) => l.t && l.en.split(" ").length <= 11 && l.en.split(" ").length >= 4).slice(0, 4), [u]);
  const unsaved = u.phrases.filter((p) => !cards.some((c) => c.id === `p:${p.id}`));

  useEffect(() => {
    rememberVisit({ to: `/explore/tinh-huong/${u.id}${section === "nghe" ? "" : `#${section}`}`, title: u.title, kind: "nghe tình huống" });
  }, [u.id, u.title, section]);

  // Nhớ phần đang học dở, để lần sau mở ra đúng chỗ.
  const status = progress?.status;
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!top) return;
        setSection(top.target.id);
        if (status !== "done" && (started.current || top.target.id !== "nghe")) {
          started.current = true;
          update({ section: top.target.id });
        }
      },
      { rootMargin: "-25% 0px -60% 0px" },
    );
    body.current?.querySelectorAll("section[id]").forEach((s) => seen.observe(s));
    return () => seen.disconnect();
  }, [status, update]);

  useEffect(() => {
    const target = location.hash.slice(1);
    if (target) requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView());
  }, []);

  return (
    <Page>
      <Back to="/explore/tinh-huong">Nghe tình huống</Back>
      <header>
        <span className="plate">{themeName(u.theme)}</span>
        <h1 className="mt-3 text-4xl md:text-5xl">{u.title}</h1>
        <p className="en mt-1 text-xl text-soft" lang="en">{u.en}</p>
        {u.photo ? (
          <figure className="mt-5">
            <img src={u.photo} alt={u.alt ?? ""} width={1200} height={800} className="aspect-[3/2] w-full rounded-2xl object-cover sm:aspect-[2/1]" />
            {u.credit ? <figcaption className="mt-1 text-right text-sm text-soft">Ảnh: <a className="hover:underline" href={u.credit.url} target="_blank" rel="noreferrer">{u.credit.author}</a>, <a className="hover:underline" href={ccLink(u.credit.license)} target="_blank" rel="noreferrer">{u.credit.license}</a></figcaption> : null}
          </figure>
        ) : null}
        <p className="mt-4 text-lg">{u.setting}</p>
        <p className="mt-2 text-lg"><strong>Học xong bạn có thể:</strong> {u.goal.charAt(0).toLowerCase() + u.goal.slice(1)}</p>
      </header>

      <nav aria-label="Các phần của bài" className="-mx-4 mt-6 overflow-x-auto px-4 [scrollbar-width:none]">
        <ul className="flex w-max gap-x-1">
          {SECTIONS.map(([id, label]) => (
            <li key={id}><a href={`#${id}`} aria-current={section === id ? "true" : undefined} className={`inline-flex min-h-11 items-center rounded-lg px-3 font-semibold ${section === id ? "bg-accent-soft text-accent" : "text-soft hover:text-ink"}`}>{label}</a></li>
          ))}
        </ul>
      </nav>

      <div ref={body} className="space-y-14">
        <section id="nghe" aria-labelledby="h-nghe" className="pt-4">
          <h2 id="h-nghe" className="mb-3 text-2xl">{u.kind === "dialogue" ? "Nghe hai người nói chuyện" : u.kind === "story" ? "Nghe câu chuyện" : "Nghe bài nói"}</h2>
          <ListenBox audio={u.sceneAudio} lines={u.scene} prose={u.kind !== "dialogue"} onPlayed={() => { if (!started.current) { started.current = true; update({ section: "nghe" }); } }} />
          <h3 className="mb-4 mt-9 text-xl">Bạn nghe được gì?</h3>
          <Quiz checks={u.checks} picks={progress?.picks ?? {}} onPick={(i, k) => update({ picks: { ...(progress?.picks ?? {}), [i]: k } })} evidence={(n) => u.scene[n]} />
          {u.sceneAudio && short.length > 1 ? (
            <details className="mt-8 border-t border-line pt-3">
              <summary className="min-h-11 py-2 font-semibold text-accent">Chép chính tả {short.length} câu ngắn</summary>
              <div className="pt-2"><Dictation src={u.sceneAudio.src} lines={short} /></div>
            </details>
          ) : null}
        </section>

        <section id="cum-tu" aria-labelledby="h-cum">
          <h2 id="h-cum" className="text-2xl">Cụm từ đáng giữ lại</h2>
          <div className="rows mt-2">{u.phrases.map((p) => <PhraseBlock key={p.id} u={u} p={p} />)}</div>
        </section>

        <section id="mau-cau" aria-labelledby="h-mau">
          <h2 id="h-mau" className="text-2xl">{u.pattern.title}</h2>
          <p className="mt-2 text-lg">{u.pattern.note}</p>
          <ul className="mt-4 space-y-3 border-l-4 border-mark pl-3">
            {u.pattern.examples.map((e, i) => <Example key={i} e={e} src={src} />)}
          </ul>
          <h3 className="mt-7 text-xl">Chọn câu đúng ý</h3>
          <p className="text-soft">Nói thành tiếng trước, rồi mở câu mẫu.</p>
          <Drills items={u.pattern.drills} src={src} />
        </section>

        <section id="noi" aria-labelledby="h-noi">
          <h2 id="h-noi" className="text-2xl">Đến lượt bạn nói</h2>
          <p className="mt-1 text-soft">Mỗi tình huống có nhiều cách nói đúng. Câu mẫu chỉ là một cách.</p>
          <Drills items={u.drills} src={src} />
          {src && u.drills.every((d) => d.t) ? (
            <PlayButton tag="unit-echo" label="Nhại cả bốn câu" className="btn btn-line mt-3" onPlay={() => void play(src, u.drills.map((d) => d.t!), { tag: "unit-echo", echo: 1.3 })} />
          ) : null}
        </section>

        <section id="cua-ban" aria-labelledby="h-ban">
          <h2 id="h-ban" className="text-2xl">Chuyện của bạn</h2>
          <p className="mt-2 text-lg">{u.yourTurn.task}</p>
          <ul className="en my-3 flex flex-wrap gap-x-5 gap-y-1 text-soft" lang="en">{u.yourTurn.starters.map((s) => <li key={s}>{s}</li>)}</ul>
          <Recorder id={`unit-${u.id}`} />
          <div className="mt-4"><AutosaveText label="Viết câu chuyện của bạn bằng tiếng Anh" placeholder="Nói xong thì viết lại vài câu ở đây…" rows={5} value={draft?.text ?? ""} onSave={(text) => setDraft({ text })} /></div>
          <p className="mb-3 mt-1 text-sm text-soft">Tự lưu trên máy này.</p>
          <LanguageHints text={draft?.text ?? ""} from={u.title} />
        </section>

        <section id="ielts" aria-labelledby="h-ielts">
          <h2 id="h-ielts" className="text-2xl">Nếu gặp trong IELTS</h2>
          <p className="mt-1 text-soft">{u.ielts.part}</p>
          <p className="en mt-2 text-xl font-semibold" lang="en">{u.ielts.q}</p>
          <p className="mt-2">{u.ielts.note}</p>
          <details className="mt-2">
            <summary className="min-h-11 py-2 font-semibold text-accent">Tự trả lời rồi xem một câu trả lời tham khảo</summary>
            <p className="flex items-start gap-1 pt-1 text-lg"><span className="-mt-1.5"><Say text={u.ielts.a} src={src} t={u.ielts.t} size="sm" /></span><En>{u.ielts.a}</En></p>
            <p className="mt-1 text-soft">Đừng học thuộc. Lấy cách kể này rồi thay bằng chuyện thật của bạn.</p>
          </details>
        </section>
      </div>

      <footer className="mt-14 border-t-2 border-ink pt-6">
        {unsaved.length ? (
          <button type="button" className="btn btn-line mr-3" onClick={() => { unsaved.forEach((p) => saveCard(`p:${p.id}`, phraseCard(u, p))); setSavedNow(true); }}>
            <BookmarkPlus size={18} aria-hidden /> Lưu {unsaved.length} cụm từ để ôn
          </button>
        ) : <p className="mb-3 font-semibold text-good" role={savedNow ? "status" : undefined}>Các cụm từ của bài đã nằm trong phần Ôn tập.</p>}
        {progress?.status === "done" ? <NextUnit id={u.id} /> : (
          <button type="button" className="btn btn-main mt-3 sm:mt-0" onClick={() => update({ status: "done" })}><Check size={18} aria-hidden /> Học xong bài này</button>
        )}
      </footer>
    </Page>
  );
}

function Example({ e, src }: { e: { en: string; vi: string; t?: [number, number] }; src?: string }) {
  return (
    <li className="flex items-start gap-1">
      <span className="-mt-1.5"><Say text={e.en} src={src} t={e.t} size="sm" /></span>
      <div><p className="text-lg leading-snug"><En vi={e.vi} src={src} t={e.t}>{e.en}</En></p><p className="text-soft">{e.vi}</p></div>
    </li>
  );
}

function PhraseBlock({ u, p }: { u: Unit; p: Phrase }) {
  const { card, save, drop } = useCard(`p:${p.id}`);
  return (
    <article className="py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="en text-xl font-semibold" lang="en">{p.en}</h3>
          <p className="text-lg">{p.vi}</p>
        </div>
        <button type="button" onClick={() => (card ? drop() : save(phraseCard(u, p)))} aria-pressed={!!card} className={`btn shrink-0 px-2 ${card ? "text-good" : "text-accent"}`}>
          {card ? <BookmarkCheck size={20} aria-hidden /> : <BookmarkPlus size={20} aria-hidden />} {card ? "Đã lưu" : "Lưu"}
        </button>
      </div>
      <p className="mt-1.5">{p.note}</p>
      <ul className="mt-3 space-y-3">{p.examples.map((e, i) => <Example key={i} e={e} src={u.extraAudio?.src} />)}</ul>
      {p.pitfall ? <p className="mt-3 rounded-lg bg-bad-soft px-3 py-2"><strong>Dễ nhầm:</strong> {p.pitfall}</p> : null}
    </article>
  );
}

function NextUnit({ id }: { id: string }) {
  const { data } = useData<UnitSummary[]>("units/index.json");
  const done = useProgressMap();
  const here = data?.find((u) => u.id === id);
  const next = data && here ? nextUnit(data.filter((u) => u.id !== id), done, here.level).unit : undefined;
  return (
    <div className="mt-4">
      <p className="font-semibold text-good" role="status">Bạn đã học xong bài này.</p>
      {next ? <p className="mt-1 text-lg">Bài tiếp theo: <Link className="link font-semibold" to={`/explore/tinh-huong/${next.id}`}>{next.title}</Link></p> : null}
    </div>
  );
}
