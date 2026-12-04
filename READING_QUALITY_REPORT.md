# Báo cáo kiểm định chất lượng Reading toàn hệ thống

Báo cáo này ghi nhận kết quả kiểm tra độc lập toàn bộ 120 bài đọc luyện tập, 30 bộ Reading Full Test và tập đánh giá độc lập chưa từng học `unseen-readiness-v1`.

## 1. Phân bố bằng chứng nguyên văn trên toàn bộ 120 bài đọc

Sau khi phát hiện 72 bài thiếu câu hỏi cho đoạn F và 80 bài thiếu câu hỏi cho đoạn G ở batch-05 đến batch-12, hệ thống đã thay thế 152 câu hỏi trùng lặp ở đoạn giữa bằng các câu hỏi bám sát bằng chứng nguyên văn tại đoạn F, G và H, đồng thời cập nhật danh sách lựa chọn ở dạng `matching_information` chứa đầy đủ nhãn đoạn của từng bài.

- Tổng số bài đọc chương trình: **120 bài**, tổng cộng **1.600 câu hỏi** thuộc đủ 14 dạng IELTS Academic Reading.
- Phân bố câu hỏi có bằng chứng theo nhãn đoạn văn sau sửa: A có 223 câu, B có 324 câu, C có 316 câu, D có 292 câu, E có 267 câu, F có 90 câu, G có 80 câu, H có 8 câu.
- Kết quả kiểm tra bằng `validateReadingPassage`: **0 đoạn văn bị bỏ trống không có câu hỏi**, **0 câu hỏi trích dẫn sai nguyên văn** trên cả 120 bài.

## 2. Kiểm định 30 bộ Reading Full Test

- Mỗi bộ đề gồm đúng 3 bài đọc độc lập tổng cộng **40 câu hỏi** trong khung thời gian **60 phút**.
- Sau khi hoán đổi vị trí Passage 1 và Passage 2 ở `rt-15`, `rt-23` và `rt-24`, toàn bộ 30 bộ đề đạt tiến trình độ khó tăng dần hợp lệ từ Passage 1 đến Passage 3. Quy tắc này đã được khóa tự động trong `scripts/validate-content.ts` để ngăn tái diễn.

## 3. Tập đánh giá độc lập chưa từng học

Để người học không đánh giá sai năng lực dựa trên việc làm lại bài quen trong giáo trình, hệ thống bổ sung bộ đề cầm giữ ngoài luồng `content/assessment/unseen-readiness.json`:

- **Passage 1 độ khó 6.0**: 13 câu hỏi, chủ đề chế tác nhạc cụ tre truyền thống, kiểm tra `tfng`, `summary_completion` và `short_answer` trên cả 6 đoạn A đến F.
- **Passage 2 độ khó 6.5**: 13 câu hỏi, chủ đề hạ nhiệt vi khí hậu đô thị bằng tán cây và mặt đường thấm nước, kiểm tra `matching_headings`, `matching_information`, `ynng` và `multiple_choice` trên cả 6 đoạn A đến F.
- **Passage 3 độ khó 7.5**: 14 câu hỏi, chủ đề đọc sâu và phản xạ đọc lướt kỹ thuật số, kiểm tra `ynng`, `matching_sentence_endings`, `multiple_choice` và `sentence_completion` trên cả 7 đoạn A đến G.
- **Cách ly đáp án và chống trùng lặp**: Tập đánh giá độc lập không hiển thị ở danh sách luyện tập thường, không lộ đáp án hay giải thích trong JSON tải lúc làm bài ở `GET /api/reading/unseen`, chỉ chấm và mở bằng chứng sau khi nộp qua `POST /api/reading/unseen/submit`, và kiểm định Jaccard xác nhận độ trùng lặp dưới ngưỡng 0.25 so với 120 bài đọc chính khóa.
