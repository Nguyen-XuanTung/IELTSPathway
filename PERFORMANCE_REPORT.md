# Báo cáo hiệu năng hệ thống IELTS Pathway 7.5

Báo cáo ghi lại các thông số đo trực tiếp trên bản đóng gói production (`vite build && node scripts/build-server.mjs`) và cơ sở dữ liệu SQLite với toàn bộ 8.689 mục học liệu và 1.830 tài nguyên trực quan.

## 1. Dung lượng đóng gói Frontend (Vite 6)

Nhờ tách riêng thư viện nền tảng qua `manualChunks` (`react-vendor`, `icons`), không có chunk JavaScript nào vượt ngưỡng cảnh báo 500 kB của Vite, và toàn bộ dữ liệu học liệu nằm phía máy chủ (không nhúng JSON nặng vào bundle trình duyệt):

| Tệp tài nguyên đóng gói | Kích thước gốc | Kích thước nén gzip | Vai trò |
| :--- | :---: | :---: | :--- |
| `dist/client/assets/index-*.js` | 461,9 KB (472,95 kB) | 129,46 kB | Mã nguồn giao diện các trang học tập |
| `dist/client/assets/react-vendor-*.js` | 50,6 KB (51,83 kB) | 18,32 kB | React 19, React DOM và React Router |
| `dist/client/assets/icons-*.js` | 23,5 KB (24,09 kB) | 4,89 kB | Biểu tượng Lucide React |
| `dist/client/assets/index-*.css` | 32,3 KB (33,08 kB) | 7,04 kB | Giao diện Tailwind CSS v4 (sáng và tối) |

Tổng cộng toàn bộ gói tải lần đầu dưới 160 kB gzip. Toàn bộ 950 tệp SVG minh họa từ vựng và chủ đề trong `public/assets/visuals/` được trình duyệt tải lười (`loading="lazy"` và `decoding="async"`) khi người học mở đúng từ vựng hoặc chủ đề đó.

## 2. Thời gian khởi động máy chủ và truy vấn API thực tế

Đo bằng `perf_hooks` trực tiếp trên ứng dụng Hono gắn SQLite WAL và toàn bộ kho học liệu trên bộ nhớ:

| Hạng mục đo đạc | Thời gian thực tế | Ghi chú |
| :--- | :---: | :--- |
| Khởi động lạnh máy chủ và nạp 8.689 mục học liệu | 740 ms | Mở SQLite WAL và đọc đồng bộ toàn bộ cây nội dung |
| Đánh chỉ mục tìm kiếm FTS5 (3.824 mục) | 223 ms | Chỉ chạy khi chạy lệnh cập nhật ngân hàng câu hỏi |
| `GET /api/content/counts` | 32,7 ms | Trả số lượng toàn bộ kho học liệu |
| `GET /api/content/search?q=climate` | 17,6 ms | Tìm kiếm toàn văn FTS5 trên SQLite |
| `GET /api/content/writing-task-2/wt2-001` | 1,0 ms | Nạp đề bài Writing Task 2 kèm bản đồ lập luận |
| `GET /api/content/visuals/pronunciation` | 3,2 ms | Nạp 80 sơ đồ phát âm |
| `GET /api/content/speaking/visual` | 1,5 ms | Phân trang tình huống phản xạ hình ảnh |
| `GET /api/learning/band-improvement` | 2,1 ms | Phân tích 5 giai đoạn và chuỗi điểm nghẽn 6 bước |
| `POST /api/workbook/preview` | 5,5 ms | Dựng trang HTML phiếu bài tập A4 kèm SVG biểu đồ |
| `POST /api/workbook/pdf` | 2.319,4 ms | Kết xuất PDF chuẩn A4 có phông tiếng Việt qua Chromium headless |

## 3. Tối ưu bộ nhớ và phản hồi giao diện

- Các biểu đồ số liệu Task 1, sơ đồ ngữ pháp, sơ đồ khẩu hình và khung cảnh Speaking được dựng trực tiếp bằng SVG nhẹ phía client, không cần tải ảnh raster dung lượng lớn.
- Tự động lưu bài viết Task 1 và Task 2 dùng đồng thời `localStorage` tức thời (chống mất bài nếu trình duyệt đóng đột ngột) và debounce 900 ms khi ghi xuống bảng `writing_drafts` trong SQLite.
- Thu âm Speaking lưu nhị phân âm thanh trực tiếp trong IndexedDB của trình duyệt nên không làm phình cơ sở dữ liệu SQLite.
