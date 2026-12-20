# IELTSPathway: bàn giao cho phiên sau

Ứng dụng web cá nhân, một người dùng, giúp người Việt học tiếng Anh và IELTS Academic.

## Trạng thái (20/12/2026)

- Đã kiểm toán xong bản v1.3.0 (`5342a88`). **Đang chờ chủ dự án chốt hướng phát triển. Chưa được sửa sản phẩm.**
- Đọc trước: `.ai-local/BAO_CAO_KIEM_TOAN.md` (kết quả, lỗi, đề xuất), `.ai-local/work.log` (nhật ký).

## Mục tiêu của chủ dự án

- Học tiếng Anh thật: hiểu, nhớ lâu, dùng được. Không học mẹo thi hay thuộc văn mẫu.
- Nghe nhiều, đọc to nhiều, tự diễn đạt. Câu mẫu gần gũi, đúng trình độ.
- Giao diện như sản phẩm giáo dục được thiết kế cẩn thận, không phải dashboard nhiều thẻ, badge và thống kê. Tốt trên cả điện thoại và máy tính.
- Không sao chép cách tổ chức bài của HanPath hay LearnAIWithTung.

## Quy tắc làm việc

- Không commit, push, deploy, xóa tính năng hay đụng dữ liệu production khi chưa được yêu cầu.
- Không gọi API trả phí khi chưa được đồng ý.
- Không tạo thêm file báo cáo. Cập nhật file sẵn có.
- Dùng script thống kê học liệu, không đưa hàng loạt JSON vào context.
- "0 lỗi" từ các script `validate:*` chỉ chứng minh đúng cấu trúc, không chứng minh học liệu đúng.

## Lệnh

```bash
npm run dev            # API 3001, web 5173
npm run typecheck && npm run lint && npm test
npm run validate:content      # và :playbook, :discovery, :translations (chỉ đọc)
npm run build
```

Thử nghiệm không đụng dữ liệu học thật trong `data/ielts-pathway.db`: chạy `dist/server/index.js` với `IELTS_DB_PATH` trỏ ra ngoài repo, `AUTH_REQUIRED=false`, `HOST=127.0.0.1` và một `PORT` riêng.

Các script **có ghi đè file**: `build:*`, `coverage:content`, `screenshots`, `scripts/simulate-learning.ts`, `scripts/link-topics.ts`.

## Bản đồ mã nguồn

- `src/pages/`, `src/components/`: giao diện React. Route ở `src/App.tsx`, menu ở `src/components/layout/AppShell.tsx`.
- `server/`: API Hono. `index.ts` chạy local (Node, SQLite), `worker.ts` chạy cloud (Cloudflare Workers, D1).
- `shared/domain/`: logic thuần như FSRS, chấm điểm, bộ bắt lỗi Writing, kế hoạch học.
- `content/`: học liệu JSON. `migrations/`: D1.
- `ARCHITECTURE.md`, `SECURITY_REVIEW.md`, `.env.example` còn nhắc Turso và Render. Hệ thống thật dùng Cloudflare.

## Điều dễ hiểu nhầm

- Không có Listening: không âm thanh, không transcript. Giọng đọc là giọng máy của thiết bị.
- Câu hỏi video được viết từ tiêu đề và mô tả, chưa ai xem video.
- Lựa chọn trắc nghiệm không được xáo trộn, đáp án đúng thường đứng đầu.
- `writingAnalyzer.ts` là khoảng 12 biểu thức chính quy, có bắt nhầm câu đúng.
- Nút "Lưu đọc offline" không giúp mở ứng dụng khi mất mạng.
