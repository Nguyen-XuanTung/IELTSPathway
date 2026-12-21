import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, Upload } from "lucide-react";
import { exportBackup, importRecords, isBackupFile, storageBackend, useList } from "@/lib/store";
import { usePrefs, type Prefs } from "@/lib/prefs";
import { convertOldBackup, isOldBackup } from "@/lib/oldData";
import { offlineSize, packBytes, removeOffline, saveOffline, OFFLINE_PACKS, type PackId } from "@/lib/offline";
import { ccLink } from "@/lib/cc";
import { speakWithDevice } from "@/lib/player";
import { Choice, Head, Page } from "@/ui/kit";
import { Block } from "@/ui/list";

const mb = (bytes: number) => `${(bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0).replace(".", ",")} MB`;

export function Settings() {
  const [prefs, set] = usePrefs();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  return (
    <Page>
      <Head title="Cài đặt" />
      <div className="space-y-6">
        <Choice label="Giao diện" value={prefs.theme} onChange={(theme: Prefs["theme"]) => set({ theme })} options={[{ value: "auto", label: "Theo thiết bị" }, { value: "light", label: "Sáng" }, { value: "dark", label: "Tối" }]} />
        <Choice label="Cỡ chữ" value={prefs.textSize} onChange={(textSize: Prefs["textSize"]) => set({ textSize })} options={[{ value: "m", label: "Vừa" }, { value: "l", label: "Lớn" }]} />
        <Choice label="Giọng đọc" value={prefs.accent} onChange={(accent: Prefs["accent"]) => { set({ accent }); speakWithDevice(accent === "uk" ? "This is a British voice." : "This is an American voice.", "accent"); }} options={[{ value: "us", label: "Anh Mỹ" }, { value: "uk", label: "Anh Anh" }]} />
        <Choice label="Tốc độ nghe" value={String(prefs.rate)} onChange={(r) => set({ rate: Number(r) })} options={["0.7", "0.85", "1", "1.15"].map((r) => ({ value: r, label: `${r.replace(".", ",")}×` }))} />
      </div>
      <p className="mt-4 text-soft">Các bài nghe dùng giọng tổng hợp được thu sẵn và kiểm tra lại với lời thoại. Những chỗ chưa thu sẵn sẽ dùng giọng máy của thiết bị, nên nghe khác nhau tùy điện thoại hay máy tính.</p>
      <Backup />
      <Offline />
      <Sources />
    </Page>
  );
}

const SOURCES: { what: string; by: string; href?: string; license: string; licenseHref?: string }[] = [
  { what: "Bài đọc, bài nghe, đề, từ vựng, ngữ pháp", by: "IELTSPathway tự soạn, không phải đề IELTS chính thức", license: "" },
  { what: "Giọng đọc thu sẵn", by: "Kokoro-82M, giọng tổng hợp", href: "https://huggingface.co/hexgrad/Kokoro-82M", license: "Apache 2.0", licenseHref: "https://www.apache.org/licenses/LICENSE-2.0" },
  { what: "Phiên âm", by: "misaki, đã chỉnh cách ghi và sửa một số từ", href: "https://github.com/hexgrad/misaki", license: "Apache 2.0", licenseHref: "https://www.apache.org/licenses/LICENSE-2.0" },
  { what: "Thứ tự từ thông dụng", by: "New General Service List 1.2 của Browne, Culligan và Phillips, đã thêm nghĩa tiếng Việt", href: "https://www.newgeneralservicelist.com/", license: "CC BY-SA 4.0", licenseHref: ccLink("CC BY-SA 4.0") ?? undefined },
  { what: "Ảnh chụp", by: "Wikimedia Commons, đã cắt và thu nhỏ. Tên tác giả và giấy phép nằm dưới từng ảnh", href: "https://commons.wikimedia.org/", license: "CC0, CC BY, CC BY-SA hoặc thuộc phạm vi công cộng" },
  { what: "Phông chữ", by: "Source Sans 3, Literata, Alegreya Sans, Playwrite VN (đã cắt bớt ký tự)", license: "OFL 1.1", licenseHref: "https://openfontlicense.org/" },
  { what: "Biểu tượng", by: "Lucide", href: "https://lucide.dev/", license: "ISC", licenseHref: "https://lucide.dev/license" },
];

function Sources() {
  return (
    <Block id="nguon" title="Nguồn và giấy phép" note="Video trong Khám phá là liên kết tới YouTube, thuộc về các kênh đăng chúng.">
      <dl className="space-y-3">
        {SOURCES.map((s) => (
          <div key={s.what}>
            <dt className="font-semibold">{s.what}</dt>
            <dd className="text-soft">
              {s.href ? <a className="link" href={s.href} target="_blank" rel="noreferrer">{s.by}</a> : s.by}
              {s.license ? <>. Giấy phép {s.licenseHref ? <a className="link" href={s.licenseHref} target="_blank" rel="noreferrer">{s.license}</a> : s.license}</> : null}.
            </dd>
          </div>
        ))}
      </dl>
    </Block>
  );
}

function Backup() {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const total = useList("card").length + useList("draft").length + useList("attempt").length + useList("mistake").length;
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportBackup())], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `ieltspathway-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    setMessage({ ok: true, text: "Đã tạo file sao lưu. Cất file này ở nơi an toàn, ví dụ Google Drive." });
  };
  const open = async (f: File) => {
    try {
      const data = JSON.parse(await f.text()) as unknown;
      if (isBackupFile(data)) {
        const r = await importRecords(data.records);
        setMessage({ ok: true, text: `Đã khôi phục: thêm ${r.added} mục, cập nhật ${r.updated} mục, giữ nguyên ${r.kept} mục đang mới hơn trên máy.` });
      } else if (isOldBackup(data)) {
        const { records, counts } = await convertOldBackup(data);
        await importRecords(records);
        setMessage({ ok: true, text: `Đã chuyển dữ liệu bản cũ: ${counts.cards} từ đang ôn, ${counts.essays} bài viết, ${counts.mistakes} lỗi trong sổ, ${counts.attempts} lần làm bài đọc. Phần còn lại được giữ nguyên trong file sao lưu mới.` });
      } else setMessage({ ok: false, text: "Đây không phải file sao lưu của IELTSPathway. Dữ liệu trên máy không thay đổi." });
    } catch {
      setMessage({ ok: false, text: "Không đọc được file này. Dữ liệu trên máy không thay đổi." });
    }
  };
  return (
    <Block id="backup" title="Sao lưu và khôi phục" note={storageBackend() === "memory" ? "Trình duyệt đang chặn lưu trữ, nên mọi thứ sẽ mất khi đóng trang. Hãy xuất file trước khi rời đi." : `Tiến độ chỉ nằm trên trình duyệt này, hiện có ${total} mục. Xuất một file để chuyển sang máy khác hoặc phòng khi xóa dữ liệu trình duyệt.`}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" onClick={save}><Download size={18} aria-hidden /> Xuất file sao lưu</button>
        <button type="button" className="btn btn-line" onClick={() => file.current?.click()}><Upload size={18} aria-hidden /> Khôi phục từ file</button>
        <input ref={file} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label="Chọn file sao lưu" onChange={(e) => { const f = e.target.files?.[0]; if (f) void open(f); e.target.value = ""; }} />
      </div>
      {message ? <p role="status" className={`mt-3 ${message.ok ? "text-good" : "text-bad"}`}>{message.text}</p> : null}
      <p className="mt-3 text-soft">Khôi phục là gộp vào, không ghi đè: mục nào mới hơn thì được giữ. File xuất từ phiên bản cũ (1.x) cũng dùng được ở đây. Bản ghi âm không nằm trong file sao lưu.</p>
    </Block>
  );
}

function Offline() {
  const [sizes, setSizes] = useState<Partial<Record<PackId, number>>>({});
  const [busy, setBusy] = useState<{ id: PackId; done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [bytes, setBytes] = useState<Partial<Record<PackId, number>>>({});
  useEffect(() => void packBytes().then(setBytes), []);
  const supported = "caches" in window;
  useEffect(() => {
    if (supported) void offlineSize().then(setSizes);
  }, [supported, busy]);
  const load = async (id: PackId) => {
    setError("");
    setBusy({ id, done: 0, total: 1 });
    try {
      await saveOffline(id, (done, total) => setBusy({ id, done, total }));
    } catch {
      setError("Chưa tải xong. Kiểm tra mạng hoặc dung lượng máy rồi bấm tải lại, phần đã tải vẫn được giữ.");
    }
    setBusy(null);
  };
  return (
    <Block id="offline" title="Học khi mất mạng" note="Trang nào đã mở thì lần sau mở được cả khi mất mạng. Muốn chắc chắn, hãy tải sẵn cả phần bạn cần.">
      {!supported ? <p>Trình duyệt này không hỗ trợ lưu để học khi mất mạng.</p> : (
        <ul className="rows">
          {OFFLINE_PACKS.map((p) => {
            const have = sizes[p.id];
            const mine = busy?.id === p.id;
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <span><strong>{p.name}</strong><span className="block text-soft">{p.about}</span></span>
                {mine ? <span role="status" className="text-accent">Đang tải {Math.round((busy.done / busy.total) * 100)}%</span> : have ? (
                  <span className="flex items-center gap-1"><span className="font-semibold text-good">Đã tải, {mb(have)}</span><button type="button" className="btn btn-text" onClick={() => void removeOffline(p.id).then(offlineSize).then(setSizes)}>Xóa</button></span>
                ) : <button type="button" className="btn btn-line" disabled={!!busy} onClick={() => void load(p.id)}>{have === 0 ? "Cập nhật" : "Tải về"}{bytes[p.id] ? `, ${mb(bytes[p.id]!)}` : ""}</button>}
              </li>
            );
          })}
        </ul>
      )}
      {error ? <p role="alert" className="mt-2 text-bad">{error}</p> : null}
    </Block>
  );
}
