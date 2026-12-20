import { Link } from "react-router-dom";
import { isDue } from "@shared/domain/cards";
import type { PassageSummary } from "@shared/schemas/practice";
import { useCards } from "@/lib/cards";
import { useData } from "@/lib/data";
import { dayNumber, useProgressMap, type LastVisit } from "@/lib/progress";
import { useAttempts } from "@/lib/attempts";
import { useRecord } from "@/lib/store";
import { Page, useTitle } from "@/ui/kit";
import { Row } from "@/ui/list";

const SKILLS = [
  { to: "/listening", name: "Listening", about: "Nghe từng phần, chép chính tả, nhại theo" },
  { to: "/reading", name: "Reading", about: "Luyện theo dạng câu hỏi, có bằng chứng" },
  { to: "/writing", name: "Writing", about: "Phân tích đề, lập ý, viết và sửa" },
  { to: "/speaking", name: "Speaking", about: "Part 1, 2, 3, ghi âm và phản xạ" },
  { to: "/vocabulary", name: "Từ vựng", about: "Từ thông dụng và từ theo chủ đề" },
  { to: "/grammar", name: "Ngữ pháp", about: "Tra nhanh, đúng sai rõ ràng" },
];

export function Home() {
  useTitle(undefined);
  const [last] = useRecord<LastVisit>("pref", "last");
  const due = useCards().filter((c) => isDue(c.value));
  const done = useProgressMap();
  const attempts = useAttempts();
  const reading = useData<PassageSummary[]>("reading/index.json");
  const speaking = useData<{ p2: { id: string; title: string }[] }>("speaking/index.json");
  const grammar = useData<{ items: { id: string; title: string; hook: string }[] }>("grammar/index.json");
  const day = dayNumber();
  const tried = new Set(attempts.map((a) => a.value.ref));
  const passages = (reading.data ?? []).filter((p) => !tried.has(p.id) && !p.id.startsWith("unseen"));
  const passage = passages[(day * 7) % Math.max(1, passages.length)];
  const cue = speaking.data?.p2[(day * 11) % (speaking.data.p2.length || 1)];
  const rules = (grammar.data?.items ?? []).filter((g) => !done.has(`grammar/${g.id}`));
  const rule = rules[(day * 13) % Math.max(1, rules.length)];

  return (
    <Page wide>
      <h1 className="text-3xl md:text-4xl">Bạn muốn luyện gì?</h1>
      <nav aria-label="Các kỹ năng" className="mt-5">
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {SKILLS.map((s) => (
            <li key={s.to}>
              <Link to={s.to} className="sign group">
                <span className="sign-name">{s.name}</span>
                <span className="sign-about">{s.about}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-10 grid gap-x-14 gap-y-9 md:grid-cols-2">
        <section aria-labelledby="go-on">
          <h2 id="go-on" className="text-xl">{last || due.length ? "Làm tiếp" : "Thi và ôn"}</h2>
          <ul className="rows mt-1">
            {last ? <Row to={last.to} title={last.title} sub={`Mở gần đây: ${last.kind}`} /> : null}
            {due.length ? <Row to="/review/session" title={`Ôn ${Math.min(due.length, 12)} mục đến hạn`} sub={<span className="en" lang="en">{due.slice(0, 3).map((d) => d.value.en).join(", ")}</span>} /> : null}
            <Row to="/tests" title="Thi thử" sub="Đề 40 câu có bấm giờ, đề viết và đề nói" />
            <Row to="/topics" title="Ôn theo chủ đề" sub="Từ vựng, ý tưởng, đề nói và viết của cùng một chủ đề" />
          </ul>
        </section>
        <section aria-labelledby="ideas">
          <h2 id="ideas" className="text-xl">Nếu chưa biết chọn gì</h2>
          <ul className="rows mt-1">
            {passage ? <Row to={`/reading/${passage.id}`} title={passage.title} en sub={`Bài đọc, khoảng ${passage.mins} phút`} /> : null}
            {cue ? <Row to={`/speaking/${cue.id}`} title={cue.title} sub="Speaking Part 2, nói 2 phút" /> : null}
            {rule ? <Row to={`/grammar/${rule.id}`} title={rule.title} sub="Ngữ pháp, đọc khoảng 5 phút" /> : null}
            <Row to="/explore" title="Khám phá" sub="Truyện ngắn, tình huống hằng ngày, khoa học thường thức" />
          </ul>
        </section>
      </div>
    </Page>
  );
}
