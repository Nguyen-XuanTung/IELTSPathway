# Checkpoint tiến độ triển khai (IELTS Pathway 7.5)

Cập nhật lần cuối: 2026-12-04

## Trạng thái các milestone

- [x] **M00 đến M19**: Hoàn thành nền tảng MVP đầy đủ (6.754 mục nội dung gốc, SQLite + FTS5, Design system sáng/tối, Kiểm tra đầu vào, Grammar 60 bài, Vocab 2.500, WT1 100, WT2 200, Reading 120 bài + 30 Full Test, Speaking Studio + Pronunciation, Topic Encyclopedia, AI Tutor, Sổ lỗi sai, Thi thử).
- [x] **M20**: Kiểm toán độc lập toàn bộ mã nguồn và 6.754 mục học liệu (`PEDAGOGICAL_AUDIT.md`); khử trùng 100% 655 dòng Vocabulary trùng lặp để đạt **2.500 từ gốc duy nhất**, chuẩn hóa 100 nhãn topic, mở rộng 80 bài Reading nâng cao đạt 667 đến 780 từ (trung bình 700,9 từ), viết lại giải thích cho người band 5.5 (`gram-01`, `gram-16`), thêm Bảng giải thích thuật ngữ và 8 nút hỗ trợ tương tác trong `MasteryLessonRunner`.
- [x] **M21**: Tách bạch bộ phân tích Writing ngoại tuyến (`estimatedBand: null`, bổ sung `sentenceDiagnostics`, `criterionErrorMap` và 10 quy tắc phát hiện lỗi người Việt), nâng cấp thuật toán FSRS 4.5 (`W[17]`, `W[18]` cho ôn trong ngày và bảo vệ biến `lapses` ở thẻ `new`).
- [x] **M22**: Mở rộng Writing Task 1 lên **200 đề** với đồ thị SVG tương tác (lọc từng chuỗi dữ liệu, đánh dấu cao nhất/thấp nhất/xu hướng/giao nhau/Overview, lọc thay đổi Map, điều hướng từng bước Process kèm câu bị động) và 8 chế độ hướng dẫn viết.
- [x] **M23**: Xây dựng **200 Writing Task 2 Idea Maps** và `IdeaBuilderPanel` tương tác (thêm, sửa, sắp xếp, xóa nhánh lập luận, cầu nối chuyển ý Việt sang Anh).
- [x] **M24**: Xây dựng Phòng luyện câu và đoạn văn (`/writing/sentence-lab`) với **195 bài tập 13 cấp độ**, đối chiếu 3 mức câu (yếu, rõ ràng, linh hoạt) và tab tự sửa lại lỗi cá nhân từ Sổ lỗi sai.
- [x] **M25**: Nâng cấp Academic Reading với nút bấm tô sáng song song cặp Paraphrase trên câu hỏi và bài đọc, bảng Phân tích đáp án nhiễu, và **10 bộ Reading Skill Drills** (`rskill-01` đến `rskill-10`).
- [x] **M26**: Xây dựng Kho câu chuyện cá nhân Speaking (`Story Builder` CRUD trong SQLite), **250 tình huống Phản xạ Speaking qua hình ảnh** kèm disclaimer minh bạch ngoài đề thi thật, và Lộ trình 11 kỹ năng Speaking cốt lõi.
- [x] **M27**: Xây dựng **80 sơ đồ Pronunciation** (`PronunciationVisualSvg`), **150 sơ đồ Grammar** (`GrammarVisualSvg`) kèm `miniCheck` tương tác.
- [x] **M28 & M29**: Xây dựng **800 hình SVG từ vựng** và **150 hình SVG chủ đề** (`public/assets/visuals/` tải lười kèm `ASSET_MANIFEST.json`, `VISUAL_CONTENT_COVERAGE.md`, `IMAGE_CREDITS.md`), bổ sung theo dõi 6 chặng ghi nhớ từ vựng và yêu cầu >= 3 lượt ôn đúng FSRS.
- [x] **M30 & M31**: Xây dựng **Smart Review Engine** gom lỗi về 10 nhóm kiến thức để luyện chuyển hóa sang ngữ cảnh mới qua FSRS và **Band Improvement Engine** với 5 giai đoạn năng lực + phát hiện điểm nghẽn kèm chuỗi khắc phục 6 bước.
- [x] **M32**: Xây dựng trình tạo và xem trước phiếu bài tập giấy A4 kèm xuất file **PDF A4** thật (`@playwright/test` Chromium headless) trong Practice Bank.
- [x] **M33**: Thực hiện kiểm toán chất lượng độc lập trên các lô Wave A, B, C và sửa toàn bộ lỗi phát hiện (`rd-118-q12`, `rd-095-q14`, metadata 11 từ vựng thay thế, 39 mục tiêu hứa band, `gram-vis-140`, `topic-vis-001/090`, `idea-008`, `writingAnalyzer.ts`); ghi nhận tại `PEDAGOGICAL_QUALITY_REPORT.md` và `LEARNING_METHODOLOGY.md`.
- [x] **M34**: Đo hiệu năng thực tế trên bản production (`PERFORMANCE_REPORT.md`), sửa lỗi tương phản dark mode và mở rộng kiểm thử lên 18/18 Vitest (unit + integration) và 6/6 Playwright E2E + Axe Accessibility.
- [x] **M35**: Chụp 14 screenshot thực tế, rà soát trực quan, sửa lỗi tràn khung chữ SVG ở `IdeaMapSvg` và `PronunciationVisualSvg`, cập nhật toàn bộ tài liệu dự án và vượt qua cổng kiểm định 6 lệnh cuối cùng với 0 lỗi.

## Tồn đọng hiện tại
- Không có lỗi chặn phát hành.
