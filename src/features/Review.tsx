import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { clozeOf, isDue, isSecure, nextTask, review, type ReviewCard, type TaskKind } from "@shared/domain/cards";
import type { FsrsRating } from "@shared/domain/fsrs";
import { saveCard, useCards } from "@/lib/cards";
import { read, remove, useList, useRecord, write } from "@/lib/store";
import { Back, Choice, Head, Page, Tabs, useTitle } from "@/ui/kit";
import { En } from "@/ui/Lookup";
import type { Mistake } from "./Hints";
import { ReviewTask } from "./ReviewTask";
import type { QType } from "@shared/schemas/practice";
import { QTYPES } from "@shared/domain/qtypes";
import type { Miss } from "@/lib/attempts";

const SESSION = 12;
export const REVIEW_TABS = [
  { to: "/review", label: "Ôn tập", end: true },
  { to: "/saved", label: "Đã lưu", end: true },
  { to: "/saved/so-loi", label: "Sổ lỗi" },
];

const daysUntil = (iso: string) => Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
const byDue = (a: { value: ReviewCard }, b: { value: ReviewCard }) => a.value.memory.dueAt.localeCompare(b.value.memory.dueAt);

export function ReviewHome() {
  const cards = useCards();
  const due = cards.filter((c) => isDue(c.value));
  const next = cards.filter((c) => !isDue(c.value)).sort(byDue)[0];
  const n = Math.min(SESSION, due.length);
  return (
    <Page>
      <Head title="Ôn tập" />
      <Tabs items={REVIEW_TABS} />
      {cards.length === 0 ? (
        <div className="text-lg">
          <p>Chưa có gì để ôn. Khi luyện, chạm vào một từ rồi chọn “Lưu để ôn”, hoặc bấm dấu trang cạnh cụm từ bạn thích. Ứng dụng sẽ hỏi lại đúng lúc bạn sắp quên.</p>
          <Link className="btn btn-main mt-4" to="/">Chọn phần để luyện</Link>
        </div>
      ) : due.length ? (
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
          <p className="text-lg"><strong>{due.length} mục</strong> đến lúc ôn. Mỗi lượt tối đa {SESSION} mục.</p>
          <p className="en mt-2 text-xl leading-relaxed text-soft" lang="en">{[...due].sort(byDue).slice(0, 8).map((c) => c.value.type === "sentence" ? `${c.value.en.split(" ").slice(0, 4).join(" ")}…` : c.value.en).join(" · ")}{due.length > 8 ? " …" : ""}</p>
          <Link className="btn btn-main mt-5 text-lg" to="/review/session">Ôn {n} mục</Link>
        </div>
      ) : (
        <p className="text-lg">
          Hôm nay không còn gì đến hạn.
          {next ? <> Mục gần nhất là <span className="en font-semibold" lang="en">{next.value.en}</span>, {daysUntil(next.value.memory.dueAt) === 1 ? "vào ngày mai" : `sau ${daysUntil(next.value.memory.dueAt)} ngày nữa`}.</> : null}
        </p>
      )}
      <section className="mt-11" aria-labelledby="how">
        <h2 id="how" className="text-xl">Cách ôn ở đây</h2>
        <p className="mt-1 text-soft">Cùng một từ, mỗi lần gặp lại khó hơn một chút. Nhớ được thì lần sau xa hơn, quên thì gặp lại vào ngày mai.</p>
        <ol className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([name, en, note], i) => (
            <li key={name} className="border-t-2 pt-3" style={{ borderColor: `color-mix(in srgb, var(--accent) ${40 + i * 20}%, var(--line))` }}>
              <p className="font-semibold">{i + 1}. {name}</p>
              <p className="en mt-1.5 text-lg" lang="en">{en}</p>
              <p className="mt-0.5 text-soft">{note}</p>
            </li>
          ))}
        </ol>
      </section>
    </Page>
  );
}

/** Bốn mức hỏi của phần ôn, minh họa bằng cùng một từ. */
const STEPS: [name: string, en: string, note: string][] = [
  ["Nhận ra nghĩa", "borrow", "chọn nghĩa: mượn"],
  ["Điền vào câu", "Can I ____ your pen?", "nhìn câu, nhớ ra từ"],
  ["Nghe ra", "“Can I borrow your pen?”", "nghe câu, gõ từ bị che"],
  ["Tự dùng", "I borrowed my sister's bike.", "đặt một câu của mình"],
];

interface Item {
  id: string;
  task: TaskKind;
}
const buildQueue = (cards: { id: string; value: ReviewCard }[]): Item[] =>
  cards.filter((c) => isDue(c.value)).sort(byDue).slice(0, SESSION).map((c) => ({ id: c.id, task: nextTask(c.value) }));

export function ReviewSession() {
  useTitle("Ôn tập");
  const all = useCards();
  // Hàng đợi chốt lúc mở phiên, để thẻ vừa trả lời không tự biến mất giữa chừng.
  const [queue, setQueue] = useState<Item[]>(() => buildQueue(all));
  const total = useRef(queue.length);
  const [missed, setMissed] = useState<string[]>([]);
  const [count, setCount] = useState(0);
  const item = queue[0];
  const card = item ? read<ReviewCard>("card", item.id) : undefined;

  useEffect(() => {
    if (item && !card) setQueue((q) => q.slice(1));
  }, [item, card]);

  if (!total.current) return <Page><Back to="/review">Ôn tập</Back><h1 className="text-3xl">Không có gì đến hạn</h1><p className="mt-2 text-lg">Mục bạn lưu sẽ quay lại đây đúng lúc sắp quên. <Link className="link" to="/saved">Xem mục đã lưu</Link></p></Page>;
  if (!item || !card) {
    const restart = () => {
      const q = buildQueue(all);
      total.current = q.length;
      setMissed([]);
      setCount(0);
      setQueue(q);
    };
    return (
      <Page>
        <h1 className="text-3xl">Xong lượt này</h1>
        <p className="mt-2 text-lg">Bạn vừa ôn {total.current} mục.{missed.length ? " Những mục dưới đây còn lỏng, ngày mai sẽ gặp lại:" : " Nhớ được hết."}</p>
        <ul className="rows mt-3">
          {missed.map((id) => {
            const c = read<ReviewCard>("card", id);
            return c ? <li key={id} className="py-2.5"><En className="text-lg font-semibold">{c.en}</En><span className="block text-soft">{c.vi}</span></li> : null;
          })}
        </ul>
        <div className="mt-6 flex flex-wrap gap-2">
          {all.some((c) => isDue(c.value)) ? <button type="button" className="btn btn-main" onClick={restart}>Ôn tiếp</button> : null}
          <Link className="btn btn-line" to="/">Về trang chủ</Link>
        </div>
      </Page>
    );
  }
  const grade = (rating: FsrsRating) => {
    const again = missed.includes(item.id);
    // Gặp lại trong cùng phiên chỉ để luyện, không tính thêm vào lịch ôn.
    if (!again) write("card", item.id, review(card, item.task, rating));
    if (rating === 1) {
      if (!again) setMissed([...missed, item.id]);
      setQueue([...queue.slice(1), { id: item.id, task: clozeOf(card).length ? "cloze" : card.type === "sentence" ? "recall" : "meaning" }]);
    } else setQueue(queue.slice(1));
    setCount(count + 1);
  };
  return (
    <Page>
      <div className="mb-6 flex items-center gap-4">
        <Link to="/review" className="btn btn-text -ml-2">Dừng</Link>
        <progress className="bar flex-1" max={count + queue.length} value={count} aria-label="Tiến độ lượt ôn" />
        <span className="text-soft">Còn {queue.length}</span>
      </div>
      <ReviewTask key={`${item.id}-${count}`} card={card} task={item.task} others={all.map((c) => c.value)} onGrade={grade} />
    </Page>
  );
}

export function Saved() {
  const cards = useCards();
  const [q, setQ] = useState("");
  const needle = q.toLowerCase();
  const shown = cards.filter((c) => `${c.value.en} ${c.value.vi}`.toLowerCase().includes(needle)).sort((a, b) => b.value.addedAt.localeCompare(a.value.addedAt));
  return (
    <Page>
      <Head title="Đã lưu">{cards.length ? `${cards.length} mục.` : "Chưa lưu mục nào."}</Head>
      <Tabs items={REVIEW_TABS} />
      {cards.length > 8 ? <input type="search" className="field mb-3" aria-label="Lọc mục đã lưu" placeholder="Lọc theo từ hoặc nghĩa" value={q} onChange={(e) => setQ(e.target.value)} /> : null}
      <ul className="rows">
        {shown.slice(0, 300).map(({ id, value: c }) => (
          <li key={id} className="flex items-start gap-2 py-3">
            <div className="min-w-0 flex-1">
              {c.link ? <Link to={c.link} className="en text-lg font-semibold hover:text-accent" lang="en">{c.en}</Link> : <span className="en text-lg font-semibold" lang="en">{c.en}</span>}
              <p className="text-soft">{c.vi}</p>
              <p className="text-sm text-soft">{isSecure(c) ? "Nhớ chắc. " : ""}{isDue(c) ? "Đến lúc ôn" : `Ôn lại sau ${daysUntil(c.memory.dueAt)} ngày`}</p>
            </div>
            <button type="button" className="btn btn-text text-soft" aria-label={`Bỏ ${c.en}`} onClick={() => confirm(`Bỏ “${c.en}” khỏi phần ôn? Lịch sử ôn của mục này cũng mất.`) && remove("card", id)}>Bỏ</button>
          </li>
        ))}
      </ul>
      {shown.length > 300 ? <p className="mt-3 text-soft">Đang hiện 300 mục mới nhất. Dùng ô lọc để tìm mục cũ hơn.</p> : null}
    </Page>
  );
}

export function Mistakes() {
  const list = [...useList<Mistake>("mistake")].sort((a, b) => b.value.at.localeCompare(a.value.at));
  const misses = [...useList<Miss>("miss")].sort((a, b) => b.value.at.localeCompare(a.value.at));
  const [tab = "bai", setTab] = useRecord<string>("pref", "mistake-tab");
  const none = !list.length && !misses.length;
  return (
    <Page>
      <Head title="Sổ lỗi">{none ? "Chưa có lỗi nào. Câu làm sai ở Reading, Listening, Ngữ pháp và lỗi viết bạn tự xác nhận sẽ nằm ở đây." : "Đọc lại vì sao mình sai, rồi làm lại. Câu nào làm đúng sẽ tự rời khỏi sổ."}</Head>
      <Tabs items={REVIEW_TABS} />
      {none ? <Link className="btn btn-main" to="/">Chọn phần để luyện</Link> : (
        <>
          <Choice hideLabel label="Loại lỗi" value={tab} onChange={setTab} options={[{ value: "bai", label: `Câu làm sai (${misses.length})` }, { value: "viet", label: `Lỗi viết (${list.length})` }]} />
          <div className="mt-5">{tab === "bai" ? <Misses items={misses} /> : <WritingMistakes list={list} />}</div>
        </>
      )}
    </Page>
  );
}

function Misses({ items }: { items: { id: string; value: Miss }[] }) {
  if (!items.length) return <p>Chưa có câu nào. Chấm từng nhóm câu hay nộp cả bài, câu sai đều vào đây.</p>;
  const groups = new Map<string, typeof items>();
  for (const m of items) groups.set(`${m.value.skill}/${m.value.type}`, [...(groups.get(`${m.value.skill}/${m.value.type}`) ?? []), m]);
  return (
    <>
      {[...groups].sort((a, b) => b[1].length - a[1].length).map(([key, list]) => {
        const [skill = "", type = ""] = key.split("/");
        return (
          <details key={key} className="group border-b border-line" open={groups.size === 1}>
            <summary className="flex min-h-14 items-center justify-between gap-3 py-2"><span><strong className="text-[1.08rem]">{QTYPES[type as QType]?.en ?? type}</strong><span className="block text-soft">{skill === "reading" ? "Reading, " : skill === "listening" ? "Listening, " : "Bài tập ngắn, "}{list.length} câu</span></span><ChevronDown size={20} aria-hidden className="shrink-0 text-soft transition-transform group-open:rotate-180" /></summary>
            {skill === "practice" ? null : <p className="pb-1"><Link className="link" to={`/${skill}/dang/${type}`}>Xem cách làm và luyện dạng này</Link></p>}
            <ul className="rows">
              {list.slice(0, 60).map(({ id, value: m }) => (
                <li key={id} className="py-4">
                  <p className="en text-lg" lang="en">{m.prompt.replace("____", "……")}</p>
                  <p className="mt-1">Bạn chọn: <span className="en text-bad" lang="en">{m.given}</span></p>
                  <p>Đáp án: <strong className="en" lang="en">{m.answer}</strong></p>
                  <p className="mt-1">{m.why}</p>
                  <p className="mt-1 text-sm text-soft">{m.reason ? `${m.reason}. ` : ""}Từ bài: <Link className="link" to={m.to}>{m.title}</Link></p>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </>
  );
}

function WritingMistakes({ list }: { list: { id: string; value: Mistake }[] }) {
  const cards = new Set(useCards().map((c) => c.id));
  if (!list.length) return <p>Chưa có lỗi viết nào. Khi viết, bấm “Tìm lỗi hay gặp”, chỗ nào đúng là lỗi của bạn thì ghi lại.</p>;
  return (
      <ul className="rows">
        {list.map(({ id, value: m }) => {
          const cardId = `m:${id}`;
          // Chỉ đưa vào ôn khi gợi ý là một cụm tiếng Anh thay thế được, không phải lời chỉ dẫn.
          const fixable = !!m.right && !/[(+]|[^\p{ASCII}]/u.test(m.right) && m.sentence.includes(m.wrong);
          return (
            <li key={id} className="py-4">
              <p className="en text-lg" lang="en"><span className="text-bad line-through">{m.wrong}</span>{m.right ? <> → <strong>{m.right}</strong></> : null}</p>
              <p>{m.why}</p>
              <p className="text-sm text-soft">Từ bài: {m.from}. Câu gốc: <span className="en" lang="en">{m.sentence}</span></p>
              <div className="flex flex-wrap gap-2">
                {cards.has(cardId) ? <span className="inline-flex min-h-11 items-center font-semibold text-good">Đã có trong phần ôn</span> : fixable ? (
                  <button type="button" className="btn btn-text -ml-2" onClick={() => saveCard(cardId, { type: "sentence", en: m.sentence.replace(m.wrong, m.right), vi: `Viết lại cho đúng: “${m.sentence}”`, note: m.why, examples: [] })}>Đưa vào phần ôn</button>
                ) : null}
                <button type="button" className="btn btn-text text-soft" onClick={() => remove("mistake", id)}>Xóa</button>
              </div>
            </li>
          );
        })}
      </ul>
  );
}
