import { useEffect, useState } from "react";
import { FileDown, Printer, Volume2 } from "lucide-react";
import { apiFetchRaw, apiGet } from "../../lib/api";
import { speakEnglishText } from "../../lib/speech";
import { AlertBanner, Button, Card, Timer } from "../ui/Primitives";
import type { EmergencyKits } from "./playbookTypes";

export function RescueAndQuickReviewSection() {
  const [subTab, setSubTab] = useState<"quick" | "writing_kit" | "speaking_kit">("quick");
  const [kits, setKits] = useState<EmergencyKits | null>(null);
  const [quickMode, setQuickMode] = useState<"5m" | "15m" | "30m" | "exam_eve">("15m");
  const [previewHtml, setPreviewHtml] = useState("");
  const [busy, setBusy] = useState(false);
  const [pdfNotice, setPdfNotice] = useState("");
  const [task1Min, setTask1Min] = useState(20);
  const [task2Min, setTask2Min] = useState(40);
  const [timerSec, setTimerSec] = useState(20 * 60);
  const [timerRun, setTimerRun] = useState(false);

  useEffect(() => {
    apiGet<EmergencyKits>("/api/playbook/pack/emergency-kits.json")
      .then(setKits)
      .catch(() => undefined);
  }, []);

  async function previewHandbook(mode = quickMode) {
    setBusy(true);
    setPdfNotice("");
    try {
      const res = await apiFetchRaw("/api/playbook/handbook-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setPreviewHtml(await res.text());
    } catch (err) {
      setPdfNotice(err instanceof Error ? err.message : "Không thể tạo bản xem trước.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadHandbookPdf() {
    setBusy(true);
    setPdfNotice("");
    try {
      const res = await apiFetchRaw("/api/playbook/handbook-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: quickMode }),
      });
      if (!res.ok) {
        const txt = await res.text();
        let msg = txt;
        try {
          const j = JSON.parse(txt) as { error?: string };
          if (j.error) msg = j.error;
        } catch {
          // keep text
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "my-ielts-playbook.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfNotice(err instanceof Error ? err.message : "Không thể xuất PDF trực tiếp.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          { id: "quick", label: "Quick Review trước ngày thi & PDF cá nhân" },
          { id: "writing_kit", label: "Emergency Writing Kit (10 bước cứu nguy)" },
          { id: "speaking_kit", label: "Speaking Emergency Kit (6 tình huống)" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`min-h-[38px] px-3 py-1.5 rounded-md border font-medium cursor-pointer ${
              subTab === t.id
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === "quick" && (
        <Card className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold">Quick Review: Cẩm nang cá nhân gọn nhẹ trước giờ thi</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Chỉ xuất các khung Writing/Speaking bạn đã chọn, câu chuyện cá nhân và lỗi bạn hay lặp (không in toàn bộ kho hàng nghìn mục).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { id: "5m", label: "Ôn nhanh 5 phút" },
              { id: "15m", label: "Ôn 15 phút" },
              { id: "30m", label: "Ôn 30 phút" },
              { id: "exam_eve", label: "Ôn trước ngày thi" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setQuickMode(m.id as typeof quickMode)}
                className={`min-h-[36px] px-3 py-1 rounded border cursor-pointer ${
                  quickMode === m.id
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]"
                }`}
              >
                {m.label}
              </button>
            ))}
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => previewHandbook(quickMode)}>
              <Printer className="w-4 h-4" />
              <span>Xem cẩm nang rút gọn</span>
            </Button>
            <Button size="sm" disabled={busy} onClick={downloadHandbookPdf}>
              <FileDown className="w-4 h-4" />
              <span>Tải PDF A4 cá nhân</span>
            </Button>
          </div>
          {pdfNotice && <AlertBanner tone="warn">{pdfNotice}</AlertBanner>}
          {previewHtml && (
            <iframe
              title="Xem trước cẩm nang cá nhân Playbook"
              srcDoc={previewHtml}
              className="w-full h-96 bg-white rounded border border-[var(--border-strong)]"
            />
          )}
        </Card>
      )}

      {subTab === "writing_kit" && kits && (
        <div className="space-y-4">
          <Card className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-sm">Phân bổ thời gian tùy chỉnh (Task 1 ~20p / Task 2 ~40p)</div>
              <div className="flex items-center gap-2">
                <Timer initialSeconds={timerSec} running={timerRun} />
                <Button size="sm" variant="secondary" onClick={() => setTimerRun((r) => !r)}>
                  {timerRun ? "Tạm dừng" : "Chạy đồng hồ"}
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span>Task 1 (phút):</span>
                <input
                  type="number"
                  min={10}
                  max={30}
                  value={task1Min}
                  onChange={(e) => {
                    const v = Number(e.target.value) || 20;
                    setTask1Min(v);
                    setTimerSec(v * 60);
                  }}
                  className="w-16 px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span>Task 2 (phút):</span>
                <input
                  type="number"
                  min={20}
                  max={50}
                  value={task2Min}
                  onChange={(e) => {
                    const v = Number(e.target.value) || 40;
                    setTask2Min(v);
                    setTimerSec(v * 60);
                  }}
                  className="w-16 px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {kits.writingKit.timeStrategies.map((ts) => (
                <div key={ts.id} className="p-2.5 rounded bg-[var(--bg-subtle)] space-y-1">
                  <div className="font-semibold">{ts.titleVi}</div>
                  {ts.phases.map((ph) => (
                    <div key={ph.minuteRange}>
                      <strong>{ph.minuteRange}:</strong> {ph.focusVi} ({ph.priorityChecklistVi})
                    </div>
                  ))}
                  <div className="text-[var(--semantic-warn)] pt-1">{ts.lowTimeTriageVi}</div>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {kits.writingKit.tacticalGuides.map((g) => (
              <Card key={g.id} className="space-y-2 text-xs">
                <h3 className="text-sm font-bold text-[var(--accent-primary)]">{g.titleVi}</h3>
                <p className="text-[var(--ink-secondary)] m-0">{g.summaryVi}</p>
                <ul className="list-disc pl-4 m-0 space-y-0.5">
                  {g.stepsVi.map((st, i) => (
                    <li key={i}>{st}</li>
                  ))}
                </ul>
                <div className="p-2 rounded bg-[var(--bg-subtle)]">
                  <div className="font-editorial">{g.quickExampleEn}</div>
                  <div className="text-[var(--ink-secondary)]">{g.quickExampleVi}</div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {subTab === "speaking_kit" && kits && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {kits.speakingKit.map((sit) => (
            <Card key={sit.id} className="space-y-2.5 text-xs">
              <h3 className="text-base font-bold text-[var(--accent-primary)]">{sit.titleVi}</h3>
              <div className="p-2 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                <strong>Quy tắc giám khảo:</strong> {sit.examinerRuleVi}
                <div className="text-[var(--semantic-warn)] mt-0.5">
                  <strong>Tránh lạm dụng:</strong> {sit.whenNotToOveruseVi}
                </div>
              </div>
              <div className="space-y-2">
                {sit.phrases.map((ph) => (
                  <div key={ph.en} className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-editorial text-sm font-semibold">{ph.en}</span>
                      <button
                        type="button"
                        onClick={() => speakEnglishText(ph.exampleEn)}
                        aria-label={`Nghe ví dụ ${ph.en}`}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[var(--ink-secondary)]">{ph.vi} ({ph.contextVi})</div>
                    <div className="font-editorial text-[var(--ink-muted)]">{ph.exampleEn}</div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
