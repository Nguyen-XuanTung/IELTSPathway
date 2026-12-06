import { useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, CheckCircle2, ExternalLink, Play } from "lucide-react";
import type { DiscoveryVideo, SupportLevel } from "@shared/schemas/discovery";
import {
  saveContextPhraseToFsrs,
  updateDiscoveryState,
  type DiscoveryFullState,
} from "../../lib/discovery";
import { speakEnglishText } from "../../lib/speech";
import { AlertBanner, Button, Card } from "../ui/Primitives";

const SAFE_YT_ID = /^[A-Za-z0-9_-]{11}$/;

export function YouTubeStudyPlayer({
  video,
  state,
  supportLevel,
  onStateUpdated,
}: {
  video: DiscoveryVideo;
  state?: DiscoveryFullState;
  supportLevel: SupportLevel;
  onStateUpdated: (next: DiscoveryFullState) => void;
}) {
  const [playerLoaded, setPlayerLoaded] = useState(false);
  const [embedBlockedFallback, setEmbedBlockedFallback] = useState(false);
  const [studyMode, setStudyMode] = useState<"fun" | "learn">("learn");
  const [sessionLength, setSessionLength] = useState<"5m" | "full">("5m");
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [quizChecked, setQuizChecked] = useState(false);
  const [retellDraft, setRetellDraft] = useState("");
  const [savedChunks, setSavedChunks] = useState<Set<string>>(() => new Set());
  const [showTranslations, setShowTranslations] = useState(supportLevel <= 2);

  const itemKey = `video:${video.id}`;
  const validId = SAFE_YT_ID.test(video.videoId);
  const embedSrc = validId
    ? `https://www.youtube.com/embed/${video.videoId}?rel=0&cc_load_policy=1`
    : "";

  async function markStatus(status: "in_progress" | "completed", extra?: { saved?: boolean }) {
    const res = await updateDiscoveryState(itemKey, {
      itemType: "video",
      itemId: video.id,
      consumeStatus: status,
      saved: extra?.saved,
      manualOverride: true,
    });
    if (res.item) onStateUpdated(res.item);
  }

  async function toggleSaved() {
    const nextSaved = !(state?.saved ?? false);
    const res = await updateDiscoveryState(itemKey, {
      itemType: "video",
      itemId: video.id,
      saved: nextSaved,
    });
    if (res.item) onStateUpdated(res.item);
  }

  async function saveChunk(chunk: DiscoveryVideo["usefulChunks"][number]) {
    await saveContextPhraseToFsrs({
      phraseEn: chunk.chunkEn,
      originalSentenceEn: chunk.exampleEn,
      simpleEn: chunk.simpleEn,
      meaningVi: chunk.viMeaning,
      collocations: chunk.collocationEn ? [chunk.collocationEn] : [chunk.chunkEn],
      sourceItemKey: itemKey,
    });
    setSavedChunks((prev) => new Set([...prev, chunk.chunkEn]));
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink-primary)]">
              {video.title}
            </h1>
            <div className="flex flex-wrap gap-2 text-xs text-[var(--ink-muted)]">
              <span>Kênh: {video.channel}</span>
              <span>|</span>
              <span>Chủ đề: {video.topic}</span>
              <span>|</span>
              <span>Cấp độ ước lượng: {video.estimatedDifficulty}</span>
              <span>|</span>
              <span>Giọng: {video.accent}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant={state?.saved ? "primary" : "secondary"}
              onClick={toggleSaved}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{state?.saved ? "Đã lưu" : "Lưu video"}</span>
            </Button>
            <a
              href={video.canonicalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-primary)]"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mở tại YouTube</span>
            </a>
          </div>
        </div>

        {/* Honest caption & verification banner placed OUTSIDE player viewport */}
        <div className="text-xs text-[var(--ink-secondary)] p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
          <div>
            <strong>Phụ đề:</strong> {video.captionSourceNoteVi}
          </div>
          <div>
            <strong>Phạm vi kiểm định:</strong> Đã kiểm tra embed YouTube oEmbed và mô tả chủ đề gốc (
            {video.lastVerifiedDate}); không tự tách phụ đề trái phép.
          </div>
        </div>

        {/* Clean click-to-load YouTube IFrame container >= 220px high, zero overlays over player */}
        {!playerLoaded || embedBlockedFallback || !validId ? (
          <div className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-6 text-center space-y-3 min-h-[220px] flex flex-col items-center justify-center">
            <p className="text-sm text-[var(--ink-secondary)] max-w-md">
              {embedBlockedFallback || !validId
                ? "Video này đang bị chặn nhúng hoặc thiết bị đang ngoại tuyến. Bạn có thể mở trực tiếp tại YouTube hoặc học phần tóm tắt và cụm từ bên dưới."
                : "Trình phát YouTube chính thức chỉ tải khi bạn chủ động bấm phát (không tự chạy, giữ nguyên giao diện và phụ đề YouTube)."}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {validId && !embedBlockedFallback && (
                <Button
                  onClick={() => {
                    setPlayerLoaded(true);
                    markStatus("in_progress");
                  }}
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Tải trình phát YouTube</span>
                </Button>
              )}
              <Button variant="secondary" onClick={() => setEmbedBlockedFallback(true)}>
                Chế độ dự phòng ngoại tuyến
              </Button>
            </div>
          </div>
        ) : (
          <div className="w-full aspect-video min-h-[220px] rounded-md overflow-hidden border border-[var(--border-strong)] bg-black">
            <iframe
              className="w-full h-full min-h-[220px]"
              src={embedSrc}
              title={video.title}
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        )}

        {/* Mode bar: Watch for fun vs Watch & Learn + Quick 5m vs Full */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant={studyMode === "fun" ? "primary" : "secondary"}
              onClick={() => setStudyMode("fun")}
            >
              Xem giải trí (Watch for fun)
            </Button>
            <Button
              size="sm"
              variant={studyMode === "learn" ? "primary" : "secondary"}
              onClick={() => setStudyMode("learn")}
            >
              Xem và học (Watch & Learn)
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowTranslations((v) => !v)}
              className="min-h-[36px] px-2.5 py-1 rounded border border-[var(--border-subtle)] text-xs font-medium cursor-pointer"
            >
              {showTranslations ? "Ẩn bản dịch nhanh" : "Bật bản dịch tiếng Việt"}
            </button>
            <Button size="sm" variant="secondary" onClick={() => markStatus("completed")}>
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{state?.consumeStatus === "completed" ? "Đã xem xong" : "Đánh dấu đã xem"}</span>
            </Button>
          </div>
        </div>
      </Card>

      {studyMode === "fun" ? (
        <Card className="space-y-2 text-sm">
          <h2 className="text-base font-bold">Chế độ xem tự nhiên</h2>
          <p className="text-[var(--ink-secondary)]">
            {video.warmUpSimpleEn}
            {showTranslations && ` (${video.warmUpVi})`}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            Bạn có thể chỉ xem cho vui mà không bắt buộc làm câu hỏi kiểm tra. Bất kỳ lúc nào muốn luyện nói lại hoặc lưu cụm từ hay, chuyển sang Watch & Learn hoặc lưu cụm bên dưới.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Lộ trình Watch & Learn</h2>
              <div className="flex gap-1.5 text-xs">
                <Button
                  size="sm"
                  variant={sessionLength === "5m" ? "primary" : "secondary"}
                  onClick={() => setSessionLength("5m")}
                >
                  Phiên nhanh 5 phút
                </Button>
                <Button
                  size="sm"
                  variant={sessionLength === "full" ? "primary" : "secondary"}
                  onClick={() => setSessionLength("full")}
                >
                  Đầy đủ 8 bước
                </Button>
              </div>
            </div>

            <div className="p-3 rounded bg-[var(--bg-subtle)] space-y-1 text-sm">
              <div className="font-semibold">Bước 1-2. Làm nóng và nắm ý chính</div>
              <div>{video.summaryEn}</div>
              {showTranslations && (
                <div className="text-xs text-[var(--ink-secondary)] pt-1">{video.summaryVi}</div>
              )}
            </div>

            {/* Meaning Check */}
            <div className="space-y-2">
              <div className="font-semibold text-sm">Bước 3. Kiểm tra hiểu nội dung chính</div>
              {video.meaningChecks.map((mc) => (
                <div
                  key={mc.id}
                  className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2 text-xs"
                >
                  <div className="font-medium text-sm">{mc.promptEn}</div>
                  {showTranslations && <div className="text-[var(--ink-muted)]">{mc.promptVi}</div>}
                  {mc.options?.map((opt) => (
                    <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name={mc.id}
                        checked={selectedAnswers[mc.id] === opt.id}
                        onChange={() =>
                          setSelectedAnswers((prev) => ({ ...prev, [mc.id]: opt.id }))
                        }
                      />
                      <span>{opt.textEn}</span>
                    </label>
                  ))}
                  {quizChecked && (
                    <div className="p-2 rounded bg-[var(--bg-subtle)] text-[var(--ink-primary)] space-y-1">
                      <div>
                        {selectedAnswers[mc.id] === mc.correctOptionId
                          ? "Chính xác."
                          : `Đáp án đúng: ${mc.correctOptionId}.`}{" "}
                        {mc.explanationSimpleEn}
                      </div>
                      {showTranslations && <div>{mc.explanationVi}</div>}
                    </div>
                  )}
                </div>
              ))}
              <Button size="sm" onClick={() => setQuizChecked(true)}>
                Kiểm tra hiểu ý chính
              </Button>
            </div>
          </Card>

          {/* Useful Chunks */}
          <Card className="space-y-3">
            <h3 className="text-base font-bold">Bước 5. Cụm từ thực dụng theo ngữ cảnh</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {video.usefulChunks.map((ch) => {
                const isSaved = savedChunks.has(ch.chunkEn);
                return (
                  <div
                    key={ch.chunkEn}
                    className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm text-[var(--accent-primary)]">{ch.chunkEn}</strong>
                      <button
                        type="button"
                        onClick={() => saveChunk(ch)}
                        className="px-2 py-1 rounded bg-[var(--bg-subtle)] text-[var(--accent-primary)] font-medium cursor-pointer"
                      >
                        {isSaved ? "Đã lưu FSRS" : "Lưu cụm FSRS"}
                      </button>
                    </div>
                    <div>Simple English: {ch.simpleEn}</div>
                    {showTranslations && (
                      <div className="text-[var(--ink-secondary)]">Nghĩa: {ch.viMeaning}</div>
                    )}
                    <div className="italic text-[var(--ink-muted)]">Ví dụ: {ch.exampleEn}</div>
                  </div>
                );
              })}
            </div>
          </Card>

          {sessionLength === "full" && (
            <Card className="space-y-3">
              <h3 className="text-base font-bold">Bước 6-8. Shadowing, Kể lại và Thảo luận IELTS</h3>
              {video.shadowingPrompts.map((sp) => (
                <div
                  key={sp.id}
                  className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm">{sp.sentenceEn}</span>
                    <Button size="sm" variant="secondary" onClick={() => speakEnglishText(sp.sentenceEn)}>
                      Nghe mẫu tổng hợp (TTS)
                    </Button>
                  </div>
                  <div className="text-[var(--ink-secondary)]">Nhịp & nối âm: {sp.prosodyNoteVi}</div>
                  {showTranslations && <div className="text-[var(--ink-muted)]">{sp.viMeaning}</div>}
                </div>
              ))}

              <div className="space-y-2 text-xs">
                <div className="font-semibold text-sm">
                  Tự kể lại nội dung bằng lời của bạn ({video.retellingPrompts[0]}):
                </div>
                <textarea
                  rows={3}
                  value={retellDraft}
                  onChange={(e) => setRetellDraft(e.target.value)}
                  placeholder="Viết hoặc tóm tắt 3 câu tiếng Anh tự nhiên bằng chính cách diễn đạt của bạn..."
                  className="w-full p-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>

              {/* Optional IELTS Bridge */}
              <AlertBanner tone="info" title="Kết nối sang IELTS (tùy chọn)">
                <div className="space-y-2 text-xs mt-1">
                  {video.ieltsBridge.speakingPart3Questions[0] && (
                    <div>
                      <strong>Speaking Part 3 gợi mở:</strong>{" "}
                      {video.ieltsBridge.speakingPart3Questions[0]}
                    </div>
                  )}
                  {video.ieltsBridge.writingTask2PromptEn && (
                    <div>
                      <strong>Writing Task 2 liên quan:</strong>{" "}
                      {video.ieltsBridge.writingTask2PromptEn}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to="/speaking/studio"
                      className="px-2.5 py-1.5 rounded bg-[var(--accent-primary)] text-white font-medium"
                    >
                      Luyện nói về chủ đề này
                    </Link>
                    <Link
                      to="/playbook/banks"
                      className="px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)]"
                    >
                      Xem ý tưởng Writing liên quan
                    </Link>
                  </div>
                </div>
              </AlertBanner>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
