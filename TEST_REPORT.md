# Báo cáo kiểm thử tổng thể hệ thống

Toàn bộ kiểm thử bên dưới được chạy trực tiếp sau lượt chỉnh sửa mã nguồn và dữ liệu cuối cùng, không bỏ qua ca kiểm thử nào và không dùng dữ liệu giả thay thế cho luồng kiểm chứng cốt lõi.

## 1. Kiểm thử đơn vị và tích hợp (Vitest: 5 tệp, 25 ca đạt)

- **tests/unit/ieltsScoring.test.ts**: 4 ca kiểm chứng quy tắc làm tròn band IELTS, trọng số Writing Task 2 gấp đôi Task 1, quy đổi điểm Reading 40 câu và từ chối tính Overall khi thiếu bất kỳ kỹ năng nào.
- **tests/unit/fsrs.test.ts**: 3 ca kiểm chứng thuật toán FSRS tăng khoảng giãn cách khi nhớ đúng và thu ngắn khoảng ôn khi quên.
- **tests/unit/domain.test.ts**: 8 ca kiểm chứng bộ lọc chống AI slop, chuẩn hóa đáp án và giới hạn từ IELTS, kiểm chứng số liệu biểu đồ Task 1, đối chiếu bằng chứng nguyên văn Reading và phân tích Writing offline.
- **tests/unit/readinessAndMemory.test.ts**: 6 ca kiểm chứng luật thành thạo 7 chiều đa ngày không chấp nhận học vẹt 1 lần, cơ chế hãm tải tồn đọng `maxNewVocab = 0`, phiên Daily English đồng nhất chủ đề theo khung 30 đến 180 phút, bản đồ sửa gốc 6 bước trong Knowledge Map, động cơ IELTS Readiness không bịa mức sẵn sàng, và bất biến mô phỏng 180 ngày cho cả 8 hồ sơ học viên.
- **tests/integration/api.test.ts**: 4 ca kiểm thử tích hợp API và SQLite thật kiểm chứng luồng chẩn đoán, lưu nháp Writing, nhập Gemini Ultra thủ công, bắt lỗi tự động vào Sổ lỗi sai, Speaking offline trả `estimatedBand: null` và 4 tiêu chí `null`, Reading chưa từng học `GET /api/reading/unseen` không rò rỉ đáp án, chấm 40 câu `POST /api/reading/unseen/submit`, endpoint `daily-session`, `readiness`, hãm tải tồn đọng FSRS và 7 chiều, khôi phục bản sao lưu v1 và v2, xuất PDF A4 thật có header `%PDF-` bằng Chromium, giới hạn ngân sách và không rò rỉ `GEMINI_API_KEY`.

## 2. Kiểm thử giao diện trình duyệt thật và trợ năng (Playwright Chromium: 7/7 ca đạt)

- **Luồng học chính và 8 nút trợ giúp Grammar**: Kiểm tra từ Diagnostic, lộ trình 24 tuần, các nút mới tách biệt trong Grammar như "Tôi chưa hiểu", "Giải thích lại từ đầu", "Tại sao tôi sai?", "Giải thích bằng hình ảnh" đến Error Notebook và Smart Review.
- **Writing Task 1 và Task 2**: Kiểm tra biểu đồ SVG, lưu nháp tự động, dán phản hồi Gemini Ultra thủ công, đối chiếu bản viết đầu và bản sửa, Idea Builder và Sentence Lab.
- **Reading luyện tập và tập đánh giá độc lập**: Kiểm tra chia đôi màn hình, đánh dấu văn bản, soi bằng chứng đoạn văn, kiểm tra bài đọc chưa từng học 40 câu từ trang Thi thử và bảng Readiness ở trang Phân tích tiến độ.
- **Speaking với micro giả lập và từ chối micro**: Kiểm chứng cả trường hợp cấp quyền micro thật giả lập phát lại âm thanh và trường hợp chặn micro không có SpeechRecognition, đồng thời kiểm chứng vòng Nói -> Nhận xét -> Tự sửa -> Nói lại lần 2 và xác nhận giao diện không hiển thị điểm Fluency hay Pronunciation giả ở chế độ offline.
- **Chế độ không cần API key, sao lưu JSON, responsive và sáng tối**: Xác nhận hoạt động không cần API key, xuất tệp sao lưu JSON, không tràn ngang ở 375px, 768px và 1440px, chuyển đổi sáng tối và vượt qua kiểm tra `@axe-core/playwright` với 0 lỗi `critical` hoặc `serious`.

## 3. Kiểm tra tĩnh và biên dịch

- `npm run lint`: 0 lỗi, 0 cảnh báo.
- `npm run typecheck`: 0 lỗi TypeScript ở cả phía client và server.
- `npm run build`: Đóng gói production thành công, chia chunk sạch theo route không còn cảnh báo dung lượng vượt 500 kB.
- `npm run validate:content`: Kiểm định 8.695 mục chương trình, tập đánh giá độc lập chưa từng học, 1.836 tài nguyên trực quan và toàn bộ tài liệu gốc đạt 0 lỗi.
