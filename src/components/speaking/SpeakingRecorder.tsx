import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, Play, RotateCcw } from "lucide-react";
import { saveAudioBlob, loadAudioBlob } from "../../lib/audioStore";
import {
  createEnglishSpeechRecognizer,
  isTtsSupported,
  speakEnglishText,
  type SpeechRecognitionLike,
} from "../../lib/speech";
import { AlertBanner, Button } from "../ui/Primitives";

export function SpeakingRecorder({
  promptId,
  questionText,
  onSaveTranscript,
  resetSignal,
}: {
  promptId: string;
  questionText: string;
  onSaveTranscript: (payload: {
    transcript: string;
    audioKey: string | null;
    durationSeconds: number;
  }) => Promise<void>;
  resetSignal?: number;
}) {
  const [recording, setRecording] = useState(false);
  const [micError, setMicError] = useState<string>("");
  const [sttNotice, setSttNotice] = useState<string>("");
  const [transcript, setTranscript] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioKey, setAudioKey] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [saving, setSaving] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (resetSignal !== undefined && resetSignal > 0) {
      setTranscript("");
      setElapsed(0);
    }
  }, [resetSignal]);

  async function startRecording() {
    setMicError("");
    setSttNotice("");

    if (!window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      setMicError(
        "Trình duyệt chỉ cho phép thu âm qua HTTPS. Bạn vẫn có thể gõ hoặc dán transcript câu trả lời bên dưới để luyện và lưu tiến độ.",
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicError(
        "Trình duyệt hiện tại không hỗ trợ thu âm trực tiếp. Bạn vẫn có thể gõ hoặc dán transcript câu trả lời bên dưới để luyện và lưu tiến độ.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
      const supportedType =
        typeof MediaRecorder.isTypeSupported === "function"
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t))
          : undefined;
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || supportedType || "audio/webm",
        });
        const key = `rec-${promptId}-${Date.now()}`;
        try {
          await saveAudioBlob(key, blob);
          setAudioKey(key);
        } catch {
          // keep URL playback even if IndexedDB fails
        }
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setElapsed(0);

      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);

      // Optional browser STT
      const rec = createEnglishSpeechRecognizer();
      if (rec) {
        recognizerRef.current = rec;
        rec.onresult = (ev) => {
          let full = "";
          for (let i = 0; i < ev.results.length; i++) {
            const item = ev.results[i]?.[0];
            if (item?.transcript) full += `${item.transcript} `;
          }
          setTranscript(full.trim());
        };
        rec.onerror = () => {
          setSttNotice(
            "Nhận dạng giọng nói tự động của trình duyệt gặp gián đoạn. Bản ghi âm vẫn được lưu, bạn có thể tự nhập hoặc chỉnh sửa transcript bên dưới.",
          );
        };
        try {
          rec.start();
        } catch {
          setSttNotice("Trình duyệt không bật được nhận dạng giọng nói tự động; bạn tự gõ transcript sau khi nói.");
        }
      } else {
        setSttNotice(
          "Trình duyệt này không có Web Speech API để chép lời tự động. Hệ thống vẫn thu âm và phát lại bình thường; bạn có thể gõ transcript để lưu.",
        );
      }
    } catch {
      setMicError(
        "Không thể truy cập microphone (quyền bị từ chối hoặc chưa cắm thiết bị). Bạn vẫn có thể luyện trả lời bằng cách gõ transcript vào ô bên dưới.",
      );
    }
  }

  function stopRecording() {
    setRecording(false);
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      mediaRecorderRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      recognizerRef.current?.stop();
    } catch {
      // ignore
    }
  }

  async function replayFromIndexedDb() {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.play();
      return;
    }
    if (audioKey) {
      const blob = await loadAudioBlob(audioKey);
      if (blob) {
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        const audio = new Audio(url);
        audio.play();
      }
    }
  }

  async function handleSubmit() {
    setSaving(true);
    try {
      await onSaveTranscript({
        transcript,
        audioKey,
        durationSeconds: elapsed,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {isTtsSupported() && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => speakEnglishText(questionText)}
          >
            <Volume2 className="w-4 h-4" />
            <span>Nghe câu hỏi</span>
          </Button>
        )}

        {!recording ? (
          <Button size="sm" onClick={startRecording}>
            <Mic className="w-4 h-4" />
            <span>Bắt đầu thu âm</span>
          </Button>
        ) : (
          <Button variant="danger" size="sm" onClick={stopRecording}>
            <Square className="w-4 h-4" />
            <span>Dừng thu âm ({elapsed}s)</span>
          </Button>
        )}

        {(audioUrl || audioKey) && (
          <Button variant="secondary" size="sm" onClick={replayFromIndexedDb}>
            <Play className="w-4 h-4" />
            <span>Nghe lại bản ghi</span>
          </Button>
        )}

        {transcript && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setTranscript("");
              setElapsed(0);
            }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Xóa nháp</span>
          </Button>
        )}
      </div>

      {micError && <AlertBanner tone="warn">{micError}</AlertBanner>}
      {sttNotice && <AlertBanner tone="info">{sttNotice}</AlertBanner>}
      <p className="text-xs text-[var(--ink-muted)]">
        Bản thu âm micro lưu trong IndexedDB trên thiết bị này để phát lại; transcript và nhận xét được đồng bộ lên tài khoản của bạn.
      </p>

      <div className="space-y-1">
        <label htmlFor={`transcript-${promptId}`} className="text-xs font-semibold text-[var(--ink-secondary)] block">
          Transcript câu trả lời (có thể tự gõ hoặc chỉnh sửa trực tiếp)
        </label>
        <textarea
          id={`transcript-${promptId}`}
          rows={5}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Transcript sẽ tự điền khi trình duyệt hỗ trợ, hoặc bạn tự gõ nội dung đã nói để đánh giá cấu trúc câu và từ vựng..."
          className="w-full p-3 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
        />
      </div>

      <div className="flex justify-end">
        <Button onClick={handleSubmit} disabled={saving || !transcript.trim()}>
          {saving ? "Đang lưu..." : "Lưu câu trả lời và xem nhận xét"}
        </Button>
      </div>
    </div>
  );
}
