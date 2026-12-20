/** Tên và cách tiếp cận từng dạng đề Writing. */
export interface Kind {
  vi: string;
  how: string;
  /** Những điều tự kiểm tra trước khi nộp, đúng theo yêu cầu của dạng đề. */
  check: string[];
}

export const T1_KINDS: Record<string, Kind> = {
  line: { vi: "Biểu đồ đường", how: "Tìm đường nào tăng, đường nào giảm, đường nào cắt nhau. Gom các đường có cùng xu hướng vào một đoạn, đừng tả từng đường một.", check: ["Đoạn tổng quan nêu xu hướng chung và điểm đầu cuối nổi bật", "Có so sánh giữa các đường, không chỉ kể từng đường", "Thì của động từ khớp với mốc thời gian trong hình"] },
  bar: { vi: "Biểu đồ cột", how: "So sánh giữa các nhóm: cao nhất, thấp nhất, chênh nhau bao nhiêu. Nếu các cột theo năm thì tả thêm thay đổi theo thời gian.", check: ["Đoạn tổng quan nêu nhóm cao nhất, thấp nhất hoặc mẫu chung", "Có câu so sánh trực tiếp hai nhóm trở lên", "Con số và đơn vị khớp với hình"] },
  pie: { vi: "Biểu đồ tròn", how: "Nói về tỉ trọng: phần lớn nhất, nhỏ nhất, hai phần cộng lại chiếm bao nhiêu. Có nhiều hình thì so cùng một phần giữa các hình.", check: ["Dùng proportion, share, percentage đúng chỗ", "Có so sánh giữa các phần hoặc giữa các hình", "Tổng các số bạn nêu không mâu thuẫn với hình"] },
  table: { vi: "Bảng số liệu", how: "Bảng có nhiều số, bạn phải chọn. Tìm số lớn nhất, nhỏ nhất và điểm bất thường theo hàng và theo cột, bỏ qua phần còn lại.", check: ["Chỉ chọn số liệu đáng nói, không chép cả bảng", "Nhóm các hàng hoặc cột giống nhau", "Đoạn tổng quan không có số chi tiết"] },
  mixed: { vi: "Kết hợp hai hình", how: "Mỗi hình một đoạn thân bài. Đoạn tổng quan nêu ý chính của từng hình và mối liên hệ nếu có.", check: ["Cả hai hình đều có trong đoạn tổng quan", "Không bịa quan hệ nhân quả mà hình không cho thấy", "Đơn vị của hai hình không bị lẫn"] },
  map: { vi: "Bản đồ", how: "So sánh trước và sau: cái gì mới, cái gì mất, cái gì giữ nguyên. Luôn nói vị trí bằng phương hướng hoặc mốc gần đó.", check: ["Đoạn tổng quan nêu thay đổi lớn nhất của cả khu", "Mỗi thay đổi đều có vị trí", "Dùng bị động: was replaced by, has been built"] },
  process: { vi: "Quy trình", how: "Đếm số bước, xác định bước đầu và bước cuối. Tả lần lượt, nối bằng first, then, after that. Phần lớn dùng hiện tại đơn và bị động.", check: ["Đoạn tổng quan nói có bao nhiêu bước, bắt đầu và kết thúc ở đâu", "Không bỏ sót bước nào", "Dùng bị động cho việc do người hoặc máy làm"] },
};

export const T2_KINDS: Record<string, Kind> = {
  opinion: { vi: "Nêu quan điểm", how: "Trả lời thẳng câu hỏi ngay ở mở bài, rồi dành mỗi đoạn thân bài cho một lý do.", check: ["Người đọc biết bạn nghĩ gì ngay từ mở bài", "Mỗi đoạn thân bài chỉ có một ý chính", "Kết bài không đổi ý so với mở bài"] },
  agree_disagree: { vi: "Đồng ý hay không", how: "Chọn mức đồng ý: hoàn toàn, phần nhiều, hay không. Giữ nguyên lập trường đó từ mở bài tới kết bài.", check: ["Nói rõ đồng ý tới mức nào", "Lý do trả lời đúng câu khẳng định trong đề, không nói chung về chủ đề", "Lập trường nhất quán cả bài"] },
  discuss_both_views: { vi: "Bàn cả hai phía", how: "Trình bày công bằng hai quan điểm, và nói rõ bạn nghiêng về bên nào. Thiếu ý kiến riêng là thiếu một phần của đề.", check: ["Cả hai quan điểm đều được giải thích, không chỉ nhắc tên", "Có ý kiến riêng của bạn", "Phân biệt được ý của người khác và ý của mình"] },
  advantages_disadvantages: { vi: "Lợi và hại", how: "Một đoạn cho mặt lợi, một đoạn cho mặt hại, mỗi bên một hai ý có giải thích.", check: ["Có đủ cả lợi và hại", "Mỗi ý có giải thích hoặc ví dụ", "Nếu đề hỏi ý kiến thì đã trả lời"] },
  outweigh: { vi: "Lợi có hơn hại", how: "Đề hỏi bên nào nặng hơn, nên bạn phải cân hai bên rồi kết luận. Chỉ liệt kê là chưa trả lời.", check: ["Nói rõ bên nào nặng hơn và vì sao", "Có thừa nhận phía còn lại", "Lập luận so sánh hai bên, không chỉ kể từng bên"] },
  problems_solutions: { vi: "Vấn đề và giải pháp", how: "Mỗi giải pháp phải xử lý đúng vấn đề bạn vừa nêu. Nói rõ ai làm và làm bằng cách nào.", check: ["Mỗi giải pháp khớp với một vấn đề đã nêu", "Nói rõ ai thực hiện", "Tránh câu chung chung như the government should do something"] },
  causes_effects: { vi: "Nguyên nhân và hệ quả", how: "Xem đề hỏi hai phần nào: nguyên nhân và hệ quả, hay nguyên nhân và giải pháp. Mỗi phần một đoạn.", check: ["Trả lời đủ các phần đề hỏi", "Giải thích được vì sao cái này dẫn tới cái kia", "Không lẫn nguyên nhân với hệ quả"] },
  two_part: { vi: "Hai câu hỏi", how: "Đề có hai câu hỏi riêng. Trả lời ngắn cả hai ở mở bài, rồi mỗi câu hỏi một đoạn.", check: ["Cả hai câu hỏi đều được trả lời", "Hai phần dài tương đương nhau", "Mở bài đã cho biết câu trả lời"] },
  positive_negative: { vi: "Tích cực hay tiêu cực", how: "Chọn một kết luận về xu hướng trong đề, rồi bảo vệ nó. Có thể thừa nhận mặt còn lại.", check: ["Nói rõ đây là xu hướng tốt hay xấu", "Lý do gắn với chính xu hướng trong đề", "Kết luận khớp với mở bài"] },
  mixed_type: { vi: "Câu hỏi kết hợp", how: "Đọc kỹ xem đề hỏi mấy việc, gạch từng việc ra. Mỗi việc cần một phần trả lời riêng.", check: ["Đếm lại số việc đề yêu cầu và số phần bạn đã viết", "Không phần nào quá ngắn", "Ý kiến riêng rõ ràng"] },
};

export const KINDS: Record<string, Kind> = { ...T1_KINDS, ...T2_KINDS };
