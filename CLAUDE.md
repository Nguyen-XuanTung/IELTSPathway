# IELTSPathway: bàn giao cho phiên sau

Ứng dụng web cá nhân, một người dùng, giúp người Việt ôn IELTS Academic và học tiếng Anh thật.

## Trạng thái (21/12/2026)

- Nhánh `redesign/v2`: giao diện mới, chạy hoàn toàn trong trình duyệt, không đăng nhập. Đã xong Phase 5 (hoàn thiện sau nghiệm thu độc lập). **Đang chờ chủ dự án và ChatGPT nghiệm thu vòng cuối.** Chưa push, chưa merge main.
- Bản xem trước: https://ielts-pathway-preview.hanpath.workers.dev (Worker riêng, chỉ file tĩnh, không API, không D1). Đăng lại: commit, `npm run build:preview`, rồi `npx wrangler deploy -c wrangler.preview.jsonc`. Không được bỏ `-c`, vì thiếu nó là đăng đè production.
- Production vẫn là bản v1.3.0 (`5342a88`).
- Đọc trước: `.ai-local/work.log` (nhật ký, việc còn lại). `.ai-local/BAO_CAO_KIEM_TOAN.md` là kiểm toán bản cũ.

## Mục tiêu của chủ dự án

- Trước hết là **nền tảng ôn IELTS toàn diện**, không phải khóa học tuần tự. Người học tự chọn kỹ năng, dạng bài, chủ đề mỗi lần mở trang.
- Học thật: hiểu, nhớ lâu, dùng được. Không mẹo thi, không thuộc văn mẫu. Nhiều ví dụ gần gũi để đọc to.
- Giao diện cao cấp, cực kỳ đơn giản. Không dashboard, badge, thống kê trang trí. Tốt trên điện thoại và máy tính, nền sáng và tối.
- Đơn giản không có nghĩa là bỏ hình. Chủ dự án muốn hình ảnh sinh động ở những chỗ giúp hiểu kiến thức. 1.486 hình SVG của bản cũ trong `public/assets/visuals/` hiện chưa nối vào giao diện mới.
- 12 bài tình huống chỉ là kho phụ trong Khám phá. Không mở rộng thành chương trình chính.
- Không sao chép cách tổ chức bài của HanPath hay LearnAIWithTung.

## Quy tắc làm việc

- Commit mốc trên `redesign/v2` được phép. Không push, merge, deploy, xóa tính năng hay đụng dữ liệu production khi chưa được yêu cầu.
- Không dùng dịch vụ trả phí khi chưa được đồng ý.
- Không tạo thêm file báo cáo. Cập nhật file sẵn có.
- Dùng script thống kê học liệu, không đưa hàng loạt JSON vào context.
- "0 lỗi" từ các script `validate:*` chỉ chứng minh đúng cấu trúc, không chứng minh học liệu đúng.
- Không nới test để lấy kết quả xanh.

## Lệnh

```bash
npm run build:data            # content/ -> public/data/. Thêm -- --all để xem hết cảnh báo
npm run dev:web               # cổng 5173, cần build:data trước
npm run typecheck && npm run lint && npm test     # test cần public/data
npm run build && npx playwright test              # e2e chạy trên dist/client, nhớ build lại
npx vite preview              # xem bản build
```

`npm run build` và `build:data` ghi lại `public/data`. Đừng chạy vitest cùng lúc, sẽ lỗi ENOENT giả.

Đổi `vite.config.ts` hoặc chạy lại `build:data` thì phải khởi động lại dev server (mã phiên bản dữ liệu được nhúng lúc khởi động).

## Bản đồ mã nguồn

- `src/App.tsx`: mọi route và các đường dẫn cũ chuyển sang đường dẫn mới.
- `src/features/`: từng trang. `src/ui/`: thành phần dùng chung. `src/lib/`: lưu trữ (`store.ts`, IndexedDB), tải dữ liệu, phát âm thanh, ngoại tuyến.
- `shared/domain/`: logic thuần. `practice.ts` chấm bài và ước lượng band, `cards.ts` lịch ôn, `languageCheck` gợi ý lỗi viết.
- `scripts/lib/convert/`: chuyển học liệu cũ. `learn-parser.ts`, `listening.ts`, `grammar-notes.ts`: đọc file soạn tay, cú pháp ghi ở đầu mỗi file.
- `content/learn/`: học liệu mới dạng chữ. Cú pháp ghi ở đầu mỗi file.
  - `grammar/*.txt`: bài ngữ pháp, dòng `%` là hình (trục thời gian, thang, khung lồng).
  - `vocab-ex/*.txt`: câu ví dụ soạn tay cho từ vựng.
  - `speaking/mo-rong.txt`, `writing/lap-luan.txt`: hai trang hướng dẫn (`scripts/lib/guide-text.ts`). Phần `bai-mau` gắn ghi chú từng đoạn vào bài tham khảo.
  - Còn lại trong `content/` là JSON của bản cũ, vẫn đang dùng. Ví dụ ngữ pháp có `"soft": true` là câu đúng ngữ pháp nhưng chưa hay, giao diện không gạch là sai.
- `server/`, `migrations/`: API và D1 của bản cũ. Giao diện mới không gọi tới. `src/pages/`, `src/components/` cũng là mã cũ không còn route, giữ tới khi nghiệm thu xong rồi xóa.

## Âm thanh

- `npm run audio:plan` lập danh sách, `scripts/audio/synth.py` đọc bằng Kokoro-82M trên máy, `npm run audio:merge` ghi mốc thời gian vào `content/learn/audio.json`, `scripts/audio/verify.py` nghe lại bằng Whisper.
- Sửa câu nào thì phải thu lại file chứa câu đó, `build:data` sẽ báo file nào lệch.
- Từ đồng dạng khác âm (read, live, increase) dễ bị đọc sai. Nên viết lại câu hoặc thêm vào `scripts/audio/lexicon.json`.

## Điều dễ hiểu nhầm

- Đề và âm thanh đều tự soạn, giọng tổng hợp Anh và Mỹ. Giao diện phải nói rõ điều này.
- Band chỉ hiện khi làm đề đủ 40 câu, trả lời từ 30 câu và đúng từ 10 câu. Writing và Speaking không có band.
- Câu hỏi video viết từ tiêu đề và mô tả, chưa ai xem video.
- Phiên âm sinh từ `scripts/build-ipa.ts`. Đừng sửa tay `ipa.json`, thêm ngoại lệ vào `FIX`.
- Câu ví dụ từ vựng lấy từ kho câu của trang, lọc từ loại bằng nhãn spaCy trong `content/learn/dict/sent-pos.json`. Thêm câu vào kho thì phải gắn nhãn lại (lệnh trong work.log). Câu sai nghĩa loại bằng `content/learn/dict/ex-reject.txt`. Bảng động từ bất quy tắc ở `shared/domain/morph.ts`.
- `docs/` và các file `*_REPORT.md`, `ARCHITECTURE.md`, `SECURITY_REVIEW.md`, `USER_GUIDE_VI.md` mô tả bản cũ.
