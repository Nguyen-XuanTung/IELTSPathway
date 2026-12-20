import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { isDue } from "@shared/domain/cards";
import { LEVELS, type Level, type UnitSummary } from "@shared/schemas/learn";
import { useCards } from "@/lib/cards";
import { useData } from "@/lib/data";
import { LEVEL_LABEL, usePrefs } from "@/lib/prefs";
import { pickForToday, useProgressMap, type LastVisit } from "@/lib/progress";
import { useRecord } from "@/lib/store";
import { LoadProblem, Page, useTitle } from "@/ui/kit";
import { clock } from "@/ui/Listen";
import { themeName } from "./themes";
import { nextUnit } from "./units";

interface Brief {
  id: string;
  title: string;
  level: string;
  dur?: number;
  hook?: string;
  words?: number;
}

export function Today() {
  useTitle("Hôm nay");
  const units = useData<UnitSummary[]>("units/index.json");
  const listens = useData<Brief[]>("listen/index.json");
  const reads = useData<Brief[]>("read/index.json");
  const [prefs, setPrefs] = usePrefs();
  const [last] = useRecord<LastVisit>("pref", "last");
  const done = useProgressMap();
  const cards = useCards();
  if (!units.data) return <Page><LoadProblem state={units} /></Page>;

  const { unit, resuming } = nextUnit(units.data, done, prefs.level);
  const due = cards.filter((c) => isDue(c.value));
  const listen = pickForToday(listens.data ?? [], "listen", done);
  const read = pickForToday(reads.data ?? [], "read", done);
  const doneCount = units.data.filter((u) => done.get(`unit/${u.id}`)?.status === "done").length;
  const date = new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <Page wide>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="text-2xl first-letter:uppercase">{date}</h1>
        <label className="flex items-center gap-2 text-soft">
          Trình độ
          <select className="field w-auto font-semibold" value={prefs.level} onChange={(e) => setPrefs({ level: e.target.value as Level })}>
            {LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l].name} ({l})</option>)}
          </select>
        </label>
      </div>

      {unit ? (
        <section aria-labelledby="lesson" className="overflow-hidden rounded-2xl bg-surface shadow-lift md:grid md:grid-cols-[1.15fr_1fr]">
          {unit.photo ? <img src={unit.photo} alt={unit.alt ?? ""} width={1200} height={800} className="aspect-[3/2] w-full object-cover md:h-full md:min-h-96" /> : <div className="hidden bg-sunken md:block" />}
          <div className="flex flex-col items-start p-5 sm:p-7 md:justify-center">
            <span className="plate">{themeName(unit.theme)}</span>
            <h2 id="lesson" className="mt-3 text-3xl md:text-4xl">{unit.title}</h2>
            <p className="en mt-1 text-lg text-soft" lang="en">{unit.en}</p>
            <p className="mt-3 text-lg">{unit.goal}</p>
            <Link to={`/learn/${unit.id}${resuming?.section ? `#${resuming.section}` : ""}`} className="btn btn-main mt-5 text-lg">
              {resuming ? "Học tiếp" : "Bắt đầu học"} <ArrowRight size={19} aria-hidden />
            </Link>
            <p className="mt-3 text-soft">Mức {unit.level}. {unit.kind === "dialogue" ? "Hội thoại" : unit.kind === "story" ? "Câu chuyện" : "Bài nói"} dài {clock(unit.dur)}.</p>
          </div>
        </section>
      ) : null}

      <div className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
        <section aria-labelledby="review">
          <h2 id="review" className="text-xl">Ôn lại</h2>
          {due.length ? (
            <>
              <p className="mt-1 text-soft">{due.length} mục đến lúc ôn, trong đó có <span className="en text-ink" lang="en">{due.slice(0, 3).map((d) => d.value.en).join(", ")}</span>.</p>
              <Link to="/review/session" className="btn btn-line mt-3">Ôn {Math.min(due.length, 12)} mục</Link>
            </>
          ) : (
            <p className="mt-1 text-soft">{cards.length ? "Chưa có gì đến hạn. Mai quay lại nhé." : "Chạm vào một từ trong bài rồi chọn “Lưu để ôn”, từ đó sẽ xuất hiện ở đây đúng lúc bạn sắp quên."}</p>
          )}
        </section>
        <section aria-labelledby="more">
          <h2 id="more" className="text-xl">Thêm một chút</h2>
          <ul className="rows mt-1">
            {listen ? <li><Link className="row-link" to={`/listen/${listen.id}`}><span className="flex-1"><span className="row-title block font-semibold">{listen.title}</span><span className="text-soft">Nghe {listen.dur ? clock(listen.dur) : ""}, mức {listen.level}</span></span><ArrowRight size={18} aria-hidden className="text-soft" /></Link></li> : null}
            {read ? <li><Link className="row-link" to={`/read/${read.id}`}><span className="flex-1"><span className="row-title block font-semibold" lang="en">{read.title}</span><span className="text-soft">Đọc khoảng {Math.max(1, Math.round((read.words ?? 200) / 110))} phút, mức {read.level}</span></span><ArrowRight size={18} aria-hidden className="text-soft" /></Link></li> : null}
            {last && !last.to.startsWith(`/learn/${unit?.id}`) ? <li><Link className="row-link" to={last.to}><span className="flex-1"><span className="row-title block font-semibold">{last.title}</span><span className="text-soft">Mở gần đây nhất: {last.kind}</span></span><ArrowRight size={18} aria-hidden className="text-soft" /></Link></li> : null}
          </ul>
        </section>
      </div>
      {doneCount > 0 ? <p className="mt-10 text-soft">Bạn đã học {doneCount} trên {units.data.length} bài. <Link className="link" to="/learn">Xem tất cả bài học</Link></p> : <p className="mt-10 text-soft">Muốn tự chọn bài khác? <Link className="link" to="/learn">Xem tất cả bài học</Link></p>}
    </Page>
  );
}
