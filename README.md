# IELTSPathway

Nơi ôn IELTS Academic cho người Việt. Mở trang là học được ngay, không cần tài khoản, và bạn tự chọn kỹ năng, dạng bài hay chủ đề muốn luyện hôm nay. Có gợi ý, nhưng không có lộ trình bắt buộc.

Dùng tại: https://ielts-pathway.hanpath.workers.dev

![Trang chủ](docs/screenshots/trang-chu.png)

## Trong này có gì

**Listening.** 24 bài nghe kiểu Part 1 đến Part 4, đủ mười dạng câu hỏi, ghép thành sáu đề rút gọn 40 câu. Khi luyện, bạn nghe lại từng câu, chậm lại, nhại theo hoặc chép chính tả. Chấm xong thì thấy đáp án nằm ở câu nào, người nói đã diễn đạt lại ra sao và chi tiết nào gây nhiễu. Khi thi thử, mỗi phần chỉ phát một lần.

**Reading.** 120 bài đọc và 31 đề 40 câu. Có thể luyện riêng từng dạng, kèm cách làm và ví dụ. Mỗi câu chỉ ra chỗ chứng minh trong bài, cặp diễn đạt lại và lý do dễ chọn nhầm.

**Writing.** 224 đề Task 1 có biểu đồ kèm bảng số liệu, 244 đề Task 2, và phần viết thư cho General Training. Mỗi đề đi từ hiểu đề, chọn ý, lập dàn bài tới viết. Có trang riêng về cách lập luận cho thuyết phục. Bài tự lưu. Phần tìm lỗi chỉ nhắc những lỗi nó chắc chắn, không chấm band.

**Speaking.** Hơn 900 câu hỏi Part 1 và Part 3, 120 thẻ Part 2, có câu trả lời tham khảo chia theo từng câu để nghe và nhại. Bạn ghi âm, nghe lại, tập phản xạ với câu hỏi bất ngờ, và học cách kéo dài một câu trả lời từng lớp một.

**Từ vựng.** 2.800 từ thông dụng xếp theo tần suất, 2.500 từ theo chủ đề IELTS và 1.640 cụm từ. Câu ví dụ lấy từ chính các bài trên trang hoặc soạn riêng, từ chỉ vật cụ thể có ảnh chụp. 64 từ rất hay dùng có trang riêng với họ từ, cụm đi kèm, câu để đọc to và âm thanh.

**Ngữ pháp.** 74 mục tra cứu. Mỗi mục trả lời: dùng để làm gì, khác gì cấu trúc gần giống, người Việt hay sai chỗ nào, rồi cho làm thử. Những chỗ khó nói bằng lời, như các thì hay in/on/at, có hình minh họa.

Ngoài ra còn kho truyện, tình huống hằng ngày có âm thanh, lịch ôn giãn cách cho những gì bạn đã lưu, và sổ lỗi tự gom các câu làm sai.

## Những điều nên biết trước

- Đề ở đây do dự án tự soạn theo định dạng trên ielts.org, không phải đề chính thức. Band hiện ra chỉ là ước lượng từ số câu đúng.
- Âm thanh là giọng tổng hợp, chỉ có giọng Anh và Mỹ. Nó đã được máy nghe lại để so với lời thoại, nhưng chưa có người nghe kiểm tra hết. Thi thật còn có giọng Úc và New Zealand.
- Chỗ nào chưa thu sẵn, gồm phần lớn câu mẫu Speaking, thì dùng giọng đọc của thiết bị.
- Đề nghe là đề rút gọn: đủ 40 câu nhưng chỉ có 11 đến 13 phút lời thoại, bài thi thật khoảng 30 phút. Đề đọc dài khoảng 2.000 từ nên cũng hơi ngắn.
- Câu ví dụ từ vựng được lọc bằng máy rồi đọc lại nhiều lượt. Vẫn có thể còn câu dùng từ theo nghĩa khác với nghĩa đang học.

## Dữ liệu của bạn nằm ở đâu

Tiến độ, bài viết, bản ghi âm đều nằm trong trình duyệt trên máy bạn và không gửi đi đâu. Vì thế xóa dữ liệu trình duyệt là mất. Thỉnh thoảng hãy vào **Cài đặt → Xuất file sao lưu**. File đó mang sang máy khác nhập vào được, kể cả file xuất từ phiên bản 1. Bản ghi âm không nằm trong file sao lưu.

Muốn học khi không có mạng thì vào **Cài đặt → Học khi mất mạng** và tải phần bạn cần.

## Chạy trên máy

Cần Node.js 24.

```bash
npm install
npm run build
npx vite preview
```

Mở địa chỉ hiện ra. Khi sửa mã thì dùng `npm run build:data` một lần rồi `npm run dev:web`.

Kiểm tra trước khi gửi thay đổi:

```bash
npm run typecheck && npm run lint
npm run build:data && npm test
npm run build && npm run test:e2e
```

## Học liệu được tổ chức thế nào

Học liệu nằm trong `content/`. Phần mới soạn ở `content/learn/` là file chữ thuần, mở ra sửa trực tiếp được. `scripts/build-data.ts` kiểm tra rồi chuyển tất cả thành các file nhỏ trong `public/data/`, trang nào cần mới tải. Nếu câu hỏi có đáp án không nằm trong bài, hoặc câu đúng sai thiếu giải thích, lệnh này báo lỗi.

Phần máy chủ của phiên bản 1 (đăng nhập, D1, gọi Gemini) vẫn còn trong `server/` và vẫn đòi đăng nhập. Giao diện hiện tại không dùng tới.

## Nguồn

Thứ tự tần suất từ: New General Service List 1.2 (Browne, Culligan, Phillips), CC BY-SA 4.0. Phiên âm: misaki, Apache-2.0. Giọng đọc: Kokoro-82M, Apache-2.0. Ảnh: xem [IMAGE_CREDITS.md](IMAGE_CREDITS.md).
