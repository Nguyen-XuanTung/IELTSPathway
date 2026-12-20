/** Tên ngắn của chủ đề, dùng chung cho mọi kỹ năng. */
export const TOPICS: Record<string, string> = {
  education: "Giáo dục", technology: "Công nghệ", artificial_intelligence: "Trí tuệ nhân tạo", environment: "Môi trường", climate_change: "Biến đổi khí hậu",
  health: "Sức khỏe", mental_health: "Sức khỏe tinh thần", food_and_diet: "Ăn uống", sports: "Thể thao", work_and_employment: "Việc làm", business: "Kinh doanh",
  economy: "Kinh tế", money: "Tiền bạc", government: "Chính phủ", crime_and_punishment: "Tội phạm", law: "Pháp luật", transport: "Giao thông", urbanisation: "Đô thị",
  housing: "Nhà ở", population: "Dân số", family: "Gia đình", children: "Trẻ em", ageing: "Tuổi già", gender_and_equality: "Bình đẳng giới", culture: "Văn hóa",
  traditions: "Truyền thống", history: "Lịch sử", art: "Nghệ thuật", music: "Âm nhạc", books: "Sách", media: "Báo chí", advertising: "Quảng cáo", social_media: "Mạng xã hội",
  tourism: "Du lịch", globalisation: "Toàn cầu hóa", science: "Khoa học", space_exploration: "Vũ trụ", animals: "Động vật", energy: "Năng lượng", consumerism: "Tiêu dùng",
  hometown: "Quê hương", accommodation: "Chỗ ở", friends: "Bạn bè", daily_study: "Việc học hằng ngày", clothing: "Trang phục", shopping: "Mua sắm", weather: "Thời tiết",
  daily_routines: "Nếp sinh hoạt", hobbies: "Sở thích", gifts: "Quà tặng", festivals: "Lễ hội", local_commuting: "Đi lại hằng ngày",
  oceanography: "Đại dương", linguistics: "Ngôn ngữ", architecture: "Kiến trúc", paleontology: "Cổ sinh vật", psychology: "Tâm lý", botany: "Thực vật",
  acoustics: "Âm thanh", cartography: "Bản đồ", "renewable-materials": "Vật liệu mới", archaeology: "Khảo cổ", heritage_crafts: "Nghề thủ công",
  community: "Cộng đồng", libraries_and_reading: "Thư viện và việc đọc",
  linking_cohesion: "Từ nối ý", speaking_phrasal_verbs: "Cụm động từ khi nói", hedging_modality: "Nói cho bớt chắc chắn", academic_paraphrasing: "Diễn đạt lại khi viết",
};
export const topicName = (t: string): string => TOPICS[t] ?? t.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Chủ đề từ vựng được chia nhỏ hơn, gom về chủ đề chung. */
export const VOCAB_TOPIC: Record<string, string> = {
  "education-curriculum": "education", "higher-education": "education", "academic-research": "education", "assessment-exams": "education", "teaching-learning": "education",
  "educational-policy": "education", "online-learning": "education", "study-habits": "education", "animals-biodiversity": "animals", "wildlife-conservation": "animals",
  "ecosystems-habitats": "environment", "renewable-energy": "energy", "fossil-fuels-emissions": "energy", "energy-transition": "energy", fitness: "sports", leisure: "hobbies", finance: "money",
};
