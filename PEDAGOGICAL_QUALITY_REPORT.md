# Báo cáo kiểm toán chất lượng giáo dục độc lập M33

Báo cáo ghi lại kết quả rà soát độc lập bởi 4 luồng kiểm toán đọc trực tiếp dữ liệu trên các lô học liệu mới sinh (Wave A, Wave B, Wave C) và mã nguồn chấm điểm/lập lịch sau nâng cấp M20 đến M32.

## 1. Phạm vi lấy mẫu và đối chiếu

1. **Wave A (WT1 101 đến 200, Reading mở rộng độ dài, Vocabulary khử trùng)**: Lấy mẫu `wt1-101`, `wt1-105`, `wt1-145`, `wt1-185`, toàn bộ 41 câu hỏi của `rd-041`, `rd-095`, `rd-118`, cùng 300 mục từ vựng ở `batch-03`, `batch-20`, `batch-23` và quét chéo toàn bộ 2.500 từ vựng.
2. **Wave B (WT2 Idea Maps, Sentence Lab, Reading Skill Drills)**: Lấy mẫu `idea-001`, `idea-008`, `idea-105` (đối chiếu ngược với đề gốc `wt2-001`, `wt2-008`, `wt2-105`), `slab-001`, `slab-040`, `slab-145`, `slab-185`, và 4 bộ kỹ năng đọc hiểu `rskill-01`, `rskill-04`, `rskill-05`, `rskill-07`.
3. **Wave C và Học liệu trực quan**: Lấy mẫu `vsp-001`, `vsp-030`, `vsp-175`, `pron-vis-001/045/075`, `gram-vis-001/080/140`, `topic-vis-001/090`, `voc-vis-0001` đến `voc-vis-0005`, và kiểm tra đối chiếu số lượng trong `ASSET_MANIFEST.json`.
4. **Tính trung thực điểm số và phương pháp học (`Code Honesty`)**: Kiểm tra toàn bộ `shared/domain/writingAnalyzer.ts`, `shared/domain/bandImprovement.ts`, `shared/domain/fsrs.ts`, `server/routes/speaking.ts`, và `src/pages/SpeakingPages.tsx`.

## 2. Những lỗi thực sự phát hiện được trong vòng kiểm toán M33 và đã sửa triệt để

1. **Reading `rd-118-q12` và `rd-095-q14`**: Phát hiện `rd-118-q12` ghép chỗ trống không khớp ngữ pháp (`use toxic chlorine-based bleaching that pollute wastewater`) và `rd-095-q14` có biến thể `"backup scrubbers"` không liền mạch nguyên văn. Đã sửa chuẩn theo nguyên văn đoạn C (`toxic liquid effluents`) và đoạn E (`electrochemical scrubbers`).
2. **Metadata của 11 từ vựng thay thế và 39 mục tiêu hứa hẹn band điểm**: Phát hiện 11 mục từ thay thế trùng lặp vẫn giữ `title` và `objectives` cũ hoặc câu dịch lệch nhẹ (`voc-2253`, `voc-2279`), và 39 mục từ vựng ghi cụm như `"nâng lên band 7.5"` trong `objectives`. Đã cập nhật khớp 100% tiêu đề, mục tiêu văn phong thực tế và loại bỏ toàn bộ lời hứa hẹn tăng band cho một từ đơn lẻ.
3. **Grammar Visuals & Topic Visuals & Idea Maps & Visual Speaking**:
   - `gram-vis-140`: Thiếu `but` trong `Not only ... but also`, dùng `solar` thiếu danh từ đi kèm (`solar energy`) và `carbon waste` đổi sang `carbon emissions`.
   - `gram-vis-080`: Đổi `"filtered cleanly"` thành `"thoroughly filtered"`.
   - `topic-vis-001` và `topic-vis-090`: Sửa 3 nhãn tiếng Việt bị cụt chữ do giới hạn ký tự để hiển thị đầy đủ trên SVG.
   - `idea-008`: Sửa `"pay local services"` thành `"pay for local services"`.
   - `vsp-001`, `vsp-030`: Thống nhất đại từ xưng hô `"bạn"` xuyên suốt tình huống.
4. **Độ chính xác bộ lọc lỗi tiếng Việt (`writingAnalyzer.ts`)**: Loại `increased` và `decreased` khỏi detector cấm bị động nội động từ (tránh báo nhầm câu chủ động/bị động hợp lệ như `"Taxes were increased by the government"`), và thu hẹp regex kiểm tra `percentage_vs_point` chỉ kích hoạt khi cả hai vế đều gắn ký hiệu `%`.

## 3. Kết luận chất lượng

Sau khi áp dụng toàn bộ các chỉnh sửa trên, `ASSET_MANIFEST.json` xác nhận đủ **1.830 tài nguyên trực quan độc lập** (`200 wt1_chart`, `200 wt2_idea_map`, `250 speaking_visual`, `80 pronunciation_visual`, `150 grammar_visual`, `800 vocab_visual`, `150 topic_visual`), toàn bộ **8.689 mục nội dung** vượt qua kiểm định schema và chống AI slop với **0 lỗi**, hệ thống không tự tạo điểm Writing ngoại tuyến và không tự chấm điểm Pronunciation từ transcript văn bản.
