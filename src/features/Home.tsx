import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { isDue } from "@shared/domain/cards";
import { useCards } from "@/lib/cards";
import type { LastVisit } from "@/lib/progress";
import { useRecord } from "@/lib/store";
import { HadLeft } from "@/ui/Figure";
import { Page, useTitle } from "@/ui/kit";
import { Row } from "@/ui/list";
import { CueOne, FixOne, JudgeOne, ListenOne, WordOne } from "./Openers";

/** Mỗi kỹ năng hiện bằng chính chất liệu của nó: sóng âm, đoạn văn, dòng kẻ, thẻ đề. Tên dẫn vào trang, hàng dưới đi tắt. */
function Skill({ to, name, links, children, className = "" }: { to: string; name: string; links: [string, string][]; children: ReactNode; className?: string }) {
  const id = `s-${to.slice(1)}`;
  return (
    <section aria-labelledby={id} className={`flex flex-col ${className}`}>
      <h2 id={id} className="text-3xl"><Link to={to} className="hover:text-accent">{name}</Link></h2>
      <ul className="mt-1 flex flex-wrap gap-x-5">
        {links.map(([path, label]) => <li key={path}><Link to={path} className="inline-flex min-h-11 items-center font-semibold text-accent underline decoration-1 underline-offset-4 hover:decoration-2">{label}</Link></li>)}
      </ul>
      <div className="mt-3 flex-1">{children}</div>
    </section>
  );
}

export function Home() {
  useTitle(undefined);
  const [last] = useRecord<LastVisit>("pref", "last");
  const due = useCards().filter((c) => isDue(c.value));
  return (
    <Page wide>
      <h1 className="text-4xl md:text-5xl">Bạn muốn luyện gì?</h1>
      <nav aria-label="Các kỹ năng" className="mt-4 lg:hidden">
        <ul className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line">
          {[["/listening", "Listening"], ["/reading", "Reading"], ["/writing", "Writing"], ["/speaking", "Speaking"], ["/vocabulary", "Từ vựng"], ["/grammar", "Ngữ pháp"]].map(([to, name]) => <li key={to}><Link to={to!} className="flex min-h-13 items-center justify-center bg-surface font-semibold text-accent active:bg-accent-soft">{name}</Link></li>)}
        </ul>
      </nav>
      {last || due.length ? (
        <ul className="rows mt-4 max-w-2xl border-b border-line">
          {last ? <Row to={last.to} title={`Làm tiếp: ${last.title}`} sub={`Mở gần đây, ${last.kind}`} /> : null}
          {due.length ? <Row to="/review/session" title={`Ôn ${Math.min(due.length, 12)} mục đến hạn`} sub={<span className="en" lang="en">{due.slice(0, 3).map((d) => d.value.en).join(", ")}</span>} /> : null}
        </ul>
      ) : null}

      <div className="mt-7 grid gap-x-10 gap-y-8 lg:grid-cols-12 lg:gap-y-11">
        <Skill to="/listening" name="Listening" className="board -mx-4 p-5 sm:mx-0 sm:rounded-xl sm:p-7 lg:col-span-7" links={[["/listening/bai?phan=1", "Part 1"], ["/listening/bai?phan=2", "Part 2"], ["/listening/bai?phan=3", "Part 3"], ["/listening/bai?phan=4", "Part 4"], ["/listening/chinh-ta", "Chép chính tả"]]}><ListenOne /></Skill>
        <Skill to="/reading" name="Reading" className="lg:col-span-5 lg:py-3" links={[["/reading", "Theo dạng câu hỏi"], ["/reading/bai", "Bài đọc"], ["/reading/ky-nang", "Kỹ năng đọc"]]}><JudgeOne /></Skill>
        <Skill to="/writing" name="Writing" className="oly -mx-4 border-y border-line p-5 sm:mx-0 sm:rounded-xl sm:border sm:p-7 lg:col-span-5" links={[["/writing/task-1", "Task 1"], ["/writing/task-2", "Task 2"], ["/writing/y-tuong", "Tìm ý"], ["/writing/cau", "Viết câu"]]}><FixOne /></Skill>
        <Skill to="/speaking" name="Speaking" className="lg:col-span-7 lg:py-3" links={[["/speaking/part-1", "Part 1"], ["/speaking/part-2", "Part 2"], ["/speaking/part-3", "Part 3"], ["/speaking/phan-xa", "Phản xạ"], ["/speaking/nhai-cau", "Nhại câu"]]}>
          <div className="rounded-lg bg-surface p-5 shadow-lift sm:p-6"><CueOne /></div>
        </Skill>
        <Skill to="/vocabulary" name="Từ vựng" className="border-t border-line pt-6 lg:col-span-7" links={[["/vocabulary#topics", "Theo chủ đề"], ["/vocabulary/thong-dung", "Từ thông dụng"], ["/vocabulary/cum-tu", "Cụm từ"]]}><WordOne /></Skill>
        <Skill to="/grammar" name="Ngữ pháp" className="border-t border-line pt-6 lg:col-span-5" links={[["/grammar", "Tra nhanh"], ["/bai-tap/grammar", "Bài tập"]]}>
          <HadLeft />
        </Skill>
      </div>

      <nav aria-label="Phần khác" className="mt-10 border-t border-line pt-2">
        <ul className="grid gap-x-10 md:grid-cols-3">
          <Row to="/tests" title="Thi thử" sub="Đề 40 câu có bấm giờ, đề viết và đề nói" />
          <Row to="/topics" title="Ôn theo chủ đề" sub="Từ, ý, đề nói và đề viết của một chủ đề" />
          <Row to="/explore" title="Khám phá" sub="Truyện ngắn, tình huống, khoa học thường thức" />
        </ul>
      </nav>
    </Page>
  );
}
