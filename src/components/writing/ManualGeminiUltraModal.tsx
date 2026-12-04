import { useState } from "react";
import { Copy, Check, ExternalLink } from "lucide-react";
import { Button, Modal, AlertBanner } from "../ui/Primitives";
import { apiPost } from "../../lib/api";
import type { WritingReviewPayload } from "@shared/schemas/ai";

export function ManualGeminiUltraModal({
  open,
  onClose,
  draftId,
  taskId,
  taskType,
  essayText,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  draftId: string;
  taskId: string;
  taskType: "writing_task_1" | "writing_task_2";
  essayText: string;
  onImported: (review: WritingReviewPayload) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [copied, setCopied] = useState(false);
  const [rawResponse, setRawResponse] = useState("");
  const [preview, setPreview] = useState<WritingReviewPayload | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");

  async function generatePrompt() {
    setError("");
    const res = await apiPost<{ prompt: string }>("/api/writing/manual-ultra/prompt", {
      taskId,
      taskType,
      essayText,
    });
    setPrompt(res.prompt);
  }

  async function copyPrompt() {
    let textToCopy = prompt;
    if (!textToCopy) {
      const res = await apiPost<{ prompt: string }>("/api/writing/manual-ultra/prompt", {
        taskId,
        taskType,
        essayText,
      });
      textToCopy = res.prompt;
      setPrompt(textToCopy);
    }
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function previewImport() {
    setError("");
    try {
      const res = await apiPost<{
        ok: boolean;
        review: WritingReviewPayload;
        warnings: string[];
      }>("/api/writing/manual-ultra/import", {
        draftId,
        taskId,
        taskType,
        rawResponse,
        confirmSave: false,
      });
      setPreview(res.review);
      setWarnings(res.warnings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể đọc nội dung vừa dán.");
    }
  }

  async function confirmSave() {
    setError("");
    const res = await apiPost<{
      ok: boolean;
      review: WritingReviewPayload;
      warnings: string[];
    }>("/api/writing/manual-ultra/import", {
      draftId,
      taskId,
      taskType,
      rawResponse,
      confirmSave: true,
    });
    onImported(res.review);
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Chấm bài bằng Gemini Ultra thủ công" wide>
      <div className="space-y-4 text-sm">
        <AlertBanner tone="info">
          Chế độ này không dùng API trả phí và không yêu cầu API key. Hệ thống đóng gói đề gốc, số liệu biểu đồ và bài viết của bạn để dán vào Gemini Ultra trên web, sau đó tự phân tích kết quả trả về mà không bắt bạn tự sửa JSON.
        </AlertBanner>

        <div className="space-y-2">
          <div className="font-semibold">Bước 1: Tạo và sao chép prompt đầy đủ ngữ cảnh</div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={generatePrompt}>
              Tạo prompt xem trước
            </Button>
            <Button size="sm" onClick={copyPrompt}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Đã sao chép prompt" : "Sao chép prompt"}</span>
            </Button>
            <a
              href="https://gemini.google.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-strong)] text-sm hover:bg-[var(--bg-subtle)]"
            >
              <span>Mở Gemini trên web</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          {prompt && (
            <textarea
              readOnly
              rows={6}
              value={prompt}
              className="w-full p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono text-xs"
            />
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="manual-gemini-paste" className="font-semibold block">
            Bước 2: Dán phản hồi từ Gemini Ultra vào đây
          </label>
          <textarea
            id="manual-gemini-paste"
            rows={7}
            value={rawResponse}
            onChange={(e) => setRawResponse(e.target.value)}
            placeholder="Dán toàn bộ câu trả lời của Gemini Ultra (dạng JSON hoặc theo đề mục Task Achievement / Strengths / Top Errors / Minimal Fix / Upgraded Version)..."
            className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
          />
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!rawResponse.trim()}
              onClick={previewImport}
            >
              Kiểm tra định dạng trước khi lưu
            </Button>
          </div>
        </div>

        {error && <AlertBanner tone="error">{error}</AlertBanner>}
        {warnings.length > 0 && (
          <AlertBanner tone="warn" title="Lưu ý phân tích định dạng">
            {warnings.join(" ")}
          </AlertBanner>
        )}

        {preview && (
          <div className="p-3.5 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] space-y-2">
            <div className="font-semibold">
              Xem trước kết quả nhập:{" "}
              {preview.estimatedBand !== null
                ? `Điểm ước lượng ${preview.estimatedBand.toFixed(1)}`
                : "Nhận xét chi tiết"}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {preview.criteria.map((cr) => (
                <div key={cr.criterion} className="p-2 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <div className="font-semibold">{cr.criterion}</div>
                  <div className="font-mono-num">{cr.estimatedBand?.toFixed(1) ?? "N/A"}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2">
              <Button onClick={confirmSave}>Xác nhận lưu vào bài review & Sổ lỗi sai</Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
