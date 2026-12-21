import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { isDue, type ReviewCard } from "@shared/domain/cards";
import { useCards } from "@/lib/cards";
import type { LastVisit } from "@/lib/progress";
import { useList, useRecord } from "@/lib/store";
import { HadLeft } from "@/ui/Figure";
import { DeskArt, SkillGlyph, type SkillKey } from "@/ui/HomeArt";
import { Page, useTitle } from "@/ui/kit";
import { CueOne, FixOne, JudgeOne, ListenOne, WordOne } from "./Openers";

interface Part {
  key: SkillKey | "test" | "more";
  to: string;
  name: string;
  about: string;
  links: [string, string][];
}
const SKILLS: Part[] = [
  { key: "listen", to: "/listening", name: "Listening", about: "Nghe từng phần, chép lại lời", links: [["/listening/bai?phan=1", "Part 1"], ["/listening/bai?phan=2", "Part 2"], ["/listening/bai?phan=3", "Part 3"], ["/listening/bai?phan=4", "Part 4"], ["/listening/chinh-ta", "Chép chính tả"]] },
  { key: "read", to: "/reading", name: "Reading", about: "Đọc bài, làm đủ dạng câu hỏi", links: [["/reading", "Theo dạng"], ["/reading/bai", "Bài đọc"], ["/reading/ky-nang", "Kỹ năng"]] },
  { key: "write", to: "/writing", name: "Writing", about: "Tìm ý, lập luận, viết trọn bài", links: [["/writing/task-1", "Task 1"], ["/writing/task-2", "Task 2"], ["/writing/y-tuong", "Tìm ý"], ["/writing/cau", "Viết câu"]] },
  { key: "speak", to: "/speaking", name: "Speaking", about: "Trả lời, ghi âm, nghe lại", links: [["/speaking/part-1", "Part 1"], ["/speaking/part-2", "Part 2"], ["/speaking/part-3", "Part 3"], ["/speaking/phan-xa", "Phản xạ"]] },
];
const TOOLS: Part[] = [
  { key: "vocab", to: "/vocabulary", name: "Từ vựng", about: "Từ theo chủ đề, có câu thật", links: [["/vocabulary#topics", "Chủ đề"], ["/vocabulary/thong-dung", "Từ thông dụng"], ["/vocabulary/cum-tu", "Cụm từ"]] },
  { key: "gram", to: "/grammar", name: "Ngữ pháp", about: "Tra nhanh, có hình đối chiếu", links: [["/grammar", "Tra nhanh"], ["/bai-tap/grammar", "Bài tập"]] },
  { key: "test", to: "/tests", name: "Thi thử", about: "Đề bốn kỹ năng, có bấm giờ", links: [["/tests#listening", "Nghe"], ["/tests#reading", "Đọc"], ["/tests#writing", "Viết"], ["/tests#speaking", "Nói"]] },
  { key: "more", to: "/explore", name: "Khám phá", about: "Truyện ngắn, chuyện đời thường", links: [["/topics", "Ôn theo chủ đề"]] },
];

/** Một mục như dòng trong mục lục tạp chí: vạch màu, hình, tên, một câu nói rõ có gì, rồi các lối tắt. */
function Entry({ p }: { p: Part }) {
  const id = `s-${p.key}`;
  return (
    <section aria-labelledby={id} className={`sk-${p.key} sk-rule flex flex-col pt-3`}>
      <Link to={p.to} className="group flex items-start gap-3">
        <SkillGlyph of={p.key} />
        <span className="min-w-0">
          <h2 id={id} className="text-[1.65rem] leading-tight group-hover:text-[var(--sk)] sm:text-3xl">{p.name}</h2>
          <span className="mt-1 hidden text-soft sm:block">{p.about}</span>
        </span>
      </Link>
      {p.links.length ? <ul className="mt-1.5 flex flex-wrap gap-x-4">
        {p.links.map(([path, label]) => <li key={path}><Link to={path} className="inline-flex min-h-10 items-center font-semibold text-[var(--sk)] underline decoration-1 underline-offset-4 hover:decoration-2">{label}</Link></li>)}
      </ul> : null}
    </section>
  );
}

/** Dải đầu trang: việc đang dở và thứ cần ôn. Chưa có gì thì nói rõ chỗ này để làm gì. */
function Resume({ last, due, misses }: { last: LastVisit | undefined; due: { value: ReviewCard }[]; misses: number }) {
  const cell = "group flex min-h-16 items-center gap-3 py-3";
  return (
    <ul className="mt-5 grid border-y border-line sm:grid-cols-2 sm:divide-x sm:divide-line">
      <li className="border-b border-line sm:border-b-0 sm:pr-6">
        {last ? (
          <Link to={last.to} className={cell}>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-soft">Đang làm dở, {last.kind}</span><span className="block truncate text-lg font-semibold group-hover:text-accent">{last.title}</span></span>
            <ChevronRight size={20} aria-hidden className="row-go shrink-0 text-soft group-hover:text-accent" />
          </Link>
        ) : <p className={`${cell} text-soft`}>Bài bạn đang làm dở sẽ nằm ở đây.</p>}
      </li>
      <li className="sm:pl-6">
        {due.length ? (
          <Link to="/review/session" className={cell}>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-soft">Đến lúc ôn{misses ? `, và ${misses} câu trong Sổ lỗi` : ""}</span><span className="block truncate text-lg font-semibold group-hover:text-accent">Ôn {Math.min(due.length, 12)} mục: <span className="en" lang="en">{due.slice(0, 3).map((d) => d.value.en).join(", ")}</span></span></span>
            <ChevronRight size={20} aria-hidden className="row-go shrink-0 text-soft group-hover:text-accent" />
          </Link>
        ) : misses ? (
          <Link to="/saved/so-loi" className={cell}><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-soft">Chưa có thẻ nào đến hạn</span><span className="block truncate text-lg font-semibold group-hover:text-accent">Xem lại {misses} câu trong Sổ lỗi</span></span><ChevronRight size={20} aria-hidden className="row-go shrink-0 text-soft group-hover:text-accent" /></Link>
        ) : <p className={`${cell} text-soft`}>Từ bạn lưu sẽ hiện ở đây khi đến lúc ôn.</p>}
      </li>
    </ul>
  );
}

interface Taste { name: string; to: string; sk: SkillKey; el: ReactNode }
const TASTES: Taste[][] = [
  [
    { name: "Nghe một câu", to: "/listening", sk: "listen", el: <div className="board rounded-xl p-5"><ListenOne /></div> },
    { name: "Một từ có ảnh", to: "/vocabulary", sk: "vocab", el: <WordOne /> },
  ],
  [
    { name: "Đúng hay sai", to: "/reading", sk: "read", el: <JudgeOne /> },
    { name: "Sửa một câu", to: "/writing", sk: "write", el: <div className="oly rounded-xl border border-line p-5"><FixOne /></div> },
  ],
  [
    { name: "Đề nói hôm nay", to: "/speaking", sk: "speak", el: <div className="rounded-xl border border-line bg-surface p-5"><CueOne /></div> },
    { name: "Một điểm ngữ pháp", to: "/grammar", sk: "gram", el: <HadLeft /> },
  ],
];

/** Vài mẩu ngắn để làm ngay. Màn hình nhỏ mở từng mẩu một để không phải cuộn dài. */
function Quick() {
  const [open, setOpen] = useState<SkillKey>("listen");
  return (
    <section aria-labelledby="quick" className="mt-12">
      <h2 id="quick" className="text-2xl">Thử một chút</h2>
      <p className="mt-1 text-soft">Mỗi phần một mẩu ngắn, mai mở lại là mẩu khác.</p>
      <div className="mt-4 flex flex-wrap gap-2 lg:hidden" role="group" aria-label="Chọn một mẩu">
        {TASTES.flat().map((t) => (
          <button key={t.sk} type="button" aria-pressed={open === t.sk} onClick={() => setOpen(t.sk)} className={`sk-${t.sk} inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] px-3.5 font-semibold ${open === t.sk ? "border-[var(--sk)] bg-surface text-ink" : "border-line text-soft"}`}>
            <span aria-hidden className="size-2 rounded-full bg-[var(--sk)]" />{t.name}
          </button>
        ))}
      </div>
      <div className="mt-5 lg:grid lg:grid-cols-3 lg:gap-x-10">
        {TASTES.map((col) => (
          <div key={col[0]!.sk} className="contents lg:block lg:min-w-0 lg:space-y-9">
            {col.map((t) => (
              <section key={t.sk} aria-label={t.name} className={`sk-${t.sk} min-w-0 lg:block ${open === t.sk ? "" : "hidden"}`}>
                <h3 className="mb-2 hidden items-center gap-2 font-sans text-base font-semibold lg:flex"><span aria-hidden className="size-2 rounded-full bg-[var(--sk)]" /><Link to={t.to} className="hover:underline">{t.name}</Link></h3>
                {t.el}
              </section>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function Home() {
  useTitle(undefined);
  const [last] = useRecord<LastVisit>("pref", "last");
  const due = useCards().filter((c) => isDue(c.value));
  const misses = useList("mistake").length;
  return (
    <Page wide>
      <div className="grid items-center gap-x-12 lg:grid-cols-[minmax(0,1fr)_20.5rem]">
        <div>
          <h1 className="text-4xl md:text-5xl">Bạn muốn luyện gì?</h1>
          <Resume last={last} due={due} misses={misses} />
        </div>
        <DeskArt className="hidden w-full lg:block" />
      </div>

      <nav aria-label="Các kỹ năng" className="mt-8 grid grid-cols-2 gap-x-5 gap-y-7 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-9">
        {[...SKILLS, ...TOOLS].map((p) => <Entry key={p.to} p={p} />)}
      </nav>
      <Quick />
    </Page>
  );
}
