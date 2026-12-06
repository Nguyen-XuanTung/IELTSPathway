# Báo cáo độ phủ nội dung

Tạo tự động từ `scripts/generate-reports.ts`. Phân biệt rõ số lượng bài học độc lập với số bộ đề tổ hợp (Reading Full Test tổ hợp 3 bài đọc = 40 câu từ ngân hàng bài đọc đã kiểm định).

## 1. Tổng hợp số lượng theo mục tiêu

| Danh mục | Số lượng thực tế | Mục tiêu tối thiểu | Trạng thái |
| :--- | :---: | :---: | :--- |
| grammar | 60 | 60 | Đạt |
| vocabulary | 2500 | 2500 | Đạt |
| writingTask1 | 200 | 200 | Đạt |
| writingTask2 | 200 | 200 | Đạt |
| wt2IdeaMaps | 200 | 200 | Đạt |
| writingLab | 195 | 195 | Đạt |
| readingPassages | 120 | 120 | Đạt |
| readingTests | 30 | 30 | Đạt |
| readingSkillDrills | 10 | 10 | Đạt |
| speakingPart1 | 60 | 60 | Đạt |
| speakingPart2 | 120 | 120 | Đạt |
| speakingPart3 | 500 | 500 | Đạt |
| speakingVisuals | 250 | 250 | Đạt |
| pronunciation | 12 | 12 | Đạt |
| pronunciationVisuals | 80 | 80 | Đạt |
| grammarVisuals | 150 | 150 | Đạt |
| vocabVisuals | 800 | 800 | Đạt |
| topicVisuals | 156 | 156 | Đạt |
| topics | 52 | 52 | Đạt |
| exercises | 3000 | 3000 | Đạt |

## 2. Phân bố dạng bài Writing Task 1

- `line`: 32 đề
- `bar`: 34 đề
- `pie`: 25 đề
- `table`: 28 đề
- `mixed`: 29 đề
- `map`: 26 đề
- `process`: 26 đề

## 3. Phân bố dạng bài Writing Task 2

- `opinion`: 27 đề
- `agree_disagree`: 20 đề
- `discuss_both_views`: 20 đề
- `advantages_disadvantages`: 20 đề
- `outweigh`: 20 đề
- `problems_solutions`: 20 đề
- `causes_effects`: 20 đề
- `two_part`: 20 đề
- `positive_negative`: 17 đề
- `mixed_type`: 16 đề

## 4. Phân bố 14 dạng câu hỏi Academic Reading

- `tfng`: 282 câu
- `multiple_choice`: 113 câu
- `sentence_completion`: 75 câu
- `summary_completion`: 116 câu
- `short_answer`: 75 câu
- `matching_headings`: 162 câu
- `note_completion`: 102 câu
- `table_completion`: 81 câu
- `matching_features`: 99 câu
- `matching_information`: 141 câu
- `flow_chart_completion`: 52 câu
- `ynng`: 177 câu
- `matching_sentence_endings`: 80 câu
- `diagram_label_completion`: 45 câu

## 5. Học liệu bổ sung trong My IELTS Playbook (`/playbook`)

- Bộ khung Writing 3 cấp độ: 36 khung Task 1 (12 dạng x 3 cấp) và 33 khung Task 2 (11 dạng x 3 cấp), tổng cộng 69 khung.
- Bộ khung Speaking 3 cấp độ: 18 khung Part 1, 12 khung Part 2 và 21 khung Part 3, tổng cộng 51 khung.
- Bài mẫu đầy đủ có chú thích: 224 bài Task 1 (200 kế thừa từ ngân hàng + 24 bài mẫu trọng điểm mới) và 244 bài Task 2 (200 kế thừa từ ngân hàng + 44 bài mẫu mới phân tích từng câu).
- Kho ý tưởng và mẫu câu: 840 luận điểm qua 42 chủ đề (tối thiểu 20 luận điểm/chủ đề) và 608 mẫu câu qua 19 nhóm chức năng tách bạch văn phong Writing học thuật và Speaking tự nhiên.
- Kho Speaking cá nhân: 420 câu trả lời Part 1 (240 kế thừa + 180 mới), 32 Personal Story blueprints linh hoạt ghép 310 Cue Card mappings (120 nối với thẻ gốc + 190 thẻ mới), 542 câu trả lời Part 3 (500 kế thừa + 42 mới).
- Luyện trí nhớ và biến tấu: 5 mô hình đoạn văn, 1.500 bài luyện nhỏ (10 dạng bài, 5 chặng FSRS) và 36 đề chưa gặp (giai đoạn 6).

## 6. Học liệu bổ sung trong English Discovery (`/discover`) và 4 trụ cột (`v1.3.0`)

Xác minh `0 lỗi` qua `npm run validate:discovery`:

- Watch & Speak (Video giáo dục YouTube đã kiểm định `oEmbed` + phạm vi mô tả gốc): `389` video (toàn bộ `389` video công khai đã kiểm tra HTTP 200 oEmbed; trần mở rộng dài hạn: `600`).
- Story Library & Graded Readers: `200` truyện ngắn độc lập (đếm trung thực mỗi cốt truyện đúng 1 lần; trần mở rộng dài hạn: `600`), với `373` phiên bản cấp độ `foundation` / `developing` / `independent` / `advanced`.
- Truyện nhiều chương có Story Bible: `20` bộ truyện, `140` chương (trần mở rộng dài hạn: `50` bộ / `300` chương).
- Discover the World: `210` bài đọc khám phá tự nhiên, khoa học, văn hóa, công nghệ (trần mở rộng dài hạn: `500`).
- What If? English Edition: `106` bài thí nghiệm tư tưởng khoa học kèm giả định và cảnh báo mô hình tư tưởng (trần mở rộng dài hạn: `200`).
- Cụm từ trong ngữ cảnh (Vocabulary in Context + đồng bộ FSRS-4.5): `1.640` cụm từ kèm nguyên câu ngữ cảnh gốc (trần mở rộng dài hạn: `5.000`).
- Shadowing Studio (Web Speech TTS + ghi âm IndexedDB cục bộ): `510` bài luyện nhịp ngắt cụm và nối âm (trần mở rộng dài hạn: `1.200`).
- Kể lại & Thảo luận (Retell & Discuss 10 định dạng): `510` đề luyện phản xạ diễn đạt lại (trần mở rộng dài hạn: `1.200`).
- Bài tập hiểu nghĩa trực tiếp (Meaning Exercises 10 định dạng): `1.056` câu hỏi và tình huống hiểu ngữ cảnh (trần mở rộng dài hạn: `6.000`).
- Bộ sưu tập chủ đề hẹp (Narrow Reading & Listening): `48` bộ kết nối chéo video, truyện, bài đọc thế giới và cụm từ.
- Sơ đồ SVG ngữ nghĩa tải lười (`public/assets/visuals/discovery/`): `530` sơ đồ (trần mở rộng dài hạn: `2.000`).
