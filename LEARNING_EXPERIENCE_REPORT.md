# Báo cáo trải nghiệm học tập và mô phỏng lộ trình

Tài liệu này mô tả thiết kế luồng học thực tế cho người học Việt Nam từ band 5.5 tiến tới 7.5, bao gồm phiên Daily English thống nhất theo chủ đề, phương pháp giảng từ ví dụ trước quy tắc, bản đồ sửa kiến thức gốc 6 bước và kết quả mô phỏng phần mềm 30, 60, 90, 180 ngày.

## 1. Phiên Daily English gắn kết theo một chủ đề thống nhất

Thay vì chia rời từng kỹ năng rời rạc hoặc ép viết bài luận 250 từ mỗi ngày, bảng điều khiển tự động dựng phiên Daily English quanh một chủ đề duy nhất lấy từ 52 chủ đề cốt lõi, co giãn chặt trong ngưỡng 30, 60, 90, 120 hoặc 180 phút:

1. Ôn từ vựng FSRS đến hạn qua Active Recall.
2. Nạp tối đa 3 đến 5 cụm từ mới gắn trực tiếp với chủ đề hôm nay; tự động giảm xuống 0 nếu tồn đọng ôn tập đang vượt ngưỡng cho phép.
3. Học 1 điểm ngữ pháp trọng tâm gắn với lỗi cá nhân gần đây, mở đầu bằng một câu ví dụ cụ thể trước khi rút ra quy tắc ngắn.
4. Đọc ngắn theo chủ đề để bắt ý chính và cặp diễn đạt lại.
5. Luyện chuyển câu Việt sang Anh và paraphrase ở Sentence Lab.
6. Nói ngắn 1 đến 2 câu hỏi Speaking cùng chủ đề với khung 8 bước và vòng tự sửa trước khi nói lại.
7. Viết đoạn ngắn 2 đến 4 câu vận dụng từ vựng và ngữ pháp vừa học.
8. Gỡ lỗi cá nhân cũ đang đến hạn trong Sổ lỗi sai.
9. Trả lời bài kiểm tra nhanh chốt kiến thức ngay cuối phiên.

## 2. Bản đồ kiến thức và 8 nút trợ giúp trong Grammar Mastery

Mỗi bài Grammar kết nối qua `shared/domain/knowledgeMap.ts` với các bài nền tảng gốc, dạng bài ở Sentence Lab và các đề Writing, Speaking áp dụng thật. Cả 8 nút hỗ trợ đều thực hiện vai trò riêng:

- **Tôi chưa hiểu**: Phân tách 1 câu ví dụ đơn giản thành từng thành phần dễ nhìn trước rồi mới tóm gọn quy tắc.
- **Giải thích lại từ đầu**: Hiển thị liên kết về bài kiến thức gốc như `gram-01`, `gram-03`, `gram-05` kèm lộ trình 6 bước học lại từ đầu.
- **Cho ví dụ dễ hơn**: Đối chiếu cặp câu đúng và sai quen thuộc ở trình độ 5.0 đến 5.5.
- **Giải thích bằng hình ảnh**: Mở sơ đồ SVG ngữ pháp kèm câu hỏi kiểm tra nhanh ngay dưới hình.
- **Tại sao tôi sai?**: Đọc trực tiếp những câu học viên vừa nhập sai ở Bước 4, Bước 5, Bước 6 trong phiên hiện tại trước khi liệt kê bẫy tiếng Việt phổ biến.
- **Luyện thêm dạng này**: Dẫn sang `/writing/sentence-lab?category=...` và tự chọn đúng nhóm câu đang học.
- **Kiểm tra lại kiến thức**: Đặt lại phần kiểm tra hiểu bản chất ở Bước 5.
- **Áp dụng vào đề IELTS**: Hiện danh sách đường dẫn ứng dụng vào Writing Task 1, Task 2 hoặc Speaking cùng nút mở Bước 9 tự viết câu vận dụng.

## 3. Kết quả mô phỏng phần mềm 30, 60, 90 và 180 ngày

Script `scripts/simulate-learning.ts` chạy 8 hồ sơ học viên giả lập qua đúng thuật toán `scheduleFsrsCard`, `computeBacklogThrottle`, `buildTodayQueue` và `buildDailyEnglishSession` trên chu kỳ 180 ngày. Mọi kết quả chi tiết lưu trong `docs/simulation-summary.json`.

| Hồ sơ giả lập | Ngày học thực tế / 180 | Tồn đọng đỉnh | Số ngày kích hoạt hãm tải | Thời lượng trung bình | Từ thành thạo / đã học | Lỗi đã xử lý |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Yếu Writing 60p | 171 | 50 | 89 | 60 phút | 670 / 747 | 100 / 101 |
| Yếu Speaking 60p | 164 | 47 | 92 | 60 phút | 602 / 684 | 73 / 74 |
| Đọc chậm 60p | 173 | 46 | 80 | 60 phút | 700 / 780 | 65 / 66 |
| Hay quên từ vựng 42% | 152 | 65 | 137 | 60 phút | 216 / 276 | 69 / 70 |
| Học không đều | 118 | 59 | 61 | 60 phút | 417 / 477 | 51 / 51 |
| Nghỉ gián đoạn 2 đợt | 156 | 77 | 91 | 60 phút | 540 / 636 | 68 / 69 |
| Đổi thời lượng 30 đến 90p | 168 | 54 | 114 | 54 phút | 597 / 637 | 60 / 60 |
| Chững band 6.5 nhiều lỗi | 176 | 61 | 119 | 90 phút | 816 / 897 | 128 / 128 |

Cả 8 hồ sơ đều giữ khối lượng dự kiến không vượt quá `dailyMinutes` ở mọi ngày học, kích hoạt `maxNewVocab = 0` khi tồn đọng nặng, và hồ sơ `hiatus_recovery` giải tỏa tồn đọng về mức an toàn sau 4 ngày quay lại học. Tuyên bố minh bạch bắt buộc: mô phỏng phần mềm chỉ kiểm chứng logic điều tiết lịch học và khả năng chịu tải thuật toán, tuyệt đối không chứng minh hiệu quả học tập trên người thật.
