import { useState } from "react";
import { Link, NavLink, useParams } from "react-router-dom";
import { BookmarkCheck, BookmarkPlus, Repeat2 } from "lucide-react";
import { findTarget } from "@shared/domain/morph";
import { looksLikeSentence } from "@shared/domain/answers";
import type { Cue, WordEntry, WordSummary } from "@shared/schemas/learn";
import { saveCard, toExample, useCard, useCards, wordCardId } from "@/lib/cards";
import { useData } from "@/lib/data";
import { play } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { useRecord } from "@/lib/store";
import { AutosaveText, Back, Choice, Head, LoadProblem, Page, PlayButton, Say, Tabs, useTitle } from "@/ui/kit";
import { En, POS_VI, useLookup } from "@/ui/Lookup";
import { LanguageHints } from "./Hints";
import { LEARN_TABS } from "./Learn";

export const WORD_TOPICS: [string, string][] = [
  ["dong-tu", "Động từ dùng cả ngày"], ["con-nguoi", "Con người và cảm xúc"], ["hoc-lam", "Học và làm việc"],
  ["tien-nha", "Tiền bạc và nhà cửa"], ["di-lai", "Đi lại và thời gian"], ["suc-khoe", "Sức khỏe và thói quen"],
  ["y-kien", "Suy nghĩ và ý kiến"], ["the-gioi", "Thế giới quanh ta"],
];

export function WordsNav() {
  const items = [["/words", "Từ nên biết kỹ"], ["/words/thong-dung", "2.800 từ thông dụng"], ["/words/cum-tu", "Cụm từ"], ["/words/nang-cao", "Từ nâng cao"]] as const;
  return (
    <nav aria-label="Kho từ vựng" className="mb-6">
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {items.map(([to, label]) => (
          <li key={to}>
            <NavLink to={to} end={to === "/words"} className={({ isActive }) => `inline-flex min-h-11 items-center font-semibold ${isActive ? "text-ink underline decoration-accent decoration-[3px] underline-offset-8" : "text-accent hover:underline"}`}>{label}</NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Words() {
  const state = useData<WordSummary[]>("words/index.json");
  const [topic = "all", setTopic] = useRecord<string>("pref", "words-topic");
  const saved = new Set(useCards().map((c) => c.id));
  const topics = WORD_TOPICS.filter(([id]) => state.data?.some((w) => w.topic === id));
  return (
    <Page wide>
      <Tabs items={LEARN_TABS} />
      <Head title="Từ nên biết kỹ">Những từ người ta dùng cả ngày, mỗi từ có nhiều câu mẫu nghe được. Biết sâu một từ như vậy có ích hơn học lướt mười từ hiếm.</Head>
      <WordsNav />
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <Choice hideLabel label="Chủ đề" value={topic} onChange={setTopic} options={[{ value: "all", label: "Tất cả" }, ...topics.map(([value, label]) => ({ value, label }))]} />
          {topics.filter(([id]) => topic === "all" || topic === id).map(([id, label]) => (
            <section key={id} className="mt-9" aria-labelledby={`wt-${id}`}>
              <h2 id={`wt-${id}`} className="text-2xl">{label}</h2>
              <ul className="mt-2 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                {state.data!.filter((w) => w.topic === id).map((w) => (
                  <li key={w.id} className="border-b border-line">
                    <Link to={`/words/${w.id}`} className="row-link">
                      <span className="min-w-0 flex-1"><span className="en row-title text-lg font-semibold" lang="en">{w.w}</span><span className="block truncate text-soft">{w.vi}</span></span>
                      {saved.has(wordCardId(w.w)) ? <BookmarkCheck size={18} className="shrink-0 text-good" aria-label="Đã lưu để ôn" /> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Page>
  );
}

const TAG = { noi: "Khi nói chuyện", ielts: "Trong IELTS" } as const;

/** Tô đậm từ đang học trong câu ví dụ, vẫn chạm được từng chữ để tra. */
function Highlighted({ en, target, vi, src, t }: { en: string; target: string; vi: string; src?: string; t?: Cue }) {
  const open = useLookup();
  const r = findTarget(en, target);
  if (!r) return <En vi={vi} src={src} t={t}>{en}</En>;
  return (
    <>
      <En vi={vi}>{en.slice(0, r[0])}</En>
      <button type="button" lang="en" className="en mark font-semibold" onClick={(e) => open({ word: en.slice(...r).split(" ")[0]!, el: e.currentTarget })}>{en.slice(...r)}</button>
      <En vi={vi}>{en.slice(r[1])}</En>
    </>
  );
}

export function WordPage() {
  const { id = "" } = useParams();
  const state = useData<WordEntry>(`words/${id}.json`);
  useTitle(state.data?.w);
  return (
    <Page>
      <Back to="/words">Từ vựng</Back>
      {state.data ? <WordView key={id} w={state.data} /> : <LoadProblem state={state} />}
    </Page>
  );
}

const bandOf = (rank: number) => (rank <= 500 ? "500" : rank <= 1000 ? "1.000" : rank <= 2000 ? "2.000" : "2.800");

function WordView({ w }: { w: WordEntry }) {
  const [prefs] = usePrefs();
  const id = wordCardId(w.w);
  const { card, drop } = useCard(id);
  const src = w.audio?.src;
  const cues = w.examples.map((e) => e.t).filter((t): t is Cue => !!t);
  const ipa = prefs.accent === "uk" ? w.uk : w.us;
  const save = () =>
    saveCard(id, {
      type: "item", en: w.w, vi: w.vi, ipa, note: w.pitfall ?? w.note,
      examples: w.examples.map((e) => toExample(e, src)), link: `/words/${w.id}`,
    });
  return (
    <article>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="en text-5xl font-semibold" lang="en">{w.w}</h1>
          <p className="mt-2 text-soft">{POS_VI[w.pos] ?? w.pos}, mức {w.level}{w.rank ? `. Nằm trong nhóm ${bandOf(w.rank)} từ thông dụng nhất` : ""}</p>
          <div className="mt-2 flex flex-wrap gap-x-5">
            {w.us ? <span className="inline-flex items-center">Mỹ /{w.us}/ <Say text={w.w} src={src} t={w.usT} size="sm" label="Nghe giọng Mỹ" /></span> : null}
            {w.uk ? <span className="inline-flex items-center">Anh /{w.uk}/ <Say text={w.w} src={src} t={w.ukT} size="sm" label="Nghe giọng Anh" /></span> : null}
          </div>
        </div>
        <button type="button" className={`btn ${card ? "btn-line text-good" : "btn-main"}`} onClick={() => (card ? drop() : save())} aria-pressed={!!card}>
          {card ? <BookmarkCheck size={18} aria-hidden /> : <BookmarkPlus size={18} aria-hidden />} {card ? "Đã lưu để ôn" : "Lưu để ôn"}
        </button>
      </header>
      <p className="mt-5 text-2xl font-semibold">{w.vi}</p>
      <p className="mt-1.5 text-lg">{w.note}</p>
      {w.form ? <p className="mt-2 text-soft"><strong className="text-ink">Cấu tạo:</strong> {w.form}</p> : null}

      {w.collocations.length ? (
        <section className="mt-8" aria-labelledby="col">
          <h2 id="col" className="text-2xl">Hay đi cùng nhau</h2>
          <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
            {w.collocations.map((c) => (
              <li key={c.en} className="flex items-baseline justify-between gap-3 border-b border-line py-2">
                <En vi={c.vi} className="font-semibold">{c.en}</En><span className="text-right text-soft">{c.vi}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-9" aria-labelledby="ex">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="ex" className="text-2xl">Trong câu</h2>
          {src && cues.length === w.examples.length ? (
            <div className="flex flex-wrap gap-1">
              <PlayButton tag="word-all" label="Nghe cả nhóm" className="btn btn-text" onPlay={() => void play(src, cues, { tag: "word-all" })} />
              <button type="button" className="btn btn-text" onClick={() => void play(src, cues, { tag: "word-all", echo: 1.25 })}><Repeat2 size={17} aria-hidden /> Nghe và nhại</button>
            </div>
          ) : null}
        </div>
        <ul className="mt-2 space-y-4">
          {w.examples.map((e, i) => (
            <li key={i} className="flex items-start gap-1">
              <span className="-ml-2 -mt-1.5"><Say text={e.en} src={src} t={e.t} size="sm" /></span>
              <div>
                {e.tag ? <p className="text-sm font-semibold text-soft">{TAG[e.tag]}</p> : null}
                <p className="text-lg leading-snug"><Highlighted en={e.en} target={w.w} vi={e.vi} src={src} t={e.t} /></p>
                <p className="text-soft">{e.vi}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {w.pitfall ? <p className="mt-8 rounded-lg bg-bad-soft px-4 py-3 text-lg"><strong>Dễ nhầm:</strong> {w.pitfall}</p> : null}

      {w.family.length || w.near.length ? (
        <div className="mt-8 grid gap-8 sm:grid-cols-2">
          {w.family.length ? <WordList id="fam" title="Cùng họ" items={w.family} /> : null}
          {w.near.length ? <WordList id="near" title="Gần nghĩa, khác cách dùng" items={w.near} /> : null}
        </div>
      ) : null}
      <OwnSentence w={w} />
    </article>
  );
}

function OwnSentence({ w }: { w: WordEntry }) {
  const [mine, setMine] = useRecord<{ text: string }>("draft", `word/${w.id}`);
  const [showModel, setShowModel] = useState(false);
  const text = mine?.text ?? "";
  return (
    <section className="mt-10 border-t-2 border-ink pt-5" aria-labelledby="mine">
      <h2 id="mine" className="text-2xl">Câu của bạn</h2>
      {w.prompt ? <p className="mb-3 mt-1 text-lg">{w.prompt.vi}</p> : null}
      <AutosaveText label={`Đặt câu với ${w.w}`} rows={2} value={text} onSave={(t) => setMine({ text: t })} placeholder="Nói thành tiếng trước, rồi viết ra đây" />
      {text.trim().length <= 3 ? null : !findTarget(text, w.w) ? (
        <p className="mt-2 text-soft">Câu của bạn chưa có từ <span className="en" lang="en">{w.w}</span>.</p>
      ) : !looksLikeSentence(text) ? (
        <p className="mt-2 text-soft">Thử viết thành một câu trọn vẹn có chủ ngữ và động từ.</p>
      ) : (
        <div className="mt-3"><LanguageHints text={text} from={`Từ: ${w.w}`} /></div>
      )}
      {!w.prompt ? null : showModel ? <p className="mt-3 text-lg"><En>{w.prompt.en}</En></p> : (
        <button type="button" className="btn btn-text -ml-2 mt-1" onClick={() => setShowModel(true)}>Xem một câu tham khảo</button>
      )}
    </section>
  );
}

function WordList({ id, title, items }: { id: string; title: string; items: { en: string; vi: string }[] }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-xl">{title}</h2>
      <ul className="rows mt-1">{items.map((f) => <li key={f.en} className="py-2"><En className="font-semibold">{f.en}</En><span className="block text-soft">{f.vi}</span></li>)}</ul>
    </section>
  );
}

/** Lộ trình từ thông dụng theo tần suất, mỗi trang 200 từ. */
export function CommonWords() {
  const { band = "1" } = useParams();
  const n = Math.min(15, Math.max(1, Number(band) || 1));
  const state = useData<{ w: string; pos: string; vi: string; u: string; id?: string }[]>(`words/common-${n}.json`);
  const open = useLookup();
  const [hide, setHide] = useState(false);
  const saved = new Set(useCards().map((c) => c.id));
  return (
    <Page wide>
      <Tabs items={LEARN_TABS} />
      <Head title="2.800 từ thông dụng">Xếp theo tần suất trong tiếng Anh phổ thông. Che nghĩa lại, từ nào không nhớ thì chạm vào để xem và lưu.</Head>
      <WordsNav />
      <nav aria-label="Nhóm 200 từ" className="mb-4 flex flex-wrap gap-1.5">
        {Array.from({ length: 15 }, (_, i) => (
          <Link key={i} to={`/words/thong-dung/${i + 1}`} aria-current={i + 1 === n ? "page" : undefined} aria-label={`Từ thứ ${i * 200 + 1} trở đi`} className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 font-semibold ${i + 1 === n ? "bg-accent text-accent-ink" : "bg-surface text-soft hover:text-ink"}`}>{i * 200 + 1}</Link>
        ))}
      </nav>
      <label className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" className="size-5 accent-(--accent)" checked={hide} onChange={(e) => setHide(e.target.checked)} /> Che nghĩa tiếng Việt</label>
      {!state.data ? <LoadProblem state={state} /> : (
        <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {state.data.map((w) => (
            <li key={w.w} className="border-b border-line">
              <button type="button" className="row-link w-full text-left" onClick={(e) => open({ word: w.w, el: e.currentTarget })}>
                <span className="min-w-0 flex-1"><span className="en row-title text-lg font-semibold" lang="en">{w.w}</span>{hide ? null : <span className="block text-soft">{w.vi}</span>}</span>
                {saved.has(wordCardId(w.w)) ? <BookmarkCheck size={18} className="shrink-0 text-good" aria-label="Đã lưu để ôn" /> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-soft">Thứ tự tần suất: New General Service List 1.2 (Browne, Culligan, Phillips), giấy phép CC BY-SA 4.0. Nghĩa tiếng Việt do dự án soạn.</p>
    </Page>
  );
}
