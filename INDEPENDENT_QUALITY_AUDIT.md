# Báo cáo kiểm toán độc lập toàn diện sản phẩm

Báo cáo này tổng hợp kết quả kiểm toán trực tiếp trên toàn bộ mã nguồn, 8.695 mục học liệu chương trình, tập đánh giá độc lập chưa từng học, 1.836 tài nguyên trực quan và cơ sở dữ liệu SQLite trước khi chốt phát hành nội bộ. Không mặc định tin vào các báo cáo nghiệm thu M00 đến M35 trước đó, mọi lỗi thực tế tìm thấy đều được ghi nhận và xử lý triệt để.

## 1. Các lỗi thực tế phát hiện được qua kiểm toán độc lập

1. **Đoạn văn bổ sung Reading chưa được kiểm tra bằng câu hỏi tương ứng**: Trong 80 bài đọc mở rộng ở batch-05 đến batch-12, có 72 bài thiếu câu hỏi kiểm chứng cho đoạn F và tất cả 80 bài thiếu câu hỏi cho đoạn G. Học viên làm bài có thể nhận ra đoạn cuối ít chứa đáp án và bỏ đọc kỹ phần cuối văn bản.
2. **Thứ tự độ khó chưa tăng dần ở 3 bộ Reading Full Test**: Ba bộ đề `rt-15`, `rt-23` và `rt-24` xếp bài đọc có độ khó 7.0 nằm ở vị trí Passage 1 trước bài 6.0 hoặc 6.5 ở vị trí Passage 2.
3. **Thiếu tập đánh giá Reading chưa từng học**: Hệ thống chưa có bộ đề 40 câu tách biệt hoàn toàn khỏi 120 bài đọc luyện tập để tránh ảo giác tăng điểm khi làm lại đề cũ.
4. **Speaking offline ước lượng điểm Fluency và Lexical theo số từ**: Hàm `evaluateSpeakingTranscript` trong `server/ai/tutorService.ts` trước đây quy đổi số từ và số câu thành band 5.0 đến 6.5, vi phạm nguyên tắc không bịa điểm Fluency hoặc Pronunciation khi chưa có phân tích âm thanh thật hoặc giám khảo.
5. **Tài nguyên trực quan VocabVisuals chưa phân loại trung thực**: Trước kiểm toán, 534 mục trong `vocab-visuals-*.json` gắn nhãn `concrete_scene` dù `scripts/build-visual-manifest.ts` chỉ vẽ cùng một sơ đồ nhánh tỏa tròn và cắt cụt nhãn ở 22 ký tự; đồng thời 2 chủ đề cuối `topic-51` và `topic-52` còn thiếu sơ đồ trong `topic-visuals.json`.
6. **Gán nhãn band đơn lẻ cho từ vựng và câu mẫu**: Có 11 chỗ trong ngân hàng học liệu mô tả một từ đơn lẻ hay một câu đơn là "từ band 8.0" hoặc "câu band 5.5".
7. **Hai nút trợ giúp trong Grammar lặp nội dung và thiếu bản đồ sửa gốc**: Trong `MasteryLessonRunner.tsx`, nút "Tôi chưa hiểu" và nút "Giải thích lại từ đầu" mở chung một khung tóm tắt lý thuyết, nút "Tại sao tôi sai?" chưa đọc chính câu học viên vừa làm sai trong phiên, và nút "Luyện thêm dạng này" chưa lọc sẵn đúng dạng câu ở Sentence Lab.
8. **Chưa theo dõi đủ 7 chiều trí nhớ và chưa hãm tải tồn đọng**: Hệ thống flashcards trước đây chỉ lưu 2 trạng thái `passive` và `active` và luôn nạp tới 15 từ mới bất kể số thẻ quá hạn đang tồn đọng.

## 2. Các biện pháp sửa chữa đã thực hiện trực tiếp

- **Reading toàn khóa và tập đánh giá mới**: Sửa thứ tự Passage 1 đến Passage 3 trong `rt-15`, `rt-23`, `rt-24`; bổ sung 152 câu hỏi bám sát bằng chứng nguyên văn cho đoạn F, G và H trên toàn bộ 80 bài đọc mở rộng, nâng phân bố bằng chứng đồng đều từ A đến H với tổng cộng 1.600 câu hỏi được xác minh nguyên văn; bổ sung kiểm tra tăng dần độ khó vào `scripts/validate-content.ts`; tạo mới tập đề độc lập chưa từng học `content/assessment/unseen-readiness.json` tách biệt hoàn toàn khỏi ngân hàng bài đọc thông thường và khóa rò rỉ đáp án ở endpoint `GET /api/reading/unseen`.
- **Speaking trung thực và vòng lặp sửa lỗi**: Cập nhật `SpeakingReviewPayloadSchema`, `TutorService.evaluateSpeakingTranscript` và `server/routes/learning.ts` để chế độ offline trả `analysisMode: "offline_rules_only"`, `estimatedBand: null` và cả 4 tiêu chí bằng `null`; bổ sung khung 8 bước nói tự nhiên và vòng luyện Nói -> Nhận xét -> Tự sửa -> Nói lại so sánh Lần 1 với Lần 2.
- **Tài nguyên trực quan và chủ đề 51, 52**: Thêm 6 sơ đồ `topic-vis-151` đến `topic-vis-156` phủ đủ 52 trên 52 chủ đề; rà soát lại toàn bộ 800 mục `vocab-visuals` thành 366 thẻ ngữ cảnh gắn biểu tượng chủ đề và 434 sơ đồ mạng lưới ngữ nghĩa với mô tả `altText` trung thực; nâng cấp `buildVocabSvg`, `buildTopicSvg` và `VisualSpeakingSceneSvg.tsx` để xuống dòng sạch theo từ và tạo bố cục riêng cho từng chủ đề.
- **Trí nhớ 7 chiều, hãm tải tồn đọng và bản đồ kiến thức**: Bổ sung bảng `vocab_memory_dimensions` giữ tương thích bản sao lưu v1 và v2; thêm hàm `isWordTrulyMastered` đòi hỏi ít nhất 3 lượt ôn qua nhiều ngày và có đặt câu hoặc vận dụng; thêm `computeBacklogThrottle` tự động giảm hoặc ngưng nạp từ mới khi thẻ đến hạn và lỗi cũ tồn đọng cao; xây dựng `shared/domain/knowledgeMap.ts` và tách riêng hành vi của cả 8 nút trợ giúp trong bài Grammar.
- **Daily English và động cơ sẵn sàng IELTS Readiness**: Xây dựng `shared/domain/dailySession.ts` và `shared/domain/readiness.ts` gắn buổi học theo một chủ đề thống nhất trong khung giờ 30 đến 180 phút, cùng kiểm tra nhanh cuối buổi và bảng Readiness đa chiều trên trang Phân tích tiến độ.

## 3. Giới hạn trung thực còn tồn tại

- Toàn bộ học liệu và đề mẫu trên nền tảng là học liệu biên soạn phục vụ tự học, chưa có giám khảo IELTS chấm trực tiếp hay người bản ngữ hiệu đính từng câu bằng âm thanh phòng thu.
- Chấm Writing và Speaking ngoại tuyến hoặc qua Gemini vẫn chỉ mang tính phản hồi tham khảo theo tiêu chí công khai; điểm Pronunciation thật không thể chấm từ transcript văn bản thuần.
- Kết quả mô phỏng 30, 60, 90 và 180 ngày kiểm chứng logic điều tiết lịch học và kiểm soát quá tải phần mềm, không phải bằng chứng thực nghiệm lâm sàng trên người học thật.
