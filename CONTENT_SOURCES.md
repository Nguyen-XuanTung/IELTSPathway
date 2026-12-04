# Tài liệu nguồn tham khảo và quy tắc bản quyền (Content Sources & Provenance)

Tài liệu này ghi rõ các nguồn chính thức được sử dụng để đối chiếu cấu trúc bài thi IELTS Academic, tiêu chí chấm điểm, thang điểm, phương pháp sư phạm và chính sách bản quyền nội dung của nền tảng IELTS Pathway 7.5.

## 1. Nguồn chính thức được đối chiếu

| Nguồn | URL chính thức | Nội dung hỗ trợ trên hệ thống |
| :--- | :--- | :--- |
| IELTS Official | https://ielts.org/ | Cấu trúc 4 kỹ năng IELTS Academic, quy tắc làm tròn điểm Overall (0.25 làm tròn lên 0.5, 0.75 làm tròn lên 1.0), giới hạn thời gian và số từ tối thiểu Task 1 (150 từ, 20 phút) và Task 2 (250 từ, 40 phút). |
| IELTS Assessment Criteria | https://ielts.org/organisations/ielts-for-organisations/test-format/ielts-scoring-in-detail | Bốn tiêu chí Writing Task 1 (Task Achievement, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy), bốn tiêu chí Writing Task 2 (Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy), bốn tiêu chí Speaking (Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation), bản cập nhật Public Band Descriptors tháng 5/2023 và quy tắc tính điểm Writing theo tỷ lệ Task 2 gấp đôi Task 1. |
| British Council Take IELTS | https://takeielts.britishcouncil.org/ | Danh mục 14 dạng câu hỏi IELTS Academic Reading (Multiple choice, True/False/Not Given, Yes/No/Not Given, Matching headings, Matching information, Matching features, Matching sentence endings, Sentence completion, Summary completion, Note completion, Table completion, Flow-chart completion, Diagram label completion, Short-answer questions) và định dạng 3 bài đọc / 40 câu / 60 phút. |
| IDP IELTS | https://ielts.idp.com/ | Bảng quy đổi tham khảo điểm thô Academic Reading sang band 1.0 đến 9.0 (lưu ý dao động nhẹ theo độ khó từng đợt thi), đặc điểm chuyển tiếp giữa các band 5.5, 6.0, 6.5, 7.0, 7.5 và 8.0, cùng các lưu ý không trừ điểm câu sai trong Reading. |
| Cambridge English | https://www.cambridgeenglish.org/ | Đặc tả năng lực người học theo khung tham chiếu và mô tả chi tiết cho Speaking Part 1 (4 đến 5 phút), Part 2 (1 phút chuẩn bị và 1 đến 2 phút nói), Part 3 (4 đến 5 phút thảo luận trừu tượng), cùng cách đánh giá lỗi hệ thống so với lỗi bất cẩn ở band 6.0 và 7.0. |

## 2. Quy tắc tính điểm được mã hóa trong hệ thống

1. **Overall Band Score**: Trung bình cộng 4 kỹ năng (Listening nhập thủ công + Reading + Writing + Speaking), làm tròn đến 0.5 gần nhất theo quy ước IELTS (`6.125 -> 6.0`, `6.25 -> 6.5`, `6.625 -> 6.5`, `6.75 -> 7.0`).
2. **Writing Combined Band**: `(Task 1 + 2 * Task 2) / 3`, sau đó làm tròn theo quy tắc nửa band IELTS.
3. **Reading Band**: Dựa trên số câu đúng trên thang 40 câu. Khi chấm bài đơn lẻ dưới 40 câu, hệ thống báo tỷ lệ phần trăm chính xác và điểm quy đổi tham khảo kèm ghi chú đây là bài luyện một đoạn văn, không phải Full Test 40 câu.
4. **Speaking Pronunciation**: Nếu không có phân tích âm thanh thực tế, tiêu chí Pronunciation giữ giá trị `null` (chưa đánh giá), không tự động suy diễn điểm phát âm từ bản gỡ băng văn bản.
5. **Điểm AI và điểm phân tích tự động**: Mọi điểm Writing và Speaking trên hệ thống đều được gắn nhãn rõ ràng là điểm ước lượng phục vụ luyện tập, không tương đương kết quả chấm chính thức của hội đồng thi IELTS.

## 3. Chính sách bản quyền và phân loại nguồn nội dung

Hệ thống không sao chép đề thi từ bộ sách Cambridge IELTS, đề thi thật có bản quyền hoặc các ngân hàng đề thương mại. Mọi mục nội dung trong thư mục `content/` đều phải khai báo trường `provenance`:

- `official_reference`: Chỉ dùng cho tài liệu tóm tắt thể lệ thi, tiêu chí chấm điểm công khai, cấu trúc đề thi và quy tắc làm tròn được đối chiếu từ bốn nguồn chính thức ở Mục 1.
- `licensed`: Chỉ dùng nếu người dùng tự nhập tài liệu có giấy phép sử dụng hợp pháp trong bản triển khai riêng. Mặc định ngân hàng đi kèm không chứa tài liệu thương mại bên thứ ba.
- `original_practice`: Toàn bộ bài đọc Academic Reading, đề và số liệu Writing Task 1, đề Writing Task 2, câu hỏi Speaking Part 1/2/3, bài học Grammar, mục từ Vocabulary, bài luyện Pronunciation, Topic Encyclopedia và ngân hàng bài tập nhỏ đều được biên soạn mới nguyên bản với dữ liệu gốc có thể kiểm chứng.

## 4. Giới hạn trung thực của ngân hàng câu hỏi

- Ngân hàng luyện tập giúp người học xây dựng kỹ năng thực chất để xử lý dạng bài và chủ đề đa dạng, nhưng không có ngân hàng câu hỏi nào có thể dự đoán hay bao phủ toàn bộ câu hỏi có thể xuất hiện trong các kỳ thi thật tương lai.
- Bộ phận kiểm định nội dung (`scripts/validate-content.ts`) kiểm tra tính nhất quán số liệu biểu đồ Task 1, trích dẫn bằng chứng nguyên văn trong bài đọc Reading, giới hạn từ đáp án và chống trùng lặp nội dung trước khi cho phép xuất bản.
