import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet } from "../lib/api";
import { Card, DifficultyTag, MasteryMeter } from "../components/ui/Primitives";

interface GrammarSummary {
  id: string;
  title: string;
  category: string;
  topic: string;
  difficulty: string;
  estimatedMinutes: number;
  objectives: string[];
}

export function GrammarAcademyPage() {
  const [items, setItems] = useState<GrammarSummary[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, { completed: number; mastery_score: number }>>({});
  const [category, setCategory] = useState("all");

  useEffect(() => {
    apiGet<{ items: GrammarSummary[] }>("/api/content/grammar").then((r) => setItems(r.items));
    apiGet<{ items: { lesson_id: string; completed: number; mastery_score: number }[] }>(
      "/api/learning/lesson-progress?skill=grammar",
    ).then((r) => {
      const m: Record<string, { completed: number; mastery_score: number }> = {};
      for (const row of r.items) m[row.lesson_id] = row;
      setProgressMap(m);
    });
  }, []);

  const categories = ["all", ...new Set(items.map((i) => i.category))];
  const filtered = category === "all" ? items : items.filter((i) => i.category === category);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-bold">Grammar Academy</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {items.length} bài học theo quy trình 10 bước: hiểu bản chất, sửa lỗi người Việt hay mắc và vận dụng vào Writing/Speaking.
          </p>
        </div>

        <select
          aria-label="Lọc theo chủ điểm ngữ pháp"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-1.5 text-sm rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c === "all" ? "Tất cả chủ điểm" : c}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const prog = progressMap[item.id];
          return (
            <Card key={item.id} className="flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--accent-primary)]">{item.category}</span>
                  <DifficultyTag band={item.difficulty} />
                </div>
                <h2 className="text-base font-bold leading-snug">{item.title}</h2>
                <p className="text-xs text-[var(--ink-secondary)]">{item.objectives[0]}</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <MasteryMeter
                  label={prog?.completed ? "Đã học" : "Chưa hoàn thành"}
                  value={prog?.mastery_score ?? 0}
                />
                <Link
                  to={`/grammar/${item.id}`}
                  className="block text-center py-1.5 rounded bg-[var(--accent-primary)] text-white text-sm font-medium hover:bg-[var(--accent-primary-hover)]"
                >
                  {prog ? "Học lại hoặc tiếp tục" : "Bắt đầu 10 bước"}
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
