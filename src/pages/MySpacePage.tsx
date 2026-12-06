import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { SupportLevel } from "@shared/schemas/discovery";
import {
  fetchDiscoveryBootstrap,
  patchDiscoveryProfile,
  type DiscoveryProfileClient,
} from "../lib/discovery";
import { listOfflineDiscoveryItems, removeOfflineDiscoveryItem, type OfflineSavedDiscoveryItem } from "../lib/offlineDiscovery";
import { Button, Card } from "../components/ui/Primitives";

const SUPPORT_LABELS: Record<SupportLevel, string> = {
  1: "Mức 1: Song ngữ đầy đủ",
  2: "Mức 2: Tiếng Anh trước (English first)",
  3: "Mức 3: Ưu tiên tiếng Anh (English immersion)",
  4: "Mức 4: Tự luyện không gợi ý trước khi nộp",
};

export function MySpacePage() {
  const [profile, setProfile] = useState<DiscoveryProfileClient | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [inProgressCount, setInProgressCount] = useState(0);
  const [offlineItems, setOfflineItems] = useState<OfflineSavedDiscoveryItem[]>([]);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    fetchDiscoveryBootstrap()
      .then((res) => {
        setProfile(res.profile);
        setSavedCount(res.states.filter((s) => s.saved).length);
        setInProgressCount(res.states.filter((s) => s.consumeStatus === "in_progress").length);
      })
      .catch(() => undefined);
    listOfflineDiscoveryItems()
      .then(setOfflineItems)
      .catch(() => undefined);
  }, []);

  async function updateSupport(patch: Partial<DiscoveryProfileClient>) {
    const res = await patchDiscoveryProfile(patch);
    setProfile(res.profile);
    setSavedMsg("Đã lưu tùy chọn hỗ trợ đồng bộ vào tài khoản.");
  }

  return (
    <div className="space-y-5" data-testid="my-space-hub">
      <div className="pb-3 border-b border-[var(--border-subtle)] space-y-1">
        <h1 className="text-2xl font-bold">Của tôi</h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
          Quản lý ôn tập, nội dung đã lưu, bộ khung cá nhân, hỗ trợ tiếng Việt theo kỹ năng và sao lưu dữ liệu.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Học lại */}
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Học lại & củng cố trí nhớ</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link to="/errors" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white font-medium">
              Sổ lỗi sai & Smart Review
            </Link>
            <Link to="/flashcards" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              Từ & Cụm từ đến hạn (FSRS)
            </Link>
            <Link to="/grammar" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Ngữ pháp nền tảng
            </Link>
            <Link to="/vocabulary" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Từ điển IELTS
            </Link>
          </div>
        </Card>

        {/* Nội dung của tôi */}
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Nội dung của tôi</h2>
          <div className="text-xs text-[var(--ink-secondary)]">
            Đang đọc/xem: <strong>{inProgressCount}</strong> | Đã lưu Discovery:{" "}
            <strong>{savedCount}</strong> | Lưu ngoại tuyến: <strong>{offlineItems.length}</strong>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link to="/bookmarks" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              Bài đã lưu
            </Link>
            <Link to="/history" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Lịch sử học tập
            </Link>
            <Link to="/notes" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Ghi chú cá nhân
            </Link>
          </div>

          {offlineItems.length > 0 && (
            <div className="space-y-1.5 pt-1 text-xs">
              <div className="font-semibold">Đã tải đọc ngoại tuyến:</div>
              {offlineItems.map((it) => (
                <div key={it.itemKey} className="flex items-center justify-between gap-2 p-2 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <span>{it.title}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await removeOfflineDiscoveryItem(it.itemKey);
                      setOfflineItems((prev) => prev.filter((x) => x.itemKey !== it.itemKey));
                    }}
                    className="underline text-[var(--semantic-error)] cursor-pointer"
                  >
                    Gỡ
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* IELTS cá nhân */}
        <Card className="space-y-3">
          <h2 className="text-base font-bold">IELTS cá nhân</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link to="/playbook" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white font-medium">
              My Playbook (Bộ khung cá nhân)
            </Link>
            <Link to="/playbook/stories" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              Story Bank của tôi
            </Link>
            <Link to="/analytics" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Tiến độ & Readiness
            </Link>
            <Link to="/study-plan" className="min-h-[38px] inline-flex items-center px-3 py-1.5 rounded border border-[var(--border-subtle)]">
              Lộ trình 24 tuần
            </Link>
          </div>
        </Card>

        {/* Cài đặt nhanh & giảm dần hỗ trợ Việt */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">Cài đặt & Mức hỗ trợ tiếng Việt</h2>
            <Link to="/settings" className="text-xs font-semibold text-[var(--accent-primary)] underline">
              Cài đặt đầy đủ & Backup
            </Link>
          </div>

          {profile ? (
            <div className="space-y-2.5 text-xs">
              <div>
                <label htmlFor="reading-support-select" className="block font-medium mb-1">
                  Hỗ trợ khi đọc truyện/bài khám phá:
                </label>
                <select
                  id="reading-support-select"
                  aria-label="Hỗ trợ đọc Discovery"
                  value={profile.readingSupportLevel}
                  onChange={(e) => updateSupport({ readingSupportLevel: Number(e.target.value) as SupportLevel })}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                >
                  {([1, 2, 3, 4] as SupportLevel[]).map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {SUPPORT_LABELS[lvl]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="video-support-select" className="block font-medium mb-1">
                  Hỗ trợ khi xem video:
                </label>
                <select
                  id="video-support-select"
                  aria-label="Hỗ trợ xem video"
                  value={profile.videoSupportLevel}
                  onChange={(e) => updateSupport({ videoSupportLevel: Number(e.target.value) as SupportLevel })}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                >
                  {([1, 2, 3, 4] as SupportLevel[]).map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {SUPPORT_LABELS[lvl]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span>Độ khó ưu tiên ({profile.preferredCefr}):</span>
                <Button size="sm" variant="secondary" onClick={() => patchDiscoveryProfile({ feedbackAction: "easier" }).then((r) => setProfile(r.profile))}>
                  Dễ hơn
                </Button>
                <Button size="sm" variant="secondary" onClick={() => patchDiscoveryProfile({ feedbackAction: "harder" }).then((r) => setProfile(r.profile))}>
                  Khó hơn
                </Button>
              </div>
              {savedMsg && <div className="text-[var(--semantic-ok)]">{savedMsg}</div>}
            </div>
          ) : (
            <div className="text-xs text-[var(--ink-muted)]">Đang tải cấu hình...</div>
          )}
        </Card>
      </div>
    </div>
  );
}
