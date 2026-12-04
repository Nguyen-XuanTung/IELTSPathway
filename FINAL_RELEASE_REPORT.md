# Báo cáo phát hành cuối cùng IELTS Pathway 7.5 v1.0.0

Nền tảng học IELTS Academic cá nhân hóa dành cho người học Việt Nam từ band 5.5 hướng tới 7.5 đã hoàn tất kiểm toán độc lập, xử lý các lỗi học thuật và trải nghiệm, đóng gói production và gắn nhãn phát hành nội bộ `v1.0.0`.

## 1. Tóm tắt năng lực đã hoàn thiện trước khi sử dụng hằng ngày

- **Học liệu và kiểm định nội dung**: 8.695 mục học liệu chương trình bao quát Grammar, Vocabulary, Writing Task 1, Writing Task 2, Idea Maps, Sentence Lab, 120 bài đọc Academic Reading phân bố bằng chứng đầy đủ trên mọi đoạn A đến H, 30 bộ Reading Full Test tăng dần độ khó hợp lệ, Speaking Part 1, 2, 3, Phát âm và 52 chủ đề liên kỹ năng, kèm tập đánh giá độc lập chưa từng học 40 câu Reading và đa kỹ năng.
- **Trung thực học thuật**: Chế độ offline không bao giờ bịa điểm Writing hay bịa điểm Fluency, Lexical, Grammar, Pronunciation cho Speaking; không gán band điểm cố định cho từng từ hay câu đứng đơn lẻ; không hứa hẹn chắc chắn đạt 7.5 chỉ bằng việc hoàn thành hết 24 tuần.
- **Luồng học thống nhất và trí nhớ dài hạn**: Phiên Daily English gắn kết trong một chủ đề từ ôn từ cũ, nạp từ mới có hãm tải, ngữ pháp theo ví dụ trước quy tắc, đọc ngắn, paraphrase, nói tự sửa 2 lượt và kiểm tra cuối phiên; kết hợp FSRS 7 chiều ghi nhớ và động cơ đánh giá sẵn sàng Readiness tách biệt bài chưa từng học.
- **Bảo toàn dữ liệu và chế độ AI linh hoạt**: Cơ sở dữ liệu SQLite WAL kèm tìm kiếm FTS5 tại `data/ielts-pathway.db` được giữ nguyên vẹn; hỗ trợ đầy đủ cả khi không có API key, khi dùng Gemini API có giới hạn ngân sách và khi dán đánh giá thủ công từ Gemini Ultra.

## 2. Kết quả cổng kiểm định phát hành

| Lệnh kiểm tra | Phạm vi | Kết quả |
| :--- | :--- | :--- |
| `npm run build:visuals` | Sinh 1.836 tài nguyên trực quan và manifest | Đạt, mã thoát 0 |
| `npm run validate:content` | Kiểm tra schema, verbatim quotes, monotonic tests, unseen overlap và chống AI slop | Đạt, 0 lỗi |
| `npm run typecheck` | Kiểm tra TypeScript client và server | Đạt, 0 lỗi |
| `npm run lint` | ESLint toàn mã nguồn và quy tắc JSX a11y | Đạt, 0 lỗi, 0 cảnh báo |
| `npm run test` | Vitest 5 bộ kiểm thử đơn vị và tích hợp SQLite + API | Đạt, 25/25 ca |
| `npm run build` | Vite client chunks + esbuild server production | Đạt, 0 cảnh báo chunk |
| `npm run test:e2e` | Playwright Chromium + Axe accessibility + 3 kích thước màn hình + sáng tối | Đạt, 7/7 ca |
| `scripts/simulate-learning.ts` | Mô phỏng 8 hồ sơ học viên trong 30, 60, 90 và 180 ngày | Đạt mọi bất biến |

## 3. Giới hạn biết trước và phạm vi sử dụng

- Nền tảng không xây dựng bài thi Listening tự động mà cho phép người học tự nhập điểm Listening luyện ngoài để tính Overall theo quy tắc làm tròn IELTS.
- Kết quả chấm bài trên phần mềm chỉ mang tính hỗ trợ luyện tập và tự sửa lỗi; kỳ thi chính thức với giám khảo thật vẫn là tiêu chuẩn quyết định cuối cùng.
- Phát hành nội bộ tại kho lưu trữ cục bộ dưới tag Git `v1.0.0`, không đẩy lên dịch vụ công cộng và không phát sinh chi phí API bên ngoài.
