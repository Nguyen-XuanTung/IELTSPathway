# Báo cáo hệ thống trí nhớ dài hạn và chống quá tải

Hệ thống trí nhớ trên IELTS Pathway 7.5 kết hợp thuật toán FSRS 4.5, theo dõi 7 chiều ghi nhớ từ vựng và cơ chế tự động hãm tải tồn đọng khi học viên nghỉ gián đoạn hoặc có nhiều thẻ đến hạn.

## 1. Theo dõi 7 chiều ghi nhớ và tiêu chuẩn thành thạo đa ngày

Bảng `vocab_memory_dimensions` trong SQLite theo dõi độc lập 7 chiều sử dụng của từng từ vựng:

1. **recognition**: Nhận diện nghĩa khi gặp từ tiếng Anh.
2. **active_recall**: Nhớ từ hoặc cụm tiếng Anh khi nhìn nghĩa tiếng Việt.
3. **spelling**: Tự gõ đúng chính tả từng ký tự.
4. **collocation**: Ghép đúng cụm từ đi chung tự nhiên.
5. **context**: Điền từ chính xác vào câu học thuật có ngữ cảnh.
6. **sentence_production**: Tự đặt câu hoàn chỉnh tối thiểu 5 từ với từ vừa ôn.
7. **applied_usage**: Chuyển hóa từ vựng khi viết hoặc nói và được hệ thống ghi nhận lại.

Theo hàm `isWordTrulyMastered` trong `shared/domain/fsrs.ts`, một từ không bao giờ được gắn nhãn thành thạo sau một lần bấm đúng hay chỉ xem mặt thẻ thụ động trong một ngày. Trạng thái thành thạo đòi hỏi đồng thời tối thiểu 3 lượt ôn tập thành công, độ ổn định FSRS tối thiểu 10 ngày, trải qua ít nhất 2 ngày ôn khác nhau và có bằng chứng vận dụng chủ động qua đặt câu hoặc kết hợp Active Recall cùng collocation và ngữ cảnh.

## 2. Cơ chế hãm tải tồn đọng và phục hồi sau nghỉ học

Hàm `computeBacklogThrottle` tính tổng áp lực tồn đọng gồm số thẻ từ vựng đến hạn, hai lần số lỗi cũ đến hạn ở Sổ lỗi sai và số thẻ chuyển hóa lỗi Smart Review:

- **Mức cân bằng**: Giữ tỷ lệ ôn tập khoảng 30% thời lượng ngày, nạp tối đa 6 đến 10 từ mới tùy khung 30 đến 180 phút.
- **Mức tồn đọng trung bình**: Khi tải tồn đọng từ 18 mục trở lên hoặc từ 10 mục đối với người chỉ học 30 phút, tăng tỷ trọng ôn lên 55% và giới hạn từ mới còn tối đa 3 từ.
- **Mức tồn đọng nặng**: Khi tải tồn đọng chạm ngưỡng 35 mục hoặc 18 mục với lịch 30 phút, hệ thống đưa `maxNewVocab` về **0**, tạm ngưng nạp từ mới ở cả trang Flashcards lẫn phiên Daily English và dành 75% thời gian buổi học cho xả thẻ đến hạn và lỗi cũ.

## 3. Khả năng tương thích bản sao lưu SQLite

Bảng `vocab_memory_dimensions` được tạo bổ sung bằng `CREATE TABLE IF NOT EXISTS` và khai báo tùy chọn với giá trị mặc định rỗng trong `BackupBundleSchema`. Điều này bảo toàn trọn vẹn dữ liệu học tập hiện có ở `data/ielts-pathway.db` và giữ tương thích khôi phục ngược cho cả tệp sao lưu phiên bản 1 lẫn phiên bản 2.
