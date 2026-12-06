# Checkpoint giai đoạn English Discovery, Think in English và 4 trụ cột (E01 đến E30)

Cập nhật lần cuối: 2026-12-06

## 1. Tổng quan kiến trúc và thay đổi đã hoàn thành

- **Tái cấu trúc 4 trụ cột điều hướng** (`Hôm nay`, `Luyện thi`, `Khám phá`, `Của tôi`) trên desktop sidebar và thanh điều hướng dưới cùng trên di động (`320px` đến `430px`), giữ nguyên toàn bộ đường dẫn IELTS cũ (`/reading`, `/writing/*`, `/speaking/*`, `/playbook/*`, `/flashcards`, `/errors`, `/mock-tests`) và khả năng gắn sâu vào LifeHub.
- **Động cơ Think in English 6 lớp** (`shared/domain/thinkInEnglish.ts`, `ThinkInEnglishBlock.tsx`): giữ tiếng Anh làm mặc định ở Mức 2, cho phép chuyển nhanh sang Tiếng Anh đơn giản hóa, Ngữ cảnh minh họa SVG, Cụm nghĩa cốt lõi và Mở nghĩa tiếng Việt trực tiếp chỉ bằng một lần chạm (không ép phải gõ câu trả lời hay làm quiz mới được xem nghĩa ở chế độ đọc/xem), đồng thời khóa cứng hoàn toàn khi vào `Chế độ thi thử` (`Thi thử` trong Writing/Reading/Mock Test).
- **Watch & Speak (YouTube Studio)**: tích hợp danh sách video giáo dục với trình phát tải theo yêu cầu (`click-to-load`), liên kết mở trực tiếp trên YouTube, lưu trạng thái/tiến độ và ghi nhãn phạm vi kiểm định trung thực (`oembed_and_description_verified` hoặc `oembed_metadata_verified_content_unwatched`), không tự tách phụ đề hay giả lập đánh giá nghe tự động. Toàn bộ 132 video được xác minh trực tiếp qua RSS kênh chính thức và endpoint `youtube.com/oembed` HTTP 200 từ tập kiểm tra 389 video.
- **Story Library & Graded Readers & Truyện nhiều chương**: phân tách rạch ròi số truyện độc lập (`110` truyện) với tổng số phiên bản cấp độ Graded Readers (`176` bản ở các mức `foundation`, `developing`, `independent`, `advanced`), kèm `10` bộ truyện nhiều chương (`70` chương) có Story Bible đồng bộ nhân vật và bối cảnh qua các chương. Hỗ trợ lưu đọc ngoại tuyến qua IndexedDB và đồng bộ chéo thiết bị qua D1.
- **Discover the World & What If? English Edition**: `110` bài đọc khám phá thế giới, văn hóa, công nghệ, lịch sử, tự nhiên và `54` bài thí nghiệm tư tưởng khoa học `What If?` kèm giả định rõ ràng, sơ đồ SVG minh họa khái niệm và miễn trừ thí nghiệm tư tưởng.
- **Shadowing Studio, Retell & Discuss, Vocabulary in Context (FSRS) & Meaning Exercises**: `255` bài luyện nói nhại âm sử dụng Web Speech TTS tổng hợp của trình duyệt và ghi âm cục bộ lưu trong IndexedDB (minh bạch không chấm điểm phát âm giả), `255` đề Kể lại & Thảo luận 10 định dạng, `820` cụm từ gắn nguyên câu ngữ cảnh gốc kết nối thẳng vào cùng hàng đợi FSRS-4.5 duy nhất (`/api/vocabulary/due`), và `528` bài luyện hiểu nghĩa tự nhiên (10 dạng bài, `24` bộ Narrow Reading & Listening).
- **Tìm kiếm toàn cục tiếng Việt không dấu & đồng nghĩa ý định** (`shared/utils/vietnameseSearch.ts`, `/api/content/search`): tìm kiếm xuyên suốt học liệu IELTS gốc (`FTS5` / fallback), Playbook và Discovery; hỗ trợ gõ không dấu (ví dụ `truyen bi an de doc`) và mở rộng từ khóa ý định.
- **Đồ họa SVG ngữ nghĩa & Cô lập gói dữ liệu tĩnh**: `294` sơ đồ SVG ngữ nghĩa dưới `public/assets/visuals/discovery/`; dữ liệu JSON của Playbook và Discovery được đặt tại `/_playbook/*` và `/_discovery/*` với Worker chặn truy cập trực tiếp (trả về HTTP 404), chỉ phục vụ sau xác thực session qua `/api/playbook/*` và `/api/discovery/*`.
- **Di trú CSDL cộng thêm (Additive Migration)**: bổ sung bảng `discovery_item_states`, `discovery_highlights_notes`, `discovery_collections`, `discovery_profile` và `discovery_context_cards` trong `migrations/0004_english_discovery.sql` (SQLite v5 + D1) và tích hợp đầy đủ vào Backup/Restore JSON mà không làm mất dữ liệu người dùng hiện có.

## 2. Số liệu đã kiểm định độc lập và lộ trình mở rộng trung thực

Bảng dưới đây đối chiếu chính xác số lượng học liệu đã kiểm định `0 lỗi` qua `npm run validate:discovery` (gói nền tảng và mở rộng đợt đầu cho phiên bản `v1.2.0`) với mục tiêu dài hạn qua nhiều đợt bổ sung tiếp theo:

| Hạng mục học liệu | Đã kiểm định (`v1.2.0`) | Mục tiêu dài hạn (nhiều đợt) | Phần còn tiếp tục mở rộng sau phát hành | Ghi chú trung thực về phạm vi |
| :--- | :---: | :---: | :---: | :--- |
| Watch & Speak (Video đã kiểm định oEmbed) | 132 | 600 | 468 | Lấy từ tập 389 video công khai đã qua HTTP 200 oEmbed; chưa tự xem toàn bộ luồng âm thanh |
| Truyện ngắn độc lập (Unique Stories) | 110 | 600 | 490 | Đếm mỗi cốt truyện đúng 1 lần; không lấy số bản cấp độ để thổi phồng |
| Phiên bản cấp độ đọc (Graded Editions) | 176 | Mở rộng theo truyện | Mở rộng kèm truyện | Gồm `foundation`, `developing`, `independent`, `advanced` của 110 truyện trên |
| Chương truyện nhiều kỳ (Serial Chapters) | 70 (10 bộ) | 300 (50 bộ) | 230 (40 bộ) | 10 bộ x 7 chương đều có Story Bible đối chiếu tính nhất quán |
| Discover the World | 110 | 500 | 390 | Đọc khám phá tự nhiên, khoa học, văn hóa, công nghệ theo Think in English |
| What If? English Edition | 54 | 200 | 146 | Thí nghiệm tư tưởng khoa học có nêu rõ giả định và giới hạn mô hình |
| Cụm từ trong ngữ cảnh (Phrases + FSRS) | 820 | 5.000 | 4.180 | Luôn giữ nguyên câu bối cảnh gốc khi đưa vào thẻ FSRS |
| Bài luyện Shadowing Studio | 255 | 1.200 | 945 | Dùng Web Speech TTS tổng hợp và MediaRecorder lưu cục bộ trong IndexedDB |
| Đề Kể lại & Thảo luận (Retell & Discuss) | 255 | 1.200 | 945 | Bao phủ đủ 10 hình thức kể lại, tóm tắt và liên hệ quan điểm |
| Bài tập hiểu nghĩa (Meaning Exercises) | 528 | 6.000 | 5.472 | Bao phủ đủ 10 định dạng kiểm tra hiểu ngữ cảnh và ngữ pháp sống |
| Bộ sưu tập chủ đề hẹp (Narrow Collections) | 24 | Mở rộng cùng kho bài | Tiếp tục bổ sung | Kết nối trực tiếp video, truyện, bài đọc thế giới và cụm từ cùng chủ đề |
| Sơ đồ SVG ngữ nghĩa (Semantic Visuals) | 294 | 2.000 | 1.706 | Dùng bảng màu tĩnh nội bộ và cặp mũi tên tương phản (ví dụ `onto` / `off`, `since` / `for`) |
