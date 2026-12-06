import { useEffect, useState } from "react";
import { Mic, Square, Trash2, Volume2 } from "lucide-react";
import type { ShadowingDrillItem } from "@shared/schemas/discovery";
import { loadAudioBlob, saveAudioBlob } from "../../lib/audioStore";
import { speakEnglishText, stopSpeakingTts } from "../../lib/speech";
import { AlertBanner, Button, Card } from "../ui/Primitives";

export function ShadowingStudioView({ drills }: { drills: ShadowingDrillItem[] }) {
  const [idx, setIdx] = useState(0);
  const [rate, setRate] = useState(0.92);
  const [showVi, setShowVi] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micStatus, setMicStatus] = useState("");
  const [selfChecks, setSelfChecks] = useState<{ chunk: boolean; stress: boolean; rhythm: boolean }>({
    chunk: false,
    stress: false,
    rhythm: false,
  });

  const current = drills[idx];
  const audioKey = current ? `shadowing:${current.id}` : "";

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (!audioKey) return;
    loadAudioBlob(audioKey)
      .then((blob) => {
        if (!active) return;
        if (blob) {
          objUrl = URL.createObjectURL(blob);
          setAudioUrl(objUrl);
        } else {
          setAudioUrl(null);
        }
      })
      .catch(() => {
        if (active) setAudioUrl(null);
      });
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
      stopSpeakingTts();
    };
  }, [audioKey]);

  async function startRecording() {
    if (!current) return;
    setMicStatus("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicStatus("Trình duyệt không hỗ trợ ghi âm trực tiếp; bạn có thể nghe mẫu và tự đọc thành tiếng.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: "audio/webm" });
        await saveAudioBlob(audioKey, blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setMicStatus("Đã lưu bản ghi ngay trên thiết bị của bạn (IndexedDB, không gửi ra ngoài).");
      };
      mr.start();
      setRecorder(mr);
      setRecording(true);
    } catch {
      setMicStatus(
        "Không mở được micro hoặc bạn chưa cấp quyền. Bạn vẫn có thể nghe mẫu tổng hợp (TTS), đọc theo và tự kiểm tra nhịp.",
      );
    }
  }

  function stopRecording() {
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setRecording(false);
  }

  async function deleteRecording() {
    if (!audioKey) return;
    // Overwrite with empty deletion notice by clearing state; next recording replaces key cleanly
    setAudioUrl(null);
    await saveAudioBlob(audioKey, new Blob([], { type: "audio/webm" })).catch(() => undefined);
    setMicStatus("Đã xóa bản ghi cục bộ khỏi giao diện nghe lại.");
  }

  if (!current) {
    return <Card className="p-4 text-sm">Đang tải bài luyện Shadowing...</Card>;
  }

  return (
    <div className="space-y-4">
      <AlertBanner tone="info" title="Shadowing Studio trung thực, bảo mật âm thanh cục bộ">
        Âm thanh mẫu do trình duyệt tổng hợp (Web Speech TTS, không phải giọng thu âm bản ngữ thật). Bản ghi âm của bạn chỉ lưu cục bộ trong IndexedDB, không gửi ra dịch vụ bên ngoài và không tạo điểm phát âm giả.
      </AlertBanner>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
          <span>
            Câu {idx + 1} / {drills.length} | Chủ đề: {current.topic} | Cấp độ: {current.level}
          </span>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={idx === 0}
              onClick={() => setIdx((i) => Math.max(0, i - 1))}
            >
              Câu trước
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={idx >= drills.length - 1}
              onClick={() => setIdx((i) => Math.min(drills.length - 1, i + 1))}
            >
              Câu tiếp
            </Button>
          </div>
        </div>

        <div className="p-4 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-3">
          <div className="text-lg sm:text-xl font-editorial font-semibold text-[var(--ink-primary)]">
            {current.chunkedDisplayEn}
          </div>
          <div className="text-xs text-[var(--accent-primary)]">
            <strong>Nhịp ngắt cụm & nối âm:</strong> {current.stressAndLinkingNoteVi}
          </div>
          <div className="text-xs text-[var(--ink-secondary)]">
            <strong>Ngữ điệu:</strong> {current.intonationNoteVi}
          </div>
          <div className="text-xs text-[var(--ink-secondary)]">
            <strong>Diễn giải đơn giản:</strong> {current.simpleEn}
          </div>
          {showVi && (
            <div className="text-sm text-[var(--ink-primary)] border-t border-[var(--border-subtle)] pt-2">
              {current.viMeaning}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => speakEnglishText(current.textEn, rate)}>
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            <span>Nghe mẫu tổng hợp (TTS)</span>
          </Button>
          <select
            aria-label="Tốc độ đọc mẫu"
            value={String(rate)}
            onChange={(e) => setRate(Number(e.target.value))}
            className="min-h-[36px] px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs"
          >
            <option value="0.78">Chậm (0.78x)</option>
            <option value="0.92">Chuẩn vừa (0.92x)</option>
            <option value="1.05">Tự nhiên (1.05x)</option>
          </select>
          <Button size="sm" variant="secondary" onClick={() => setShowVi((v) => !v)}>
            {showVi ? "Ẩn nghĩa Việt" : "Xem nghĩa Việt"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
          {!recording ? (
            <Button size="sm" variant="secondary" onClick={startRecording}>
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>Bắt đầu tự ghi âm</span>
            </Button>
          ) : (
            <Button size="sm" variant="danger" onClick={stopRecording}>
              <Square className="w-4 h-4" aria-hidden="true" />
              <span>Dừng ghi âm</span>
            </Button>
          )}

          {audioUrl && (
            <div className="flex items-center gap-2">
              <audio controls src={audioUrl} className="h-9 max-w-[230px]">
                <track
                  kind="captions"
                  src="data:text/vtt;charset=utf-8,WEBVTT"
                  srcLang="en"
                  label="Bản thu cá nhân"
                />
              </audio>
              <Button size="sm" variant="ghost" onClick={deleteRecording} aria-label="Xóa bản ghi">
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>

        {micStatus && <div className="text-xs text-[var(--ink-secondary)]">{micStatus}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
          <label className="flex items-center gap-2 cursor-pointer p-2 rounded border border-[var(--border-subtle)]">
            <input
              type="checkbox"
              checked={selfChecks.chunk}
              onChange={(e) => setSelfChecks((s) => ({ ...s, chunk: e.target.checked }))}
            />
            <span>Ngắt đúng chỗ dấu | giữa các cụm</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer p-2 rounded border border-[var(--border-subtle)]">
            <input
              type="checkbox"
              checked={selfChecks.stress}
              onChange={(e) => setSelfChecks((s) => ({ ...s, stress: e.target.checked }))}
            />
            <span>Nhấn mạnh đúng từ khóa nội dung</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer p-2 rounded border border-[var(--border-subtle)]">
            <input
              type="checkbox"
              checked={selfChecks.rhythm}
              onChange={(e) => setSelfChecks((s) => ({ ...s, rhythm: e.target.checked }))}
            />
            <span>Ngữ điệu tự nhiên không ngắt vụn từng từ</span>
          </label>
        </div>
      </Card>
    </div>
  );
}
