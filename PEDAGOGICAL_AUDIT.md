# Báo cáo kiểm toán giáo dục và kỹ thuật độc lập (Pedagogical Audit)

Ngày kiểm toán: 2026-12-04  
Phạm vi kiểm toán: Toàn bộ mã nguồn (`shared/domain/`, `server/`, `src/`), 4 script sinh nội dung (`wave1_content.py` đến `wave4_vocab_exercises.py`), công cụ kiểm định (`validate-content.ts`, `readingValidator.ts`, `chartValidator.ts`), và toàn bộ 6.754 mục học liệu hiện có.

## 1. Tóm tắt các điểm đạt thực chất

1. **Tính toán thang điểm IELTS (`ieltsScoring.ts`)**: Quy tắc làm tròn `.25` lên `.5` và `.75` lên `.0`, trọng số Task 2 gấp đôi Task 1 `(T1 + 2*T2)/3`, bảng quy đổi Academic Reading 40 câu và nguyên tắc giữ `pronunciation: null` khi chưa phân tích âm thanh đều chính xác.
2. **Writing Task 1 (100 đề)**: 100/100 bài mẫu đạt 160 đến 204 từ (không có bài dưới 150 từ), 14 đề có dữ liệu dự báo tương lai, toàn bộ hình Map không bị tràn tọa độ (`0` lỗi), toàn bộ biểu đồ Pie tổng 100% và bài mẫu đều dẫn số liệu khớp `visualSpec`.
3. **Writing Task 2 (200 đề)**: 200/200 bài mẫu đạt 260 đến 294 từ, không có mở bài sáo rỗng dạng `Nowadays` / `In today's modern society`, 200 câu hỏi mở bài không trùng 6 từ đầu tiên và `microExercises` khớp 100% đáp án.
4. **Reading (120 bài đọc + 30 bộ Full Test)**: 30 bộ Full Test dùng đúng 90 bài đọc khác nhau (tối đa 1 lần dùng cho mỗi bài đọc, không lặp bài), toàn bộ 1.600 câu hỏi khớp chính xác với lựa chọn đáp án, mọi câu không phải NOT GIVEN đều có trích dẫn nguyên văn và cặp paraphrase, toàn bộ 10 bài `diagram_label_completion` đều có `diagramSvgSpec` đi kèm.
5. **Speaking (60 nhóm Part 1, 120 cue cards Part 2, 500 câu Part 3, 12 bài Pronunciation)**: 0 câu Part 3 bị trùng lặp, độ dài bài nói tham khảo đạt chuẩn (Part 2 trung bình 161 từ, Part 3 trung bình 71 từ).

## 2. Các vấn đề thực sự phát hiện được khi kiểm toán sâu

| Hạng mục | Vấn đề phát hiện | Mức độ | Hướng khắc phục trực tiếp |
| :--- | :--- | :--- | :--- |
| **Vocabulary (2.500 mục)** | Có **412 từ vựng bị lặp lại** giữa 25 lô (tổng 655 dòng dư thừa, chỉ có 1.844 từ gốc duy nhất). Ngoài ra có 70 nhãn topic không đồng nhất làm 3 chủ đề `education`, `gender_and_equality`, `consumerism` chưa tự động liên kết được từ vựng trong Topic Encyclopedia, và văn phong `speaking_natural` còn ít (305 mục). | Nghiêm trọng | Bổ sung kiểm tra trùng từ gốc xuyên lô vào `validate-content.ts`, thay thế toàn bộ 656 mục trùng để đạt **2.500 từ gốc khác nhau 100%**, chuẩn hóa nhãn topic và bổ sung ví dụ Speaking. |
| **Reading độ dài bài đọc** | Toàn bộ 120/120 bài đọc hiện có độ dài **465 đến 591 từ** (trung bình 495 từ). Mức này phù hợp giai đoạn luyện kỹ năng 5.5 đến 6.0 nhưng ngắn hơn văn bản IELTS Academic thực tế (650 đến 850 từ) nên chưa rèn đủ sức bền đọc 60 phút ở band 7.0+. | Trung bình - Cao | Giữ nguyên các đoạn A đến E đã kiểm định bằng chứng và mở rộng thêm đoạn học thuật cho các bài Reading từ trung bình đến nâng cao (batch 05 đến 12) để bài luyện và Full Test đạt độ dài sát đề thật. |
| **Grammar cách diễn đạt** | Một số bài mở đầu dùng thuật ngữ ngữ pháp tiếng Anh hơi kỹ thuật với người ở mức 5.5 (ví dụ `finite Verb`, `ngoại động từ`, `defining relative clause`), thiếu sơ đồ trực quan và thiếu các nút hỗ trợ khi người học bị mắc kẹt ("Tôi chưa hiểu", "Giải thích từ đầu", "Cho ví dụ dễ hơn"). | Trung bình | Viết lại phần mở đầu thân thiện theo giọng giáo viên giải thích khái niệm từ gốc, bổ sung 150 sơ đồ Grammar trực quan và đầy đủ 8 nút hỗ trợ tương tác trong `MasteryLessonRunner`. |
| **Writing Analyzer (`writingAnalyzer.ts`)** | Bộ phân tích quy tắc ngoại tuyến hiện đang tự tính điểm số từng tiêu chí và điểm tổng Writing từ độ dài từ, số đoạn và regex. Cách làm này không đủ tin cậy để chấm Task Achievement / Task Response. | Nghiêm trọng | Tách bạch rõ `analysisMode`: bộ phân tích ngoại tuyến chỉ trả về chẩn đoán lỗi, lỗi người Việt và checklist kiểm tra (`estimatedBand: null`), chỉ gắn band ước lượng khi có đánh giá từ AI hoặc Gemini Ultra thủ công. |
| **Thuật toán FSRS (`fsrs.ts`)** | Khai báo 19 trọng số `W[0..18]` nhưng bỏ quên hai trọng số `W[17]` và `W[18]` cho ôn tập trong ngày (`elapsedDays < 1`), và tăng `lapses` ngay cả khi thẻ ở trạng thái `new`. | Trung bình | Hoàn thiện công thức ổn định ngắn hạn `W[17]`, `W[18]`, chỉ tính `lapses` khi quên thẻ đang trong chu kỳ nhớ, và mở rộng sang 10 loại ôn tập ngoài từ vựng. |
| **Học liệu trực quan & Vận dụng từng bước** | Thiếu sơ đồ khẩu hình phát âm trực quan, thiếu bản đồ phát triển ý tưởng tương tác cho Writing Task 2, thiếu khu vực luyện câu/đoạn trước khi viết bài dài, thiếu tình huống luyện nói bằng hình ảnh và thiếu xuất bài tập PDF A4. | Cao | Xây dựng hệ thống học liệu trực quan có `ASSET_MANIFEST.json`, Interactive WT1 (200 bài), WT2 Idea Builder (200 sơ đồ), Sentence & Paragraph Lab, Visual Speaking (250 tình huống), Visual Pronunciation (80), Visual Grammar (150), Vocab Visuals (800), Topic Visuals (150) và Printable A4 Workbook. |
| **Micro-exercises (3.000 câu)** | Có 19 câu dịch và viết lại dùng khung gợi ý hơi lặp mẫu câu lệnh, dù câu kích thích (`stimulusEn`) 0% trùng lặp. | Nhẹ | Kiểm soát chặt đa dạng mẫu câu lệnh ở các bài tập chuyển hóa mới và gắn liên kết ôn lỗi cá nhân trong Smart Review Engine. |

## 3. Kết luận kiểm toán và đối chiếu khắc phục thực tế (M20 đến M33)

Kiểm định kỹ thuật trước đây (`validate-content.ts`) chỉ mới kiểm tra schema, trùng ID, bằng chứng Reading và chống em/en dash. Toàn bộ các lỗ hổng phát hiện trong M20 đã được xử lý trực tiếp, đồng thời bổ sung vòng kiểm toán độc lập M33 qua 4 luồng đọc trực tiếp sau khi sinh học liệu mới:

| Vấn đề M20 | Kết quả khắc phục đã xác minh |
| :--- | :--- |
| 412 từ vựng trùng (655 dòng dư thừa) & 70 nhãn topic lệch | Đã thay thế toàn bộ và ép kiểm tra trùng từ gốc xuyên lô trong `validate-content.ts`, đạt **2.500 từ vựng khác nhau 100%** và liên kết đủ 52 chủ đề qua `link-topics.ts`. |
| Độ dài 120 bài đọc Reading còn ngắn (465 đến 591 từ) | Đã giữ nguyên đoạn A đến E có bằng chứng nguyên văn và mở rộng 80 bài đọc trung bình/nâng cao (`batch-05` đến `batch-12`) lên **667 đến 780 từ** (trung bình 700,9 từ) để rèn sức bền 60 phút. |
| Thuật ngữ ngữ pháp khó hiểu với band 5.5 | Đã giản lược câu chữ trong `gram-01`, `gram-16`, bổ sung Bảng giải thích 10 thuật ngữ từ gốc và 8 nút hỗ trợ tương tác + 150 sơ đồ SVG trực quan trong `MasteryLessonRunner`. |
| `writingAnalyzer.ts` tự gắn band số từ regex | Đã tách rõ `analysisMode`: bộ phân tích offline chỉ chẩn đoán lỗi từng câu và lỗi người Việt (`estimatedBand: null`), đồng thời tinh chỉnh regex tránh bắt nhầm cấu trúc bị động hợp lệ như `were increased`. |
| Thuật toán FSRS thiếu ổn định ngắn hạn | Đã kích hoạt trọng số `W[17]`, `W[18]` cho ôn trong ngày (`elapsedDays < 1`), chặn tăng `lapses` khi thẻ còn `new`, và mở rộng sang 10 nhóm lỗi Smart Review chuyển hóa ngữ cảnh. |
| Thiếu học liệu trực quan và luyện câu trước khi viết bài | Đã xây dựng và kiểm định 1.830 tài nguyên trực quan (`ASSET_MANIFEST.json`), Interactive WT1 (200 bài), WT2 Idea Builder (200 sơ đồ), Sentence & Paragraph Lab (195 bài), 10 Reading Skill Drills, 250 Visual Speaking, Story Builder và xuất phiếu PDF A4. |
