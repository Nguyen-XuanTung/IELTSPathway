import { Link, useParams } from "react-router-dom";
import { useData } from "@/lib/data";
import { Back, Head, LoadProblem, Page, Say } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import { Block, Row } from "@/ui/list";
import { bandName } from "./Reading";

interface Topic {
  id: string;
  name: string;
  title: string;
  about: string;
  angles: string[];
  collocations: string[];
  views: string[];
  pro: string[];
  con: string[];
  causes: string[];
  effects: string[];
  solutions: string[];
  ideas: string[];
  vocab: number;
  p1: { id: string; name: string; n: number }[];
  p3: number;
  writing: { id: string; title: string; band: string }[];
  reading: { id: string; title: string; vi: string; band: string }[];
}

export function Topics() {
  const index = useData<{ id: string; name: string; n: number; writing: number; speaking: number }[]>("topics/index.json");
  return (
    <Page wide>
      <Head title="Ôn theo chủ đề">Một chủ đề, đủ từ vựng, ý tưởng, đề nói, đề viết và bài đọc. Hợp khi bạn muốn học sâu một mảng thay vì nhảy qua lại.</Head>
      {!index.data ? <LoadProblem state={index} /> : (
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">{index.data.map((t) => <div key={t.id} className="border-b border-line"><Row to={`/topics/${t.id}`} title={t.name} /></div>)}</ul>
      )}
    </Page>
  );
}

export function TopicPage() {
  const { id = "" } = useParams();
  const state = useData<Topic>(`topics/${id}.json`);
  const ideas = useData<{ id: string; name: string; n: number }[]>("ideas/index.json").data ?? [];
  if (!state.data) return <Page><Back to="/topics">Các chủ đề</Back><LoadProblem state={state} /></Page>;
  const t = state.data;
  const sides: [string, string[]][] = [["Ủng hộ", t.pro], ["Phản đối", t.con], ["Nguyên nhân", t.causes], ["Hệ quả", t.effects], ["Giải pháp", t.solutions]];
  return (
    <Page>
      <Back to="/topics">Các chủ đề</Back>
      <Head title={t.name}>{t.title}</Head>
      <p className="text-lg">{t.about}</p>
      <Block id="do" title="Luyện chủ đề này" className="mt-8">
        <ul className="rows">
          {t.vocab ? <Row to={`/vocabulary/chu-de/${t.id}`} title="Từ vựng" side={`${t.vocab} từ`} /> : null}
          {t.p1.map((p) => <Row key={p.id} to={`/speaking/${p.id}`} title={`Speaking Part 1: ${p.name}`} side={`${p.n} câu`} />)}
          {t.p3 ? <Row to={`/speaking/p3-${t.id}`} title="Speaking Part 3" side={`${t.p3} câu`} /> : null}
          {ideas.filter((i) => t.ideas.includes(i.id)).map((i) => <Row key={i.id} to={`/writing/y-tuong/${i.id}`} title={`Ý tưởng: ${i.name}`} side={`${i.n} ý`} />)}
          {t.writing.map((w) => <Row key={w.id} to={`/writing/${w.id}`} title={w.title} sub="Writing Task 2" side={bandName(w.band)} />)}
          {t.reading.map((r) => <Row key={r.id} to={`/reading/${r.id}`} en title={r.title} sub={`Reading: ${r.vi}`} side={bandName(r.band)} />)}
        </ul>
      </Block>
      <Block id="angles" title="Đề hay hỏi gì"><ul className="space-y-2">{t.angles.map((a) => <li key={a} className="flex gap-2.5"><span aria-hidden className="text-accent">•</span><span>{a}</span></li>)}</ul></Block>
      <Block id="col" title="Cụm từ nên có trong túi"><ul className="grid gap-x-10 sm:grid-cols-2">{t.collocations.map((c) => <li key={c} className="flex items-center justify-between border-b border-line py-1"><En className="font-semibold">{c}</En><Say text={c} size="sm" /></li>)}</ul></Block>
      <Block id="ideas" title="Nhìn từ nhiều phía" note="Chọn ý nào bạn thật sự thấy đúng và giải thích được bằng ví dụ của mình.">
        <div className="space-y-6">{sides.map(([name, items]) => items.length ? <section key={name}><h3 className="text-lg">{name}</h3><ul className="mt-1 space-y-2">{items.map((i) => <li key={i}>{i}</li>)}</ul></section> : null)}</div>
      </Block>
      <p className="mt-9"><Link className="link" to="/topics">Chọn chủ đề khác</Link></p>
    </Page>
  );
}
