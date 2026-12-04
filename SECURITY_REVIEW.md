# Báo cáo đánh giá bảo mật (Security Review)

Tài liệu này tổng hợp kết quả rà soát bảo mật ứng dụng IELTS Pathway 7.5 ở mô hình chạy cục bộ (local-first trên Windows) và tùy chọn tích hợp Gemini API.

## 1. Bảo vệ khóa bí mật và API Key

- **Lưu trữ khóa phía server**: Nếu người dùng nhập Gemini API key trong mục Cài đặt, API `POST /api/user/ai-key` chỉ ghi khóa vào tệp `data/.secrets.json` phía server (đã đưa vào `.gitignore`) hoặc đọc từ biến môi trường `GEMINI_API_KEY`.
- **Không lộ khóa xuống trình duyệt**: API `GET /api/user/profile` chỉ trả về cờ boolean `hasServerKey: true | false`, tuyệt đối không gửi chuỗi khóa về frontend. Đã có kiểm thử tích hợp xác nhận phản hồi API không chứa giá trị khóa.
- **Không dùng cookie hay phiên đăng nhập không chính thức**: Hệ thống không dùng phương thức trái phép để gọi Gemini Ultra; chế độ Gemini Ultra thủ công hoạt động bằng cách sao chép prompt và dán phản hồi do chính người học thực hiện.

## 2. Kiểm soát chi phí và ổn định dịch vụ AI

- Mặc định `aiLiveEnabled = false`. Không tự động gọi API trả phí khi chưa có sự đồng ý của người học.
- `GeminiApiProvider` áp dụng giới hạn tần suất giữa các lượt gọi, `AbortController` timeout 30 giây, tối đa 2 lần thử lại có độ trễ tăng dần cho mã lỗi `429` và `5xx`, bộ nhớ đệm SQLite (`ai_cache`) theo mã băm prompt để tránh tốn tiền lặp lại, và chặn cứng yêu cầu mới khi chi phí ước tính chạm `aiBudgetMonthlyUsd`.

## 3. Quyền riêng tư dữ liệu, bản ghi âm và tạo PDF cục bộ

- **Bản ghi âm Speaking & Pronunciation**: Lưu trực tiếp trong IndexedDB của trình duyệt (`src/lib/audioStore.ts`). Không tự động tải tệp âm thanh lên máy chủ bên ngoài.
- **Dữ liệu viết, Story Builder, Sentence Lab và Smart Review**: Lưu trong SQLite cục bộ tại `data/ielts-pathway.db` với tham số hóa truy vấn (`db.prepare(...).run(...)`) nhằm ngăn SQL injection.
- **Tạo phiếu bài tập PDF A4**: Toàn bộ dữ liệu xuất HTML/PDF được escape thông qua `escHtml` trên máy chủ trước khi đưa vào Chromium headless cục bộ; không gọi dịch vụ chuyển đổi PDF bên thứ ba và không chứa kịch bản thực thi từ dữ liệu người dùng.
- **Khôi phục bản sao lưu**: API `POST /api/user/backup/import` kiểm định toàn bộ cấu trúc dữ liệu bằng `BackupBundleSchema` (tương thích ngược cả `schemaVersion: 1` lẫn `schemaVersion: 2`) và thực thi trong giao dịch SQLite (`BEGIN IMMEDIATE ... COMMIT / ROLLBACK`), không thực thi mã tùy ý.

## 4. Các kiểm tra an toàn giao diện (XSS & Header)

- React tự động escape văn bản người dùng khi hiển thị; phần so sánh bản viết (`diffWords`) và highlight song song paraphrase/bằng chứng Reading render qua phần tử JSX chuẩn, không dùng `dangerouslySetInnerHTML`.
- Học liệu trực quan SVG tĩnh lưu cục bộ dưới `public/assets/visuals/`, không nạp ảnh từ miền bên ngoài hay hotlink không kiểm soát.
- API server lắng nghe trên `127.0.0.1` theo mặc định khi chạy local để tránh mở cổng ra mạng công cộng ngoài ý muốn.
