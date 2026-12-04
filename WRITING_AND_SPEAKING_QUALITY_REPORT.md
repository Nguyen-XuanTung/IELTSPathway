# Báo cáo kiểm định chất lượng Writing và Speaking

Tài liệu này tổng hợp kết quả rà soát 200 đề Writing Task 1, 200 đề Writing Task 2, 200 sơ đồ lập ý, bộ câu hỏi Speaking Part 1, 2, 3 cùng 250 kịch bản phản xạ hình ảnh và các sửa đổi về tính trung thực chấm điểm.

## 1. Chất lượng Writing Task 1, Task 2 và quy tắc chống gán band đơn lẻ

- **Writing Task 1 với 200 đề**: Đầy đủ 7 dạng biểu đồ (`line: 32`, `bar: 34`, `pie: 25`, `table: 28`, `mixed: 29`, `map: 26`, `process: 26`). Toàn bộ bài mẫu đều đạt 160 đến 190 từ, có đoạn Overview tách riêng không nhồi số liệu chi tiết và khớp dữ kiện `visualSpec` qua `chartValidator.ts`.
- **Writing Task 2 với 200 đề và 200 Idea Maps**: Phân bố cân đối 10 dạng đề, bài mẫu dài 260 đến 294 từ, có phân tích phạm vi, bẫy lạc đề, gợi ý hai hướng tiếp cận, cầu nối ý Việt sang Anh và chuỗi lập luận 4 bước.
- **Gỡ bỏ nhận định gán band cho từ hoặc câu đơn lẻ**: Đã rà soát toàn bộ `content/` và sửa 11 chỗ gán nhãn kiểu "từ band 8.0" hay "câu band 5.5" thành mô tả chính xác giá trị diễn đạt học thuật, giữ đúng nguyên tắc không gán band điểm cố định cho một từ hay một câu đứng tách rời.
- **Minh bạch chế độ chấm Writing**: Chế độ kiểm tra rule offline luôn trả `analysisMode: "offline_rules_only"` và `estimatedBand: null`, chỉ chỉ ra lỗi và cấu trúc câu thiếu để sửa trước khi dùng Gemini API hoặc dán đánh giá thủ công từ Gemini Ultra.

## 2. Sửa lỗi trung thực chấm Speaking và quy trình nói lại tự sửa

- **Loại bỏ hoàn toàn điểm ước lượng Speaking giả từ số từ**: Trước kiểm toán, `evaluateSpeakingTranscript` quy đổi số từ và số câu trong transcript sang điểm Fluency, Lexical và Grammar từ 5.0 đến 6.5. Sửa đổi lần này xóa hoàn toàn phép tính đó; ở chế độ offline, API trả `analysisMode: "offline_rules_only"`, `estimatedBand: null` và cả 4 tiêu chí đều bằng `null`. Hệ thống hiển thị rõ trạng thái "Chưa chấm" thay vì đánh lừa người học bằng điểm số thiếu căn cứ.
- **Tích hợp Readiness trung thực**: Đường dẫn `/api/learning/dashboard` và `/api/learning/readiness` chỉ ghi nhận điểm Speaking ước lượng nếu bản ghi đến từ nguồn `ai_estimated` hoặc Gemini Ultra, tuyệt đối không lấy kết quả rule offline để tính Overall.
- **Khung 8 bước và vòng luyện Nói -> Nhận xét -> Tự sửa -> Nói lại**: Giao diện Speaking Part 1, Part 2, Part 3 và Speaking Studio bổ sung thanh khung 8 bước trả lời tự nhiên kèm cụm câu cứu nguy khi bí từ. Trong Speaking Studio, sau lượt nói 1, người học xem danh sách mục tiêu tự sửa cụ thể, ghi chú điều sẽ chỉnh, thu âm lại lượt 2 và đối chiếu trực tiếp hai bản transcript để thấy rõ cải thiện về độ dài và từ nối.
