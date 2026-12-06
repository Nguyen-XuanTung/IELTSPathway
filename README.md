# IELTS Pathway 7.5

Nền tảng web học IELTS Academic dành cho người học Việt Nam từ trình độ band 5.5 hướng tới mục tiêu Overall 7.5 hoặc cao hơn, hỗ trợ cả chế độ chạy local-first trên máy tính và triển khai cloud cá nhân 0 đồng trên GitHub + Render Free + Turso Free. Hệ thống tập trung sâu vào Academic Writing (Task 1, Task 2 và luyện câu), Academic Reading, Speaking (Part 1, 2, 3 và phản xạ tình huống), Grammar, Vocabulary, Pronunciation và ôn tập chuyển hóa lỗi sai cá nhân.

## 1. Tính năng chính đã triển khai

- **Trang chủ hướng luyện thi và Luyện đề thông minh (`/train`)**: Vào thẳng bài luyện trong tối đa 2 thao tác theo thời lượng `5`, `10`, `15`, `20`, `30`, `60` phút; tự gợi ý bài khắc phục điểm yếu; khôi phục ngay bài Writing hoặc Reading đang làm dở; cho phép bỏ qua dạng đã thành thạo và tùy chỉnh tỷ trọng 70% luyện đề, 20% sửa lỗi, 10% lý thuyết.
- **Band Booster (`/band-booster`)**: Tổng hợp 12 chiến thuật trọng tâm cho lộ trình từ band 5.5 lên 7.5+ theo từng tiêu chí Writing, Speaking và Reading kèm ví dụ trước/sau, bài kiểm tra nhanh và liên kết thẳng tới điểm nghẽn cá nhân từ `Band Improvement Engine`.
- **Thiết kế mobile-first và PWA**: Thanh điều hướng 4 khu vực dưới cùng (`Hôm nay`, `Luyện đề`, `Ôn lỗi`, `Tiến độ`), tôn trọng safe area, hỗ trợ thêm ra màn hình chính qua `manifest.webmanifest`, phóng to biểu đồ Writing Task 1 trên màn hình nhỏ, giữ nguyên vị trí đọc khi chuyển tab Reading trên điện thoại và hỗ trợ thu âm tương thích Safari/HTTPS.
- **Kiểm tra đầu vào linh hoạt (`/diagnostic`)**: Cho phép chọn kiểm tra nhanh 5 phút, kiểm tra đầy đủ 5 phần hoặc bỏ qua để vào luyện đề ngay.
- **Grammar Academy (60 bài học 10 bước và 150 sơ đồ SVG)**: Giải thích từ gốc cho người mới kèm bảng thuật ngữ tiếng Việt, 8 nút hỗ trợ tương tác ("Tôi chưa hiểu", "Giải thích lại từ đầu", "Cho ví dụ dễ hơn", "Giải thích bằng hình ảnh", "Tại sao tôi sai?", "Luyện thêm dạng này", "Kiểm tra lại kiến thức", "Áp dụng vào đề IELTS"), câu hỏi kiểm tra nhanh trên sơ đồ và lịch ôn tập.
- **Vocabulary Academy & Flashcards FSRS 4.5 (2.500 từ gốc duy nhất và 800 hình minh họa)**: Tra cứu IPA, nghĩa tiếng Việt, collocations, từ cùng họ, phân biệt ngữ cảnh Writing/Speaking; theo dõi 6 chặng ghi nhớ từ nhận mặt đến đặt câu, hiển thị hình SVG minh họa tải lười và yêu cầu tối thiểu 3 lượt nhớ đúng qua nhiều ngày trên FSRS 4.5 trước khi tính thành thạo.
- **Writing Task 1 Academy (200 đề có đồ thị SVG tương tác)**: Bao phủ Line, Bar, Pie, Table, Mixed, Map và Process; cho phép tô đậm từng chuỗi dữ liệu, đánh dấu điểm cao nhất, thấp nhất, xu hướng chính, điểm giao nhau, đối chiếu Map trước và sau, bước từng công đoạn Process kèm câu bị động, 8 chế độ viết từng bước và xuất ảnh PNG biểu đồ.
- **Writing Task 2 Academy & Idea Builder (200 đề và 200 sơ đồ lập luận)**: Bố cục chia đôi màn hình, công cụ Idea Builder cho phép thêm, sửa, sắp xếp nhánh lập luận và chuyển ý tiếng Việt thành đoạn tiếng Anh, kết hợp Gemini API hoặc chế độ Gemini Ultra thủ công không cần API key. Bộ phân tích ngoại tuyến chỉ chỉ ra lỗi người Việt theo từng câu và từng tiêu chí mà không tự bịa điểm band.
- **Phòng luyện câu và đoạn văn (195 bài tập 13 dạng)**: Rèn từ câu đơn, câu ghép, câu phức, ghép câu, dịch Việt sang Anh đến hoàn chỉnh đoạn thân bài qua đối chiếu 3 mức câu (yếu, rõ ràng, linh hoạt), đồng thời kéo trực tiếp các lỗi trong Sổ lỗi sai để người học tự viết lại thành câu đúng.
- **Academic Reading (120 bài đọc, 30 bộ Full Test 40 câu và 10 bài luyện kỹ năng đọc nền tảng)**: 80 bài đọc trung bình và nâng cao được mở rộng đạt 667 đến 780 từ sát sức bền thi thật 60 phút, phủ đủ 14 dạng câu hỏi IELTS Academic Reading. Ở Chế độ xem lời giải, người học bấm vào từng cặp paraphrase để tô sáng song song trên câu hỏi và bài đọc kèm phân tích đáp án nhiễu.
- **Speaking Studio, Story Builder, Phản xạ hình ảnh (250 tình huống) & Pronunciation Lab (80 sơ đồ)**: Xây dựng kho trải nghiệm cá nhân ghép nhiều đề Part 2, rèn phản xạ qua 250 tình huống trực quan kèm lưu ý minh bạch định dạng ngoài kỳ thi thật, và luyện phát âm bằng 80 sơ đồ khoang miệng, bảng nguyên âm, nhịp trọng âm, nối âm và ngắt cụm. Hệ thống không tạo điểm Phát âm giả từ transcript chữ viết.
- **Topic Encyclopedia (52 chương và 150 sơ đồ chủ đề) & Practice Bank (3.000 bài tập + xuất PDF A4)**: Sơ đồ tư duy, nguyên nhân hệ quả và so sánh góc nhìn cho từng chủ đề cùng tính năng xem trước và xuất phiếu bài tập giấy A4 dạng file PDF thật qua Chromium headless.
- **Ôn tập chuyển hóa lỗi sai (`/errors`) và Trung tâm thi thử (`/mock-tests`)**: Ưu tiên hiển thị tối đa 3 lỗi trọng tâm kèm lý thuyết ngắn đúng chỗ sai và bài luyện lại ngay tại chỗ, hỗ trợ chuyển hóa sang ngữ cảnh mới qua Smart Review FSRS và nhập điểm Listening tự học để theo dõi Overall Band.
- **Khu vực tra cứu bổ trợ**: Giữ nguyên toàn bộ kho bài học Grammar 10 bước, Vocabulary FSRS 4.5, Pronunciation Lab, Topic Encyclopedia và xuất phiếu bài tập giấy A4 trong mục tra cứu để không làm rối màn hình luyện thi hàng ngày.
- **My IELTS Playbook | Bộ khung của tôi (`/playbook`)**: Hệ thống bộ khung cá nhân 3 cấp độ (69 khung Writing 23 dạng, 51 khung Speaking 17 dạng), 840 luận điểm theo 42 chủ đề kèm công cụ Idea Finder, 608 mẫu câu tách rõ văn phong Writing học thuật và Speaking tự nhiên, 32 Personal Story blueprints linh hoạt ghép 310 Cue Cards, 5 mô hình đoạn văn, trình kiểm tra dùng nhầm khung ngoại tuyến, 1.500 bài ôn nhớ FSRS 4.5, Emergency Kit, Quick Review xuất PDF cá nhân và trợ lý gắn trong Writing/Speaking Studio (tự động khóa trong chế độ thi thử).

## 2. Giao diện thực tế

### Bảng điều khiển, Writing Task 2 Idea Builder & Phòng luyện câu
![Dashboard Light](docs/screenshots/dashboard-light.png)
![Writing Task 2 Idea Builder](docs/screenshots/writing-task2-idea-builder.png)
![Sentence and Paragraph Lab](docs/screenshots/sentence-lab.png)

### Grammar kèm sơ đồ, Reading soi bằng chứng & Pronunciation trực quan
![Grammar Visuals](docs/screenshots/grammar-mastery-lesson.png)
![Reading Workspace Evidence](docs/screenshots/reading-workspace-evidence.png)
![Pronunciation Visuals](docs/screenshots/pronunciation-visuals.png)

### Ôn tập thông minh 10 nhóm lỗi, Lộ trình 5 giai đoạn & Giao diện tối
![Smart Review](docs/screenshots/smart-review.png)
![Study Plan Band Engine](docs/screenshots/study-plan-band-engine.png)
![Dashboard Dark](docs/screenshots/dashboard-dark.png)

## 3. Yêu cầu hệ thống và khởi động nhanh trên Windows

- **Node.js**: Phiên bản 24.x (đã kiểm chứng trên `v24.14.0` tích hợp sẵn `node:sqlite` và `FTS5`).
- **Cài đặt và chạy phát triển**:

```powershell
npm install
npm run db:seed
npm run dev
```

Mở trình duyệt tại `http://127.0.0.1:5173`.

- **Chạy bản production cục bộ**:

```powershell
npm run build
npm start
```

Mở trình duyệt tại `http://127.0.0.1:3000`.

## 4. Cấu hình tùy chọn

- **Chế độ không cần API Key (mặc định)**: Toàn bộ bài học, kiểm tra Reading, phân tích câu/lỗi Writing, FSRS, Smart Review, xuất PDF A4 và chế độ **Gemini Ultra thủ công** hoạt động đầy đủ ngay sau khi khởi động.
- **Tích hợp Gemini API tùy chọn**: Mặc định tắt trên cloud. Có thể nhập API key trong trang **Cài đặt** khi chạy local (`data/.secrets.json`), hoặc cấu hình biến môi trường `GEMINI_API_KEY` phía server trên Render. Khóa không bao giờ gửi xuống trình duyệt và áp dụng giới hạn chi phí tháng.
- **Lưu trữ bền vững và sao lưu**: Chạy local với SQLite (`data/ielts-pathway.db`) hoặc chạy cloud với Turso Free (`@libsql/client`), tách riêng chỉ mục FTS5 học liệu trên RAM khi khởi động. Hỗ trợ xuất/nhập bản sao lưu JSON (tương thích cả định dạng v1 lẫn v2) và bảo vệ toàn bộ dữ liệu bằng đăng nhập single-user.

## 5. Tài liệu dự án

- [Kiến trúc hệ thống](ARCHITECTURE.md)
- [Đánh giá bảo mật](SECURITY_REVIEW.md)

- [Phương pháp học và cơ sở sư phạm](LEARNING_METHODOLOGY.md)
- [Hướng dẫn sử dụng tiếng Việt](USER_GUIDE_VI.md)
- [Kiểm toán chất lượng giáo dục M20](PEDAGOGICAL_AUDIT.md)
- [Báo cáo kiểm toán độc lập M33](PEDAGOGICAL_QUALITY_REPORT.md)
- [Báo cáo độ phủ học liệu trực quan](VISUAL_CONTENT_COVERAGE.md)
- [Nguồn và bản quyền hình ảnh](IMAGE_CREDITS.md)
- [Báo cáo hiệu năng hệ thống](PERFORMANCE_REPORT.md)
- [Báo cáo độ phủ nội dung](CONTENT_COVERAGE_REPORT.md)
- [Báo cáo kiểm định nội dung](CONTENT_VALIDATION_REPORT.md)
- [Báo cáo kiểm thử](TEST_REPORT.md)
- [Đánh giá bảo mật](SECURITY_REVIEW.md)
- [Báo cáo phát hành cuối cùng](FINAL_RELEASE_REPORT.md)
