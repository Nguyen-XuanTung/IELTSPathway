import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { apiGet } from "../lib/api";
import type { GrammarLesson } from "@shared/schemas/content";
import { MasteryLessonRunner } from "../components/lessons/MasteryLessonRunner";
import { BookmarkButton, DifficultyTag } from "../components/ui/Primitives";

export function GrammarLessonPage() {
  const { id } = useParams<{ id: string }>();
  const [lesson, setLesson] = useState<GrammarLesson | null>(null);

  useEffect(() => {
    if (!id) return;
    apiGet<GrammarLesson>(`/api/content/grammar/${id}`).then(setLesson);
  }, [id]);

  if (!lesson) return <div className="p-6 text-sm">Đang tải bài học ngữ pháp...</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link to="/grammar" className="inline-flex items-center gap-1 text-xs text-[var(--accent-primary)] hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại Grammar Academy</span>
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">{lesson.title}</h1>
            <DifficultyTag band={lesson.difficulty} />
          </div>
        </div>
        <BookmarkButton
          itemId={lesson.id}
          skill="grammar"
          title={lesson.title}
          route={`/grammar/${lesson.id}`}
        />
      </div>

      <MasteryLessonRunner lesson={lesson} />
    </div>
  );
}
