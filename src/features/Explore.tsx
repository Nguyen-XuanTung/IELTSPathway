import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Check, ExternalLink, Languages } from "lucide-react";
import { useData } from "@/lib/data";
import { speakWithDevice, stop, usePlayer } from "@/lib/player";
import { rememberVisit, useProgress, useProgressMap } from "@/lib/progress";
import { Back, Head, LoadProblem, Page, useTitle } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import { Block, Long, Pick, Row } from "@/ui/list";
import { Phrases } from "./practice/Phrases";

interface Item {
  id: string;
  kind: "story" | "serial" | "world" | "whatif";
  title: string;
  hook: string;
  level: string;
  words: number;
}
interface Index {
  items: Item[];
  serials: { id: string; title: string; premise: string; chapters: { id: string; title: string }[] }[];
}

export function Explore() {
  const index = useData<Index>("explore/index.json");
  const n = (k: Item["kind"]) => index.data?.items.filter((i) => i.kind === k).length;
  return (
    <Page wide>
      <Head title="Khám phá">Đọc và nghe cho vui, không có bài kiểm tra bắt buộc. Gặp nhiều tiếng Anh vừa sức là cách nhẹ nhất để lên trình.</Head>
      <div className="grid gap-x-14 gap-y-10 md:grid-cols-2">
        <section aria-labelledby="hear"><h2 id="hear" className="text-xl">Nghe</h2><ul className="rows mt-1">
          <Row to="/explore/tinh-huong" title="Tình huống hằng ngày" sub="Gọi món, xin lỗi, làm việc nhóm. Có âm thanh và lời thoại" side="12 bài" />
          <Row to="/explore/video" title="Video từ các kênh uy tín" sub="BBC, TED-Ed và các kênh khoa học, mở trên YouTube" />
        </ul></section>
        <section aria-labelledby="read"><h2 id="read" className="text-xl">Đọc</h2><ul className="rows mt-1">
          <Row to="/explore/kho/story" title="Truyện ngắn" sub="Mỗi truyện đọc trong hai ba phút" side={n("story") ? `${n("story")} truyện` : null} />
          <Row to="/explore/truyen-dai" title="Truyện nhiều kỳ" sub="Theo một câu chuyện qua bảy chương" side={index.data ? `${index.data.serials.length} truyện` : null} />
          <Row to="/explore/kho/world" title="Thế giới vận hành ra sao" sub="Khoa học, công nghệ, đời sống giải thích dễ hiểu" side={n("world") ? `${n("world")} bài` : null} />
          <Row to="/explore/kho/whatif" title="Điều gì xảy ra nếu…" sub="Những câu hỏi giả định để tập suy luận" side={n("whatif") ? `${n("whatif")} bài` : null} />
        </ul></section>
      </div>
    </Page>
  );
}

const KIND: Record<string, string> = { story: "Truyện ngắn", world: "Thế giới vận hành ra sao", whatif: "Điều gì xảy ra nếu…", serial: "Truyện nhiều kỳ" };
const LEVELS: [string, string][] = [["", "Mọi độ khó"], ["A2", "Dễ (A2)"], ["B1", "Vừa (B1)"], ["B2", "Khá khó (B2)"], ["C1", "Khó (C1)"]];

export function ExploreList() {
  const { kind = "story" } = useParams();
  const index = useData<Index>("explore/index.json");
  const done = useProgressMap();
  const [q, setQ] = useSearchParams();
  const level = q.get("muc") ?? "";
  const list = (index.data?.items ?? []).filter((i) => i.kind === kind && (!level || i.level === level));
  return (
    <Page>
      <Back to="/explore">Khám phá</Back>
      <Head title={KIND[kind] ?? "Khám phá"} />
      {!index.data ? <LoadProblem state={index} /> : (
        <>
          <div className="flex"><Pick label="Độ khó" value={level} onChange={(v) => setQ(v ? { muc: v } : {}, { replace: true })} options={LEVELS.filter(([l]) => !l || index.data!.items.some((i) => i.kind === kind && i.level === l))} /></div>
          <Long key={kind + level} items={list} step={20}>{(i) => <Row key={i.id} to={`/explore/${i.id}`} en title={i.title} sub={i.hook} side={<>{i.level}{done.get(`read/${i.id}`)?.status === "done" ? <Check size={16} className="ml-auto text-good" aria-label="Đã đọc" /> : null}</>} />}</Long>
          <p className="mt-6 text-sm text-soft">Độ khó được ước lượng tự động từ độ dài câu và số từ hiếm.</p>
        </>
      )}
    </Page>
  );
}

export function Serials() {
  const index = useData<Index>("explore/index.json");
  const done = useProgressMap();
  return (
    <Page>
      <Back to="/explore">Khám phá</Back>
      <Head title="Truyện nhiều kỳ" />
      {!index.data ? <LoadProblem state={index} /> : (
        <ul className="rows">
          {index.data.serials.map((s) => {
            const next = s.chapters.find((c) => done.get(`read/${c.id}`)?.status !== "done") ?? s.chapters[0]!;
            const read = s.chapters.filter((c) => done.get(`read/${c.id}`)?.status === "done").length;
            return (
              <li key={s.id} className="py-5">
                <h2 className="en text-xl font-semibold" lang="en" style={{ fontFamily: "var(--font-en)" }}>{s.title}</h2>
                <p className="mt-1 text-soft">{s.premise}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-4"><Link className="btn btn-line" to={`/explore/${next.id}`}>{read ? `Đọc tiếp chương ${s.chapters.indexOf(next) + 1}` : "Đọc chương 1"}</Link><span className="text-soft">{read ? `Đã đọc ${read} trên ${s.chapters.length} chương` : `${s.chapters.length} chương`}</span></p>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}

interface Article extends Item {
  paras: { en: string; vi: string }[];
  terms: { en: string; vi: string; note?: string }[];
  next?: { id: string; title: string };
  versions?: { level: string; paras: { en: string; vi: string }[] }[];
}

export function ArticlePage() {
  const { id = "" } = useParams();
  const state = useData<Article>(`explore/${id}.json`);
  if (!state.data) return <Page><Back to="/explore">Khám phá</Back><LoadProblem state={state} /></Page>;
  return <ArticleView key={id} a={state.data} />;
}

function ArticleView({ a }: { a: Article }) {
  const [p, setProgress] = useProgress(`read/${a.id}`);
  const [vi, setVi] = useState(false);
  const [version, setVersion] = useState(0);
  const player = usePlayer();
  useTitle(a.title);
  useEffect(() => rememberVisit({ to: `/explore/${a.id}`, title: a.title, kind: "bài đọc thêm" }), [a.id, a.title]);
  useEffect(() => () => stop(), []);
  const paras = a.versions?.[version]?.paras ?? a.paras;
  const back = a.kind === "serial" ? "/explore/truyen-dai" : `/explore/kho/${a.kind}`;
  return (
    <Page>
      <Back to={back}>{KIND[a.kind]}</Back>
      <h1 className="en text-4xl font-semibold leading-tight" lang="en" style={{ fontFamily: "var(--font-en)" }}>{a.title}</h1>
      <p className="mt-2 text-lg text-soft">{a.hook}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-3">
        <button type="button" className="btn btn-text -ml-2" aria-pressed={vi} onClick={() => setVi(!vi)}><Languages size={18} aria-hidden /> {vi ? "Ẩn bản dịch" : "Hiện bản dịch"}</button>
        <button type="button" className="btn btn-text" onClick={() => (player.tag === "article" && player.status !== "idle" ? stop() : speakWithDevice(paras.map((x) => x.en).join(" "), "article"))}>{player.tag === "article" && player.status !== "idle" ? "Dừng đọc" : "Nghe bằng giọng máy"}</button>
        {a.versions ? <Pick label="Bản viết" value={String(version)} onChange={(v) => setVersion(Number(v))} options={a.versions.map((x, i): [string, string] => [String(i), `Bản mức ${x.level}`])} /> : null}
      </div>
      <div className="mt-5 space-y-5">
        {paras.map((x) => <div key={x.en}><p className="text-[1.12rem] leading-[1.8]"><En vi={x.vi}>{x.en}</En></p>{vi && x.vi ? <p className="mt-1.5 text-soft">{x.vi}</p> : null}</div>)}
      </div>
      {a.terms.length ? <Block id="terms" title="Từ trong bài"><Phrases items={a.terms} link={`/explore/${a.id}`} /></Block> : null}
      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        {p?.status === "done" ? <span className="inline-flex items-center gap-1.5 font-semibold text-good"><Check size={18} aria-hidden /> Đã đọc xong</span> : <button type="button" className="btn btn-main" onClick={() => setProgress({ status: "done" })}>Đọc xong</button>}
        {a.next ? <Link className="btn btn-line" to={`/explore/${a.next.id}`}>Chương sau: <span className="en" lang="en">{a.next.title}</span></Link> : null}
      </div>
    </Page>
  );
}

interface Video {
  id: string;
  title: string;
  channel: string;
  about: string;
}

export function Videos() {
  const state = useData<Video[]>("explore/videos.json");
  const [q, setQ] = useSearchParams();
  const channel = q.get("kenh") ?? "";
  const list = (state.data ?? []).filter((v) => !channel || v.channel === channel);
  return (
    <Page>
      <Back to="/explore">Khám phá</Back>
      <Head title="Video từ các kênh uy tín">Mở trên YouTube. Nên bật phụ đề tiếng Anh, xem một lượt không dừng, rồi xem lại những đoạn chưa rõ.</Head>
      {!state.data ? <LoadProblem state={state} /> : (
        <>
          <div className="flex"><Pick label="Kênh" value={channel} onChange={(v) => setQ(v ? { kenh: v } : {}, { replace: true })} options={[["", "Mọi kênh"], ...[...new Set(state.data.map((v) => v.channel))].map((c): [string, string] => [c, c])]} /></div>
          <Long key={channel} items={list} step={20}>
            {(v) => (
              <li key={v.id}>
                <a className="row-link" href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer">
                  <span className="min-w-0 flex-1"><span className="en row-title block text-[1.08rem] font-semibold leading-snug" lang="en">{v.title}</span><span className="mt-0.5 block text-soft">{v.channel}</span></span>
                  <ExternalLink size={18} aria-label="Mở ở tab mới" className="shrink-0 text-soft" />
                </a>
              </li>
            )}
          </Long>
        </>
      )}
    </Page>
  );
}
