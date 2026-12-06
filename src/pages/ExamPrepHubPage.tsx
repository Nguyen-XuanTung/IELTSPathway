import { Link } from "react-router-dom";
import { BookMarked, BookOpen, FileText, Mic, PenTool, Target, Timer, Zap } from "lucide-react";
import { Card } from "../components/ui/Primitives";

export function ExamPrepHubPage() {
  return (
    <div className="space-y-5" data-testid="exam-prep-hub">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Luyện thi IELTS trọng tâm</h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
            Vào thẳng bài luyện Reading, Writing, Speaking, My IELTS Playbook hoặc Thi thử độc lập trong tối đa 2 chạm.
          </p>
        </div>

        <Link
          to="/playbook"
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[var(--accent-primary)] text-white text-xs sm:text-sm font-medium"
        >
          <BookMarked className="w-4 h-4" aria-hidden="true" />
          <span>Mở My Playbook (Bộ khung)</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Reading */}
        <Card className="space-y-3">
          <div className="flex items-center gap-2 font-bold text-base">
            <BookOpen className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Reading Academic</span>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Luyện theo 14 dạng câu hỏi, làm passage song ngữ khi cần và đối chiếu bằng chứng paraphrase.
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link to="/reading" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white font-medium">
              Mở Reading Studio
            </Link>
            <Link to="/train" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              Luyện theo dạng câu hỏi
            </Link>
            <Link to="/errors" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Ôn lỗi Reading
            </Link>
          </div>
        </Card>

        {/* Writing */}
        <Card className="space-y-3">
          <div className="flex items-center gap-2 font-bold text-base">
            <PenTool className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Writing Task 1 và Task 2</span>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Luyện viết trực tiếp với đồ thị SVG, Ý tưởng Task 2, Bộ khung cá nhân và sửa lỗi tự động.
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link to="/writing/task-1" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white font-medium">
              Writing Task 1
            </Link>
            <Link to="/writing/task-2" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white font-medium">
              Writing Task 2
            </Link>
            <Link to="/playbook/banks" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              Idea Bank & Sentence Bank
            </Link>
            <Link to="/writing/sentence-lab" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Luyện câu & đoạn
            </Link>
          </div>
        </Card>

        {/* Speaking */}
        <Card className="space-y-3">
          <div className="flex items-center gap-2 font-bold text-base">
            <Mic className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Speaking Parts 1, 2 và 3</span>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Chuẩn bị Story Bank cá nhân, ghép nhanh cue card Part 2, thu âm cục bộ và mở rộng ý Part 3.
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link to="/speaking/studio" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white font-medium">
              Speaking Studio
            </Link>
            <Link to="/playbook/stories" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              Story Bank (32 câu chuyện)
            </Link>
            <Link to="/speaking/part-1" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Part 1
            </Link>
            <Link to="/speaking/part-2" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Part 2
            </Link>
            <Link to="/speaking/part-3" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Part 3
            </Link>
            <Link to="/speaking/pronunciation" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Phát âm
            </Link>
          </div>
        </Card>

        {/* Mock Tests & Band Booster */}
        <Card className="space-y-3">
          <div className="flex items-center gap-2 font-bold text-base">
            <Timer className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Thi thử và Tăng band</span>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Thi thử nghiêm túc (khóa toàn bộ gợi ý và bản dịch trước khi nộp), Band Booster 12 chiến thuật và lộ trình 24 tuần.
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link to="/mock-tests" className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white font-medium">
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thi thử IELTS (Mock Test)</span>
            </Link>
            <Link to="/band-booster" className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Band Booster</span>
            </Link>
            <Link to="/diagnostic" className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kiểm tra đầu vào</span>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
