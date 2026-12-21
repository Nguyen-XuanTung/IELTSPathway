import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BookmarkCheck, BookmarkPlus, Search } from "lucide-react";
import { findTarget, lemmaCandidates } from "@shared/domain/morph";
import { looksLikeSentence } from "@shared/domain/answers";
import { markAnswer } from "@shared/domain/practice";
import type { WordSummary } from "@shared/schemas/learn";
import { saveCard, useCard, useCards, wordCardId } from "@/lib/cards";
import type { Credit } from "@/lib/cc";
import { useData } from "@/lib/data";
import { usePrefs } from "@/lib/prefs";
import { rememberVisit } from "@/lib/progress";
import { useRecord } from "@/lib/store";
import { AutosaveText, Back, Head, LoadProblem, Missing, Page, Say, useTitle } from "@/ui/kit";
import { POS_VI, useLookup } from "@/ui/Lookup";
import { Block, Long, Pick, Row } from "@/ui/list";
import { LanguageHints } from "./Hints";
import { PhotoWords, WordOne } from "./Openers";
import { Collocations, Contrast, DeviceGroup, Family, Highlighted, MoreExamples, PronByPos, useFound, WordHead, type FamilyItem, type Found } from "./WordParts";
import { Phrases } from "./practice/Phrases";

interface TopicIndex {
  topic: string;
  name: string;
  n: number;
}
const WORD_LEVEL: Record<string, string> = { 1: "Thông dụng", 2: "Mở rộng", 3: "Chuyên sâu" };

interface Word {
  id: string;
  w: string;
  pos: string;
  vi: string;
  /** 1 thông dụng, 2 mở rộng, 3 chuyên sâu. Cách tính ở scripts/lib/difficulty.ts. */
  lv: 1 | 2 | 3;
  /** Số bài đọc của trang có từ này. */
  seen: number;
  reg: string;
  us: string;
  uk: string;
  ex: { en: string; vi: string }[];
  col: string[];
  fam: FamilyItem[];
  near: { en: string; vi: string }[];
  para: string[];
  err: string;
  hook?: string;
  gap?: string;
  gapA?: string;
  /** Ảnh chụp cho từ cụ thể, có ghi nguồn. */
  photo?: { src: string; alt: string; credit: Credit };
  pron?: [label: string, us: string, uk: string][];
}
const FUNCTION_TOPICS = ["task1", "linking_cohesion", "hedging_modality", "academic_paraphrasing", "speaking_phrasal_verbs"];

export function Vocabulary() {
  const topics = useData<TopicIndex[]>("vocab/index.json");
  const deep = useData<WordSummary[]>("words/index.json");
  const saved = useCards().length;
  const open = useLookup();
  const [q, setQ] = useState("");
  return (
    <Page wide>
      <Head title="Từ vựng" />
      <form className="flex max-w-2xl gap-2" role="search" onSubmit={(e) => { e.preventDefault(); const w = q.trim().toLowerCase(); if (w) open({ word: lemmaCandidates(w)[0] ?? w }); }}>
        <input type="search" className="field en text-lg" lang="en" autoCapitalize="off" aria-label="Tra một từ tiếng Anh" placeholder="Tra một từ" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="btn btn-main" aria-label="Tra từ"><Search size={19} aria-hidden /></button>
      </form>
      <section aria-labelledby="today" className="mt-8 border-t-[3px] border-[var(--sk)] pt-6">
        <h2 id="today" className="sr-only">Từ của hôm nay</h2>
        <WordOne wide />
      </section>
      <div className="mt-10 grid gap-x-14 gap-y-10 md:grid-cols-2">
        <section aria-labelledby="freq">
          <h2 id="freq" className="text-2xl">Học theo độ thông dụng</h2>
          <ul className="rows mt-1">
            <Row to="/vocabulary/thong-dung/1" title="1.000 từ gặp nhiều nhất" sub="Nền của mọi câu tiếng Anh, nên chắc trước tiên" />
            <Row to="/vocabulary/thong-dung/6" title="Từ 1.001 đến 2.000" sub="Đủ để hiểu phần lớn chuyện hằng ngày" />
            <Row to="/vocabulary/thong-dung/11" title="Từ 2.001 đến 2.800" sub="Gặp nhiều khi đọc báo và nghe tin" />
            <Row to="/vocabulary/hoc-ky" title="Từ quen mà khó dùng đúng" sub={deep.data ? <span className="en" lang="en">{deep.data.slice(0, 5).map((w) => w.w).join(", ")}</span> : "Mỗi từ có nhiều câu mẫu nghe được"} side={deep.data ? `${deep.data.length} từ` : null} />
            <Row to="/bai-tap/vocabulary" title="Bài tập từ vựng" sub="Chọn từ đúng ngữ cảnh, từng lượt 20 câu" />
            <Row to="/review" title="Ôn từ đã lưu" side={`${saved} mục`} />
          </ul>
        </section>
        <section aria-labelledby="use">
          <h2 id="use" className="text-2xl">Học để dùng ngay</h2>
          <ul className="rows mt-1">
            <Row to="/vocabulary/cum-tu" title="Cụm từ hay dùng" sub="Cụm động từ, kết hợp từ và thành ngữ phổ biến" />
            {(topics.data ?? []).filter((t) => FUNCTION_TOPICS.includes(t.topic)).map((t) => <Row key={t.topic} to={`/vocabulary/chu-de/${t.topic}`} title={t.name} side={`${t.n} từ`} />)}
          </ul>
        </section>
      </div>
      <Block id="photo" title="Nhớ bằng hình" note="Từ chỉ thứ nhìn thấy được thì nhớ bằng ảnh nhanh hơn. Mỗi ngày bốn từ."><PhotoWords /></Block>
      <Block id="topics" title="Theo chủ đề IELTS" note="Mỗi từ có phát âm, câu ví dụ, kết hợp từ, từ gần nghĩa và lỗi hay gặp.">
        {!topics.data ? <LoadProblem state={topics} /> : (
          <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {topics.data.filter((t) => !FUNCTION_TOPICS.includes(t.topic)).map((t) => <Row key={t.topic} line to={`/vocabulary/chu-de/${t.topic}`} title={t.name} side={`${t.n} từ`} />)}
          </ul>
        )}
      </Block>
    </Page>
  );
}

export function VocabTopic() {
  const { topic = "" } = useParams();
  const index = useData<TopicIndex[]>("vocab/index.json");
  const state = useData<Word[]>(`vocab/${topic}.json`);
  const name = index.data?.find((t) => t.topic === topic)?.name ?? "Từ vựng";
  const saved = new Set(useCards().map((c) => c.id));
  const [level, setLevel] = useState("");
  const [hide, setHide] = useState(false);
  const list = (state.data ?? []).filter((w) => !level || w.lv === Number(level));
  useEffect(() => {
    if (index.data) rememberVisit({ to: `/vocabulary/chu-de/${topic}`, title: `Từ vựng ${name.toLowerCase()}`, kind: "từ vựng" });
  }, [topic, name, index.data]);
  return (
    <Page wide>
      <Back to="/vocabulary">Từ vựng</Back>
      <Head title={name} />
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Pick label="Mức từ" value={level} onChange={setLevel} options={[["", "Mọi từ"], ...Object.entries(WORD_LEVEL)]} />
            <label className="inline-flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" className="size-5 accent-(--accent)" checked={hide} onChange={(e) => setHide(e.target.checked)} /> Che nghĩa để tự nhớ</label>
          </div>
          <Long key={level} items={list} step={48} className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {(w) => (
              <li key={w.id} className="flex items-center border-b border-line">
                <span className="-ml-2"><Say text={w.w} size="sm" /></span>
                <Link to={`/vocabulary/chu-de/${topic}/${w.id}`} className="row-link min-w-0 flex-1">
                  <span className="min-w-0 flex-1"><span className="en row-title text-lg font-semibold" lang="en">{w.w}</span>{hide ? null : <span className="line-clamp-2 block text-soft">{w.vi}</span>}</span>
                  {saved.has(wordCardId(w.w)) ? <BookmarkCheck size={18} className="shrink-0 text-good" aria-label="Đã lưu để ôn" /> : null}
                </Link>
              </li>
            )}
          </Long>
        </>
      )}
    </Page>
  );
}

const REG: Record<string, string> = { both: "", writing: "hay dùng khi viết", speaking: "hay dùng khi nói", formal: "trang trọng", informal: "thân mật", academic: "học thuật" };

export function VocabWord() {
  const { topic = "", id = "" } = useParams();
  const found = useFound(topic, id);
  const state = useData<Word[]>(`vocab/${topic}.json`);
  const topicName = useData<TopicIndex[]>("vocab/index.json").data?.find((t) => t.topic === topic)?.name;
  const at = state.data?.findIndex((w) => w.id === id) ?? -1;
  const w = state.data?.[at];
  useTitle(w?.w);
  if (!w) return <Page><Back to={`/vocabulary/chu-de/${topic}`}>Danh sách từ</Back>{state.data ? <Missing /> : <LoadProblem state={state} />}</Page>;
  const prev = state.data![at - 1];
  const next = state.data![at + 1];
  return (
    <Page>
      <Back to={`/vocabulary/chu-de/${topic}`}>Danh sách từ</Back>
      <WordView key={w.id} w={w} link={`/vocabulary/chu-de/${topic}/${w.id}`} found={found} {...(topicName ? { topicName } : {})} />
      <nav aria-label="Từ khác" className="mt-10 flex justify-between gap-3 border-t border-line pt-4">
        {prev ? <Link className="btn btn-text -ml-2" to={`/vocabulary/chu-de/${topic}/${prev.id}`}>← <span className="en" lang="en">{prev.w}</span></Link> : <span />}
        {next ? <Link className="btn btn-text" to={`/vocabulary/chu-de/${topic}/${next.id}`}><span className="en" lang="en">{next.w}</span> →</Link> : null}
      </nav>
    </Page>
  );
}

function WordView({ w, link, found, topicName }: { w: Word; link: string; found: Found[]; topicName?: string }) {
  const [prefs] = usePrefs();
  const id = wordCardId(w.w);
  const { card, drop } = useCard(id);
  const ipa = prefs.accent === "uk" ? w.uk : w.us;
  const [gap, setGap] = useState("");
  const [checked, setChecked] = useState(false);
  const [mine, setMine] = useRecord<{ text: string }>("draft", `word/${w.id}`);
  const text = mine?.text ?? "";
  const ok = checked && w.gapA ? markAnswer({ type: "sentence_completion" }, { accepted: [w.gapA] }, gap) === "right" : false;
  const save = () => saveCard(id, { type: "item", en: w.w, vi: w.vi, ...(ipa ? { ipa } : {}), ...(w.err ? { note: w.err } : {}), examples: w.ex, link });
  const texts = [...w.ex, ...found].map((e) => e.en);
  const saveButton = (compact: boolean) => (
    <button type="button" className={compact ? `inline-flex size-10 items-center justify-center rounded-full hover:bg-accent-soft ${card ? "text-good" : "text-accent"}` : `btn ${card ? "btn-line text-good" : "btn-main"}`} aria-pressed={!!card} aria-label={compact ? (card ? "Đã lưu để ôn" : "Lưu để ôn") : undefined} onClick={() => (card ? drop() : save())}>
      {card ? <BookmarkCheck size={18} aria-hidden /> : <BookmarkPlus size={18} aria-hidden />}{compact ? null : card ? " Đã lưu để ôn" : " Lưu để ôn"}
    </button>
  );
  return (
    <article>
      <WordHead
        word={w.w}
        kicker={topicName ? <>Từ vựng · {topicName}</> : "Từ vựng"}
        pos={<>{POS_VI[w.pos] ?? w.pos}{REG[w.reg] ? `, ${REG[w.reg]}` : ""}</>}
        ipa={[...(w.us ? [{ label: "Mỹ", text: w.us, say: <Say text={w.w} accent="us" size="sm" label="Nghe giọng Mỹ" /> }] : []), ...(w.uk ? [{ label: "Anh", text: w.uk, say: <Say text={w.w} accent="uk" size="sm" label="Nghe giọng Anh" /> }] : [])]}
        vi={w.vi}
        note={w.hook ? <p className="mt-2 text-soft">Hình dung: {w.hook.replace(/^./, (c) => c.toLowerCase())}</p> : null}
        {...(w.photo ? { photo: w.photo } : {})}
        actions={(compact) => <>{saveButton(compact)}{compact ? <><Say text={w.w} size="sm" /><DeviceGroup compact texts={texts} tag={`ex:${w.id}`} /></> : null}</>}
      />
      <PronByPos pron={w.pron} />
      <section className="mt-9" aria-labelledby="ex">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="ex" className="text-2xl">Trong câu</h2>
          <DeviceGroup texts={w.ex.map((e) => e.en)} tag={`ex:${w.id}`} />
        </div>
        <ul className="mt-2 space-y-4">
          {w.ex.map((e) => (
            <li key={e.en} className="flex items-start gap-1"><span className="-ml-2 -mt-1.5"><Say text={e.en} size="sm" /></span><p className="text-lg leading-snug"><Highlighted en={e.en} target={w.w} vi={e.vi} /><span className="block text-base text-soft">{e.vi}</span></p></li>
          ))}
        </ul>
      </section>
      <MoreExamples items={found} target={w.w} />
      <div className="mt-9 grid gap-x-10 gap-y-8 sm:grid-cols-2">
        <Collocations id="col" title="Hay đi cùng nhau" items={w.col.map((en) => ({ en }))} target={w.w} />
        <Collocations id="para" title="Nói cách khác" items={w.para.map((en) => ({ en }))} target={w.w} />
      </div>
      <Contrast word={w.w} vi={w.vi} items={w.near} />
      <Family items={w.fam} />
      {w.err ? <p className="mt-8 rounded-lg bg-bad-soft px-4 py-3 text-lg"><strong>Dễ sai:</strong> {w.err}</p> : null}
      {w.gap && w.gapA ? (
        <form className="mt-9" onSubmit={(e) => { e.preventDefault(); if (gap.trim()) setChecked(true); }}>
          <h2 className="text-2xl">Tự nhớ lại</h2>
          <p className="en mt-2 text-lg leading-[2.6rem]" lang="en">
            {w.gap.split(/_{3,}/)[0]}<input className="field inline-block h-10 min-h-10 w-44 px-2.5 py-1 align-middle" aria-label="Từ còn thiếu" autoCapitalize="off" autoComplete="off" spellCheck={false} value={gap} onChange={(e) => { setGap(e.target.value); setChecked(false); }} />{w.gap.split(/_{3,}/)[1]}
          </p>
          <button type="submit" className="btn btn-line mt-2" disabled={!gap.trim()}>Kiểm tra</button>
          {checked ? <p className={`mt-2 font-semibold ${ok ? "text-good" : "text-bad"}`} role="status">{ok ? "Đúng rồi." : <>Chưa đúng. Cần điền: <span className="en" lang="en">{w.gapA}</span></>}</p> : null}
        </form>
      ) : null}
      <section className="mt-10 border-t-2 border-ink pt-5" aria-labelledby="mine">
        <h2 id="mine" className="text-2xl">Câu của bạn</h2>
        <p className="mb-2 mt-1 text-soft">Đọc to các câu trên vài lần, rồi viết một câu về chuyện của chính bạn.</p>
        <AutosaveText label={`Đặt câu với ${w.w}`} rows={2} value={text} onSave={(t) => setMine({ text: t })} placeholder="Write your own sentence" />
        {text.trim().length < 4 ? null : !findTarget(text, w.w) ? <p className="mt-2 text-soft">Câu của bạn chưa có <span className="en" lang="en">{w.w}</span>.</p> : !looksLikeSentence(text) ? <p className="mt-2 text-soft">Thử viết thành một câu trọn vẹn có chủ ngữ và động từ.</p> : <div className="mt-3"><LanguageHints text={text} from={`Từ: ${w.w}`} /></div>}
      </section>
    </article>
  );
}


/* ------------------------------ Cụm từ ------------------------------ */

interface Phrase {
  id: string;
  en: string;
  vi: string;
  level: string;
  col: string[];
  ex: { en: string; vi: string }[];
  err: string;
}
interface PhraseGroup {
  id: string;
  name: string;
  n: number;
}

export function PhraseTopics() {
  const index = useData<PhraseGroup[]>("phrases/index.json");
  return (
    <Page wide>
      <Back to="/vocabulary">Từ vựng</Back>
      <Head title="Cụm từ hay dùng">Người ta nói theo cụm chứ không ghép từng từ. Học cả cụm thì vừa đúng vừa nhanh hơn.</Head>
      {!index.data ? <LoadProblem state={index} /> : (
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">{index.data.map((t) => <Row key={t.id} line to={`/vocabulary/cum-tu/${t.id}`} title={t.name} side={`${t.n} cụm`} />)}</ul>
      )}
    </Page>
  );
}

export function PhraseTopic() {
  const { topic = "" } = useParams();
  const state = useData<Phrase[]>(`phrases/${topic}.json`);
  const name = useData<PhraseGroup[]>("phrases/index.json").data?.find((t) => t.id === topic)?.name ?? "Cụm từ";
  const [q, setQ] = useSearchParams();
  const page = Math.max(0, Number(q.get("trang") ?? 1) - 1);
  const size = 15;
  const all = state.data ?? [];
  const shown = all.slice(page * size, page * size + size);
  return (
    <Page>
      <Back to="/vocabulary/cum-tu">Cụm từ</Back>
      <Head title={name} />
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <Phrases link={`/vocabulary/cum-tu/${topic}`} items={shown.map((p) => ({ en: p.en, vi: p.vi, note: p.err, ex: p.ex[0]?.en, exVi: p.ex[0]?.vi }))} />
          {all.length > size ? (
            <nav aria-label="Trang" className="mt-6 flex items-center gap-2">
              <button type="button" className="btn btn-line" disabled={page === 0} onClick={() => { setQ({ trang: String(page) }); window.scrollTo(0, 0); }}>Trước</button>
              <button type="button" className="btn btn-line" disabled={(page + 1) * size >= all.length} onClick={() => { setQ({ trang: String(page + 2) }); window.scrollTo(0, 0); }}>Tiếp</button>
              <span className="text-soft">{page * size + 1} đến {Math.min(all.length, (page + 1) * size)} trên {all.length}</span>
            </nav>
          ) : null}
        </>
      )}
    </Page>
  );
}
