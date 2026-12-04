import { useState } from "react";
import { X, Send } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import { apiPost } from "../../lib/api";
import { Button } from "../ui/Primitives";
import type { TutorMode } from "@shared/schemas/ai";

const TUTOR_MODES: { id: TutorMode; label: string }[] = [
  { id: "re_explain", label: "Giải thích lại" },
  { id: "simplify", label: "Đơn giản hơn" },
  { id: "another_example", label: "Ví dụ khác" },
  { id: "hint", label: "Gợi ý từng bước" },
  { id: "quiz", label: "Kiểm tra nhanh" },
  { id: "teach_vocab", label: "Dạy từ vựng" },
  { id: "teach_grammar", label: "Dạy ngữ pháp" },
  { id: "analyze_prompt", label: "Phân tích đề" },
  { id: "reflex_drill", label: "Luyện phản xạ" },
  { id: "speaking_interview", label: "Hỏi nối tiếp Speaking" },
  { id: "generate_similar", label: "Tạo bài tương tự" },
  { id: "review_old_errors", label: "Ôn lỗi cũ" },
];

export function ContextualAiTutorDrawer() {
  const { tutorOpen, closeTutor, tutorTarget } = useAppContext();
  const [mode, setMode] = useState<TutorMode>("re_explain");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    { role: "user" | "tutor"; text: string; meta?: string }[]
  >([]);

  if (!tutorOpen) return null;

  async function submitAsk(selectedMode: TutorMode, customQuestion?: string) {
    const qText = (customQuestion ?? question).trim();
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        text: qText || `[Yêu cầu chế độ: ${TUTOR_MODES.find((m) => m.id === selectedMode)?.label ?? selectedMode}]`,
      },
    ]);
    try {
      const res = await apiPost<{
        reply: { text: string; provider: string; model: string; cached: boolean };
      }>("/api/tutor/ask", {
        mode: selectedMode,
        skill: tutorTarget.skill,
        itemId: tutorTarget.itemId,
        userInput: tutorTarget.userInput,
        learnerQuestion: qText,
        preferLive: true,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "tutor",
          text: res.reply.text,
          meta: `${res.reply.provider === "gemini_api" ? "Gemini API" : "Gia sư Offline"} (${res.reply.model}${res.reply.cached ? ", cache" : ""})`,
        },
      ]);
      if (customQuestion === undefined) setQuestion("");
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "tutor",
          text: err instanceof Error ? err.message : "Không thể kết nối gia sư lúc này.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside
      aria-label="Gia sư AI theo ngữ cảnh bài học"
      className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md bg-[var(--bg-surface)] border-l border-[var(--border-strong)] flex flex-col shadow-xl"
    >
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Gia sư IELTS theo ngữ cảnh</h2>
          <p className="text-xs text-[var(--ink-muted)] truncate max-w-[280px]">
            {tutorTarget.itemTitle
              ? `Đang bám sát: ${tutorTarget.itemTitle}`
              : "Sẵn sàng giải thích và gợi ý theo hồ sơ học tập"}
          </p>
        </div>
        <button
          type="button"
          onClick={closeTutor}
          aria-label="Đóng khung gia sư"
          className="p-1.5 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-[var(--border-subtle)] flex flex-wrap gap-1.5 max-h-36 overflow-y-auto bg-[var(--bg-subtle)]">
        {TUTOR_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMode(m.id);
              submitAsk(m.id, "");
            }}
            className={`text-xs px-2.5 py-1 rounded border cursor-pointer ${
              mode === m.id
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
        {messages.length === 0 && (
          <div className="text-[var(--ink-secondary)] space-y-2">
            <p>
              Chọn một nút chức năng phía trên hoặc gõ thắc mắc của bạn. Gia sư nhận trực tiếp đề bài, số liệu biểu đồ hoặc đoạn văn đang mở để không suy đoán sai.
            </p>
          </div>
        )}
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`p-3 rounded-md whitespace-pre-wrap ${
              msg.role === "user"
                ? "bg-[var(--bg-subtle)] border border-[var(--border-subtle)] ml-6"
                : "bg-[var(--bg-canvas)] border border-[var(--border-strong)] mr-4"
            }`}
          >
            <div>{msg.text}</div>
            {msg.meta && (
              <div className="mt-1.5 text-[11px] text-[var(--ink-muted)] font-mono-num">
                {msg.meta}
              </div>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) submitAsk(mode);
        }}
        className="p-3 border-t border-[var(--border-subtle)] flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Hỏi về bước đang làm..."
          className="flex-1 px-3 py-2 text-sm rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
        />
        <Button type="submit" disabled={loading || !question.trim()} size="sm">
          <Send className="w-4 h-4" />
          <span>Gửi</span>
        </Button>
      </form>
    </aside>
  );
}
