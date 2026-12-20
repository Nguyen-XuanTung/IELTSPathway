export interface Theme {
  id: string;
  name: string;
  about: string;
}

export const THEMES: Theme[] = [
  { id: "daily", name: "Ngày thường", about: "Trễ hẹn, gọi món, gặp người quen, đồ đạc hỏng" },
  { id: "people", name: "Gia đình và bạn bè", about: "Bữa cơm nhà, từ chối khéo, xin lỗi, khác thế hệ" },
  { id: "campus", name: "Đại học và học tập", about: "Ký túc xá, làm nhóm, hỏi thầy cô, cách ghi nhớ" },
  { id: "tech", name: "Công nghệ và khoa học", about: "Điện thoại, AI, bầu trời, xe tự lái" },
  { id: "travel", name: "Đi đây đi đó", about: "Sân bay, hỏi đường, chỗ ở, lạc đường" },
  { id: "work", name: "Đi làm", about: "Phỏng vấn, gửi nhầm email, nhờ đồng nghiệp, làm từ xa" },
  { id: "health", name: "Sức khỏe và môi trường", about: "Hiệu thuốc, mất ngủ, bớt rác, thành phố nóng" },
  { id: "society", name: "Văn hóa, tiền bạc, xã hội", about: "Cà phê vỉa hè, chia tiền, giá cả, chuyện mua sắm" },
];
export const themeName = (id: string): string => THEMES.find((t) => t.id === id)?.name ?? id;
