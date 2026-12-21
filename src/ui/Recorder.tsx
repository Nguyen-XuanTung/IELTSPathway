import { useEffect, useRef, useState } from "react";
import { Mic, Play, Square } from "lucide-react";
import { loadAudioBlob, saveAudioBlob } from "@/lib/audioStore";
import { stop as stopPlayer } from "@/lib/player";

/** Ghi âm rồi nghe lại ngay. Bản ghi chỉ nằm trên máy này, không gửi đi đâu. */
export function Recorder({ id, maxSeconds = 180, onSaved }: { id: string; maxSeconds?: number; onSaved?: (seconds: number) => void }) {
  const [state, setState] = useState<"idle" | "asking" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const el = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    loadAudioBlob(id).then((b) => {
      if (!b || !alive) return;
      made = URL.createObjectURL(b);
      setUrl(made);
    }, () => undefined);
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
      if (rec.current?.state === "recording") rec.current.stop();
    };
  }, [id]);

  useEffect(() => {
    if (state !== "recording") return;
    const start = Date.now();
    const timer = window.setInterval(() => {
      const s = Math.floor((Date.now() - start) / 1000);
      setSeconds(s);
      if (s >= maxSeconds) rec.current?.stop();
    }, 250);
    return () => clearInterval(timer);
  }, [state, maxSeconds]);

  async function start() {
    setProblem("");
    stopPlayer();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setProblem("Trình duyệt này không ghi âm được. Bạn vẫn có thể đọc to theo câu mẫu.");
      return;
    }
    setState("asking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const began = Date.now();
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: r.mimeType });
        setState("idle");
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
        saveAudioBlob(id, blob).catch(() => setProblem("Nghe lại được ngay bây giờ, nhưng máy không cho lưu bản ghi."));
        onSaved?.(Math.round((Date.now() - began) / 1000));
      };
      rec.current = r;
      setSeconds(0);
      r.start();
      setState("recording");
    } catch (err) {
      setState("idle");
      setProblem(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Bạn chưa cho phép dùng micro. Mở quyền micro cho trang này trong trình duyệt rồi thử lại."
          : "Không mở được micro. Kiểm tra xem có ứng dụng nào khác đang dùng không.",
      );
    }
  }

  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {state === "recording" ? (
          <button type="button" className="group flex min-h-14 items-center gap-3 rounded-full pr-5 text-lg font-semibold text-bad tabular-nums" onClick={() => rec.current?.stop()}>
            <span aria-hidden className="live relative inline-flex size-14 items-center justify-center rounded-full bg-bad text-page"><Square size={20} fill="currentColor" /></span> Dừng ghi ({mmss})
          </button>
        ) : (
          <button type="button" className="group flex min-h-14 items-center gap-3 rounded-full pr-5 text-lg font-semibold hover:text-[var(--sk,var(--accent))] disabled:opacity-60" disabled={state === "asking"} onClick={() => void start()}>
            <span aria-hidden className="inline-flex size-14 items-center justify-center rounded-full bg-[var(--sk,var(--accent))] text-page transition-transform group-hover:scale-105 group-active:scale-95"><Mic size={24} /></span> {url ? "Ghi lại" : "Ghi âm giọng mình"}
          </button>
        )}
        {url && state !== "recording" ? (
          <button type="button" className="btn btn-line" onClick={() => { stopPlayer(); void el.current?.play(); }}>
            <Play size={17} aria-hidden /> Nghe lại giọng mình
          </button>
        ) : null}
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        {url ? <audio ref={el} src={url} /> : null}
      </div>
      {problem ? <p role="alert" className="mt-2 text-bad">{problem}</p> : null}
    </div>
  );
}
