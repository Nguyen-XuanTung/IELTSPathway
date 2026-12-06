import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, History, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import { apiGet, apiPost, apiPut } from "../../lib/api";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import type { PlaybookTemplate, UserTemplateItem, UserTemplateVersion } from "./playbookTypes";

export function PersonalTemplateEditorModal({
  open,
  onClose,
  baseTemplate,
  existingUserTemplate,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  baseTemplate?: PlaybookTemplate | null;
  existingUserTemplate?: UserTemplateItem | null;
  onSaved: () => Promise<void> | void;
}) {
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [roleTag, setRoleTag] = useState<"default" | "fallback" | "custom">("default");
  const [isFavorite, setIsFavorite] = useState(false);
  const [personalNotesVi, setPersonalNotesVi] = useState("");
  const [changeNote, setChangeNote] = useState("Điều chỉnh cụm từ cho dễ nhớ");
  const [sections, setSections] = useState<UserTemplateItem["sections"]>([]);
  const [versions, setVersions] = useState<UserTemplateVersion[]>([]);
  const [showVersions, setShowVersions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    setStatusMsg("");
    setShowVersions(false);
    if (existingUserTemplate) {
      setTitle(existingUserTemplate.title);
      setLevel(existingUserTemplate.level);
      setRoleTag(existingUserTemplate.roleTag);
      setIsFavorite(existingUserTemplate.isFavorite);
      setPersonalNotesVi(existingUserTemplate.personalNotesVi);
      setSections(existingUserTemplate.sections);
      apiGet<{ versions: UserTemplateVersion[] }>(
        `/api/playbook/user-templates/${existingUserTemplate.id}/versions`,
      )
        .then((r) => setVersions(r.versions ?? []))
        .catch(() => setVersions([]));
    } else if (baseTemplate) {
      setTitle(`${baseTemplate.groupTitleVi} (Bản cá nhân)`);
      setLevel(baseTemplate.level);
      setRoleTag("default");
      setIsFavorite(true);
      setPersonalNotesVi(baseTemplate.explanationVi);
      setSections(
        baseTemplate.sections.map((s) => ({
          key: s.key,
          labelVi: s.labelVi,
          purposeVi: s.purposeVi,
          templateEn: s.templateEn,
          translationVi: s.translationVi,
          fixedPhrases: s.fixedPhrases,
        })),
      );
      setVersions([]);
    }
  }, [open, baseTemplate, existingUserTemplate]);

  if (!open) return null;

  const skill = existingUserTemplate?.skill ?? baseTemplate?.skill ?? "writing_task_2";
  const groupKey = existingUserTemplate?.groupKey ?? baseTemplate?.groupKey ?? "agree_or_disagree";

  function moveSection(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const tmp = next[idx]!;
      next[idx] = next[target]!;
      next[target] = tmp;
      return next;
    });
  }

  function updateSection(idx: number, patch: Partial<UserTemplateItem["sections"][number]>) {
    setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }

  function addSection() {
    setSections((prev) => [
      ...prev,
      {
        key: `sec-${prev.length + 1}`,
        labelVi: `Phần bổ sung ${prev.length + 1}`,
        purposeVi: "Mở rộng ý hoặc thêm câu chuyển tiếp",
        templateEn: "For instance, [slot_example] helps clarify why [slot_reason].",
        translationVi: "Ví dụ, [ví dụ] giúp làm rõ vì sao [lý do].",
        fixedPhrases: ["For instance,"],
      },
    ]);
  }

  async function saveTemplate() {
    if (!title.trim() || sections.length === 0) return;
    setSaving(true);
    setStatusMsg("");
    try {
      const payload = {
        baseTemplateId: existingUserTemplate?.baseTemplateId ?? baseTemplate?.id ?? null,
        skill,
        groupKey,
        level,
        title: title.trim(),
        roleTag,
        isFavorite,
        sections,
        personalNotesVi,
        changeNote: changeNote.trim() || "Cập nhật khung cá nhân",
      };
      if (existingUserTemplate) {
        const res = await apiPut<{ currentVersion: number }>(
          `/api/playbook/user-templates/${existingUserTemplate.id}`,
          payload,
        );
        setStatusMsg(`Đã lưu phiên bản v${res.currentVersion}.`);
        const vRes = await apiGet<{ versions: UserTemplateVersion[] }>(
          `/api/playbook/user-templates/${existingUserTemplate.id}/versions`,
        ).catch(() => ({ versions: [] }));
        setVersions(vRes.versions ?? []);
      } else {
        await apiPost("/api/playbook/user-templates", payload);
        setStatusMsg("Đã tạo khung cá nhân mới (khung gốc hệ thống vẫn được giữ nguyên).");
      }
      await onSaved();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Không thể lưu khung lúc này.");
    } finally {
      setSaving(false);
    }
  }

  async function restoreVersion(versionNumber: number) {
    if (!existingUserTemplate) return;
    setSaving(true);
    try {
      await apiPost(`/api/playbook/user-templates/${existingUserTemplate.id}/restore`, {
        versionNumber,
      });
      const target = versions.find((v) => v.versionNumber === versionNumber);
      if (target) {
        setTitle(target.snapshot.title);
        setSections(target.snapshot.sections);
        setPersonalNotesVi(target.snapshot.personalNotesVi);
      }
      const vRes = await apiGet<{ versions: UserTemplateVersion[] }>(
        `/api/playbook/user-templates/${existingUserTemplate.id}/versions`,
      );
      setVersions(vRes.versions ?? []);
      setStatusMsg(`Đã khôi phục nội dung từ phiên bản v${versionNumber}.`);
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Trình chỉnh sửa bộ khung cá nhân"
    >
      <Card className="w-full max-w-3xl max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-lg font-bold">Chỉnh sửa bộ khung cá nhân</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Bản tùy chỉnh được lưu riêng và có lịch sử phiên bản; cập nhật học liệu sau này không ghi đè dữ liệu của bạn.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình chỉnh sửa khung"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-semibold">Tên bộ khung của bạn</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-xs font-semibold">Vai trò khung</span>
              <select
                value={roleTag}
                onChange={(e) => setRoleTag(e.target.value as typeof roleTag)}
                className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              >
                <option value="default">Khung mặc định chính</option>
                <option value="fallback">Khung dự phòng</option>
                <option value="custom">Bản biến thể riêng</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold">Cấp độ</span>
              <select
                value={level}
                onChange={(e) => setLevel(Number(e.target.value) as 1 | 2 | 3)}
                className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              >
                <option value={1}>Cấp 1: Dễ nhớ</option>
                <option value={2}>Cấp 2: Mặc định</option>
                <option value={3}>Cấp 3: Nâng cao</option>
              </select>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isFavorite}
              onChange={(e) => setIsFavorite(e.target.checked)}
            />
            <span>Đánh dấu yêu thích (hiện ở Quick Review)</span>
          </label>
          {existingUserTemplate && versions.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setShowVersions((v) => !v)}>
              <History className="w-4 h-4" />
              <span>{showVersions ? "Ẩn lịch sử phiên bản" : `Lịch sử phiên bản (${versions.length})`}</span>
            </Button>
          )}
        </div>

        {showVersions && versions.length > 0 && (
          <div className="p-3 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2 text-xs">
            <div className="font-semibold">Khôi phục nhanh phiên bản trước:</div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {versions.map((ver) => (
                <div
                  key={ver.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-2 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                >
                  <div>
                    <span className="font-mono-num font-bold">v{ver.versionNumber}</span> | {ver.changeNote} |{" "}
                    <span className="text-[var(--ink-muted)]">{ver.createdAt.slice(0, 16).replace("T", " ")}</span>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => restoreVersion(ver.versionNumber)}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục v{ver.versionNumber}</span>
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Các đoạn / thành phần trong khung ({sections.length})</span>
            <Button variant="secondary" size="sm" onClick={addSection}>
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm đoạn hoặc chỗ điền</span>
            </Button>
          </div>
          {sections.map((sec, idx) => (
            <div
              key={`${sec.key}-${idx}`}
              className="p-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={sec.labelVi}
                  onChange={(e) => updateSection(idx, { labelVi: e.target.value })}
                  className="font-semibold px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Đưa đoạn lên"
                    onClick={() => moveSection(idx, -1)}
                    className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Đưa đoạn xuống"
                    onClick={() => moveSection(idx, 1)}
                    className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {sections.length > 1 && (
                    <button
                      type="button"
                      aria-label="Xóa đoạn"
                      onClick={() => setSections((p) => p.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--semantic-error)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={2}
                value={sec.templateEn}
                onChange={(e) => updateSection(idx, { templateEn: e.target.value })}
                placeholder="Mẫu tiếng Anh (dùng [slot] cho chỗ cần điền)..."
                className="w-full p-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-editorial text-sm"
              />
              <textarea
                rows={2}
                value={sec.translationVi}
                onChange={(e) => updateSection(idx, { translationVi: e.target.value })}
                placeholder="Bản dịch tiếng Việt..."
                className="w-full p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold">Ghi chú cá nhân (khi nào dùng / cần tránh)</span>
            <textarea
              rows={2}
              value={personalNotesVi}
              onChange={(e) => setPersonalNotesVi(e.target.value)}
              className="w-full p-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Ghi chú phiên bản lần sửa này</span>
            <input
              type="text"
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
          </label>
        </div>

        {statusMsg && <AlertBanner tone="ok">{statusMsg}</AlertBanner>}

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button disabled={saving} onClick={saveTemplate}>
            <Save className="w-4 h-4" />
            <span>{saving ? "Đang lưu..." : "Lưu khung cá nhân"}</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
