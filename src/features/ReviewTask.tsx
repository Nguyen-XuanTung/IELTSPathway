import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Play } from "lucide-react";
import { diffWords, judge, looksLikeSentence, type Verdict } from "@shared/domain/answers";
import { clozeOf, type ReviewCard, type TaskKind } from "@shared/domain/cards";
import type { FsrsRating } from "@shared/domain/fsrs";
import { findTarget } from "@shared/domain/morph";
import { play } from "@/lib/player";
import { Say } from "@/ui/kit";
import { En } from "@/ui/Lookup";

const ASK: Record<TaskKind, string> = {
  meaning: "Cụm này nghĩa là gì?",
  cloze: "Điền chỗ trống",
  listen: "Nghe rồi gõ phần còn thiếu",
  recall: "Nói bằng tiếng Anh thế nào?",
  use: "Tự đặt một câu",
};
const FILLER = ["đổi ý vào phút cuối", "chờ lâu hơn dự kiến", "để dành cho lần sau", "nói chuyện với người lạ", "làm cho xong việc", "quên mang theo", "đi đường vòng"];
/** Đáp án sai cho từ đơn, viết theo lối giải nghĩa từ điển để không lộ đáp án đúng. */
const WORD_FILLER = ["khoản tiền phải trả đều hằng tháng", "làm cho nhỏ lại hoặc ít đi", "xảy ra cùng một lúc với việc khác", "nơi có nhiều người qua lại", "kế hoạch đã thống nhất từ trước", "giữ lại để dùng về sau", "khác hẳn so với bình thường"];
const isWord = (s: string) => !/\s/.test(s.trim());
const firstLetters = (s: string) => s.split(" ").map((w) => w[0] + "·".repeat(Math.max(0, w.length - 1))).join("  ");

/** Một câu hỏi ôn. Điểm ghi vào lịch ôn luôn đến từ câu trả lời, không từ một nút tự khai. */
export function ReviewTask({ card, task, others, onGrade }: { card: ReviewCard; task: TaskKind; others: ReviewCard[]; onGrade: (r: FsrsRating) => void }) {
  const [text, setText] = useState("");
  const [hinted, setHinted] = useState(false);
  const [result, setResult] = useState<Verdict | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const seed = card.log.length + card.en.length;

  const cloze = useMemo(() => {
    const list = clozeOf(card).filter((c) => task !== "listen" || c.example.src);
    return list[seed % Math.max(1, list.length)];
  }, [card, task, seed]);
  const gap = cloze ? cloze.example.en.slice(...cloze.range).replace(/^'\w*\s*/, "") : "";
  const gapStart = cloze ? cloze.range[1] - gap.length : 0;

  const options = useMemo(() => {
    // Ưu tiên nghĩa của mục khác cùng loại (từ đơn với từ đơn, cụm với cụm), thiếu mới lấy thêm câu soạn sẵn.
    const saved = [...new Set(others.filter((o) => o.type === "item" && isWord(o.en) === isWord(card.en)).map((o) => o.vi))].filter((v) => v !== card.vi);
    const pool = saved.length >= 3 ? saved : [...new Set([...saved, ...(isWord(card.en) ? WORD_FILLER : FILLER)])];
    const wrong = [...new Set([0, 1, 2].map((i) => pool[(seed + i) % pool.length]!))];
    wrong.splice(seed % (wrong.length + 1), 0, card.vi);
    return wrong;
  }, [others, card.vi, card.en, seed]);

  useEffect(() => {
    if (result) next.current?.focus();
  }, [result]);
  const sayGap = () => {
    if (cloze?.example.src && cloze.example.t) void play(cloze.example.src, [cloze.example.t], { tag: "review" });
  };
  useEffect(() => {
    if (task === "listen") sayGap();
    // Chỉ tự phát một lần khi câu hỏi hiện ra.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (task === "use") return setResult("right");
    if (card.type === "sentence") {
      const d = diffWords(text, card.en);
      return setResult(d.right === d.total && d.tokens.length === d.total ? "right" : d.right >= d.total * 0.75 ? "close" : "wrong");
    }
    if (task === "recall") {
      return setResult(judge(text, [card.en, card.en.replace(/\s+(?:someone|something|\+.*)$/i, ""), card.en.replace(/^be\s+/i, ""), card.en.replace(/^to\s+/i, "")]));
    }
    return setResult(judge(text, gap));
  };
  const rating: FsrsRating = result === "right" ? (hinted ? 2 : 3) : result === "close" ? 2 : 1;
  const expected = task === "meaning" ? card.vi : task === "recall" ? card.en : gap;
  const example = cloze?.example ?? card.examples[0];
  const inGap = task === "cloze" || task === "listen";

  return (
    <section aria-labelledby="ask">
      <h1 id="ask" className="text-xl text-soft">{task === "meaning" && isWord(card.en) ? "Từ này nghĩa là gì?" : ASK[task]}</h1>

      {task === "meaning" ? (
        <>
          <p className="my-4 flex items-center gap-2"><span className="en text-4xl font-semibold" lang="en">{card.en}</span><Say text={card.en} /></p>
          <div className="space-y-2">
            {options.map((o) => {
              const right = picked && o === card.vi;
              const wrong = picked === o && o !== card.vi;
              return (
                <button key={o} type="button" disabled={!!picked} onClick={() => { setPicked(o); setResult(o === card.vi ? "right" : "wrong"); }}
                  className={`block min-h-12 w-full rounded-lg border-[1.5px] px-4 py-2.5 text-left text-lg ${right ? "border-good bg-good-soft" : wrong ? "border-bad bg-bad-soft" : "border-line bg-surface enabled:hover:border-accent"}`}>{o}</button>
              );
            })}
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          {inGap && cloze ? (
            <>
              {task === "listen" ? <button type="button" className="btn btn-line mt-4" onClick={sayGap}><Play size={17} aria-hidden /> Nghe lại</button> : null}
              <p className="en my-4 text-2xl leading-relaxed" lang="en">
                {cloze.example.en.slice(0, gapStart)}
                {result ? <mark className="font-semibold">{gap}</mark> : <span className="border-b-[3px] border-accent px-1 text-accent"><span className="sr-only">chỗ trống</span>{hinted ? firstLetters(gap) : "\u2003\u2003\u2003\u2003"}</span>}
                {cloze.example.en.slice(cloze.range[1])}
              </p>
              {task === "cloze" || result ? <p className="mb-4 text-lg text-soft">{cloze.example.vi || card.vi}</p> : null}
            </>
          ) : null}
          {task === "recall" ? (
            <>
              <p className="my-4 text-2xl font-semibold">{card.vi}</p>
              {hinted && !result ? <p className="en mb-3 text-lg text-accent" lang="en">{firstLetters(card.en)}</p> : null}
            </>
          ) : null}
          {task === "use" ? (
            <>
              <p className="my-4"><span className="en text-3xl font-semibold" lang="en">{card.en}</span><span className="block text-lg text-soft">{card.vi}</span></p>
              <textarea className="field en text-lg" lang="en" rows={2} aria-label="Câu của bạn" value={text} disabled={!!result} placeholder="Một câu về chính bạn" onChange={(e) => setText(e.target.value)} />
              {text.trim().length > 6 && !findTarget(text, card.en) ? <p className="mt-2 text-soft">Câu cần có <span className="en" lang="en">{card.en}</span>.</p> : null}
            </>
          ) : (
            <input className="field en text-xl" lang="en" autoCapitalize="off" autoComplete="off" spellCheck={false} aria-label="Câu trả lời của bạn" value={text} disabled={!!result} onChange={(e) => setText(e.target.value)} />
          )}
          {result ? null : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="submit" className="btn btn-main" disabled={task === "use" ? !findTarget(text, card.en) || !looksLikeSentence(text) : !text.trim()}>{task === "use" ? "So với câu mẫu" : "Kiểm tra"}</button>
              {task !== "use" && !hinted ? <button type="button" className="btn btn-text" onClick={() => setHinted(true)}>Gợi ý chữ đầu</button> : null}
              <button type="button" className="btn btn-text text-soft" onClick={() => setResult("wrong")}>Mình quên rồi</button>
            </div>
          )}
        </form>
      )}

      {result ? (
        <div className="mt-6 border-t border-line pt-4" role="status">
          {task === "use" && result === "right" ? (
            <p className="text-lg font-semibold">Đặt câu của bạn cạnh câu mẫu bên dưới. Cách dùng có giống không?</p>
          ) : (
            <p className={`text-lg font-semibold ${result === "wrong" ? "text-bad" : "text-good"}`}>
              {result === "right" ? (hinted ? "Đúng, nhờ gợi ý." : "Đúng rồi.") : result === "close" ? "Gần đúng. Để ý chính tả: " : "Đáp án: "}
              {result === "right" ? null : <span className={task === "meaning" ? "" : "en"}>{expected}</span>}
            </p>
          )}
          {card.type === "item" ? <p className="mt-2"><span className="en text-xl font-semibold" lang="en">{card.en}</span> <span className="text-soft">{card.ipa ? `/${card.ipa}/` : ""}</span> {card.vi}</p> : null}
          {example ? (
            <div className="mt-2 flex items-start gap-1">
              <span className="-ml-2 -mt-1.5"><Say text={example.en} src={example.src} t={example.t} size="sm" /></span>
              {inGap ? <span className="text-soft">Nghe cả câu rồi nói lại một lần.</span> : <div><En vi={example.vi}>{example.en}</En><p className="text-soft">{example.vi}</p></div>}
            </div>
          ) : null}
          {card.note ? <p className="mt-2 text-soft">{card.note}</p> : null}
          <div className="mt-5 flex flex-wrap gap-2">
            {task === "use" && result === "right" ? (
              <>
                <button ref={next} type="button" className="btn btn-main" onClick={() => onGrade(3)}>Dùng giống rồi</button>
                <button type="button" className="btn btn-line" onClick={() => onGrade(2)}>Chưa chắc lắm</button>
                <button type="button" className="btn btn-line" onClick={() => onGrade(1)}>Mình dùng sai</button>
              </>
            ) : (
              <>
                <button ref={next} type="button" className="btn btn-main" onClick={() => onGrade(rating)}>Tiếp tục</button>
                {result === "right" && !hinted ? <button type="button" className="btn btn-text" onClick={() => onGrade(4)}>Quá dễ, hẹn xa hơn</button> : null}
              </>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
