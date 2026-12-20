import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { LEVELS, type Level, type UnitSummary } from "@shared/schemas/learn";
import { useData } from "@/lib/data";
import { useProgressMap } from "@/lib/progress";
import { useRecord } from "@/lib/store";
import { Choice, Head, LoadProblem, Page, Tabs } from "@/ui/kit";
import { THEMES } from "./themes";

export const LEARN_TABS = [
  { to: "/learn", label: "Bài học", end: true },
  { to: "/words", label: "Từ vựng" },
  { to: "/grammar", label: "Ngữ pháp" },
  { to: "/listen", label: "Nghe" },
  { to: "/read", label: "Đọc" },
  { to: "/speak", label: "Nói" },
  { to: "/write", label: "Viết" },
];

export function Learn() {
  const units = useData<UnitSummary[]>("units/index.json");
  const done = useProgressMap();
  const [level = "all", setLevel] = useRecord<Level | "all">("pref", "learn-level");
  return (
    <Page wide>
      <Tabs items={LEARN_TABS} />
      <Head title="Bài học theo tình huống">Mỗi bài là một chuyện có thật trong đời sống: nghe người ta nói gì, học vài cụm đáng nhớ, rồi tự nói chuyện của mình.</Head>
      {!units.data ? <LoadProblem state={units} /> : (
        <>
          <Choice hideLabel label="Lọc theo trình độ" value={level} onChange={setLevel} options={[{ value: "all", label: "Tất cả" }, ...LEVELS.filter((l) => units.data!.some((u) => u.level === l)).map((l) => ({ value: l, label: l }))]} />
          {THEMES.map((t) => {
            const list = units.data!.filter((u) => u.theme === t.id && (level === "all" || u.level === level)).sort((a, b) => a.level.localeCompare(b.level));
            if (!list.length) return null;
            return (
              <section key={t.id} aria-labelledby={`t-${t.id}`} className="mt-10">
                <h2 id={`t-${t.id}`}><span className="plate text-lg">{t.name}</span></h2>
                <ul className="mt-4 grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
                  {list.map((u) => {
                    const p = done.get(`unit/${u.id}`);
                    return (
                      <li key={u.id}>
                        <Link to={`/learn/${u.id}`} className="group block">
                          {u.photo ? <img src={u.photo} alt={u.alt ?? ""} width={1200} height={800} loading="lazy" className="aspect-[3/2] w-full rounded-xl object-cover" /> : <div className="aspect-[3/2] w-full rounded-xl bg-sunken" />}
                          <h3 className="mt-2.5 text-xl group-hover:text-accent">{u.title}</h3>
                          <p className="mt-0.5 text-soft">{u.goal}</p>
                          <p className="mt-1 text-sm text-soft">
                            Mức {u.level}
                            {p ? <span className={`ml-3 inline-flex items-center gap-1 font-semibold ${p.status === "done" ? "text-good" : "text-accent"}`}>{p.status === "done" ? <><Check size={15} aria-hidden /> Đã học</> : "Đang học dở"}</span> : null}
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </Page>
  );
}
