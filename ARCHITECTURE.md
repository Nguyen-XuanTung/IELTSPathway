# Kiến trúc kỹ thuật (Architecture)

Tài liệu mô tả kiến trúc hệ thống của nền tảng IELTS Pathway 7.5 hỗ trợ hai chế độ lưu trữ qua `DbAdapter`: SQLite cục bộ trên máy cá nhân và Turso Cloud (`@libsql/client`) khi triển khai trên Render Free, tách bạch domain logic, dữ liệu giáo trình, xác thực single-user và tầng AI provider.

## 1. Tổng quan công nghệ

- **Frontend**: React 19 + TypeScript (`strict: true`) + Vite + Tailwind CSS v4 + React Router v7 + Lucide React + PWA Web App Manifest.
- **Backend API & Static Host**: Hono (`@hono/node-server`) chạy trên Node 24 (`v24.14.0`), phục vụ cùng origin để đơn giản hóa cookie bảo mật.
- **Tầng cơ sở dữ liệu kép (`DbAdapter`)**:
  - `LocalSqliteAdapter`: Dùng `node:sqlite` bật `WAL` và `PRAGMA foreign_keys = ON` tại `data/ielts-pathway.db`.
  - `TursoCloudAdapter`: Dùng `@libsql/client` kết nối Turso Free cloud database khi `DB_MODE=turso` hoặc triển khai trên Render, từ chối chạy nếu thiếu cấu hình thay vì âm thầm ghi xuống đĩa tạm.
- **Chỉ mục tìm kiếm toàn văn FTS5 tách riêng**: Tạo trên RAM (`:memory:`) từ dữ liệu JSON bất biến trong `content/` mỗi lần khởi động để tìm kiếm nhanh mà không ghi dữ liệu thừa lên cloud database.
- **Audio local storage**: Ghi âm Speaking và Pronunciation được lưu hoàn toàn tại trình duyệt qua IndexedDB (`src/lib/audioStore.ts`), không tự động tải tệp âm thanh lên cloud.
- **Schema Validation**: Zod (`shared/schemas/`) dùng chung cho backend, frontend và pipeline kiểm định nội dung.

## 2. Phân tách tầng (Separation of Concerns)

```text
shared/
  schemas/          # Zod schemas cho content, user state, backup, AI contracts
  domain/           # Pure TypeScript logic (0 phu thuoc UI hay DB)
    ieltsScoring.ts     # Quy tac lam tron, Reading raw->band, Writing 2:1, Speaking 3/4 tieu chi
    fsrs.ts             # Thuat toan FSRS-4.5 (19 weights, retrievability, stability, difficulty)
    adaptivePlan.ts     # Tao va dieu chinh lo trinh 24 tuan + ke hoach hang ngay
    chartValidator.ts   # Kiem tra tinh nhat quan so lieu Task 1 (pie=100%, truc, don vi, series)
    readingValidator.ts # Kiem tra bang chung nguyen van, word limit, du 3 bai / 40 cau
    antiSlop.ts         # Quet em/en dash, emoji trang tri, noi dung giu cho, trung lap Jaccard
    writingAnalyzer.ts  # Phan tich deterministic Writing (tu, cau, L1 traps, overview)
    manualAiParser.ts   # Phan tich phan hoi dan tu Gemini Ultra thanh du lieu co cau truc
  utils/
    text.ts             # Dem tu chuan IELTS va word-level diff cho ban viet lai
content/            # Du lieu giao trinh JSON theo lo, kiem dinh doc lap truoc khi phat hanh
server/
  auth/
    authService.ts      # Xac thuc single-user scrypt, rate limit, session token va CSRF
  db/
    adapter.ts          # Giao dien DbAdapter, LocalSqliteAdapter, TursoCloudAdapter va ephemeral FTS5
    sqlite.ts           # Migration theo phien ban (idempotent) va backup export/import an toan
    contentRepository.ts# Nap va cache content bank phia server, tim kiem FTS5, phan trang
    userRepository.ts   # CRUD ho so, lo trinh, nhap bai viet, ket qua doc/noi, FSRS, so loi sai
    syncAdapter.ts      # Bao cao trang thai dong bo cloud vs du lieu cuc bo tren thiet bi
  ai/
    provider.ts         # Interface AIProvider va OfflineTutorProvider
    geminiProvider.ts   # Goi Gemini API phia server: rate limit, timeout, retry, cache, ngan sach
    promptBuilder.ts    # Dong goi ngu canh de goc + ho so loi nguoi hoc, chong suy dien bieu do
    tutorService.ts     # Dieu phoi 13 che do gia su va cham bai uoc luong
  routes/           # Hono API routes cho content, user, diagnostic, writing, reading, speaking, vocabulary, errors, mocks, tutor
src/
  styles/theme.css  # Design tokens editorial light/dark, typography tieng Viet, reduced-motion
  components/ui/    # Button, Tabs, Modal, Drawer, Timer, BandBadge, MasteryMeter, EmptyState...
  components/charts/# Render SVG xac dinh cho Line, Bar, Pie, Table, Mixed, Map, Process + xuat PNG
  components/workspaces/ # MasteryLessonRunner, ReadingSplitWorkspace, WritingWorkspace, SpeakingStudio, ManualGeminiUltraModal
  pages/            # 25+ man hinh chuc nang that, nap du lieu on-demand qua API
```

## 3. Lược đồ SQLite (`data/ielts-pathway.db`)

- `learner_profile`: Mục tiêu band, thời gian học mỗi ngày (30/60/90/120/180 phút), điểm Listening nhập thủ công, cấu hình giao diện.
- `diagnostic_attempts`: Kết quả kiểm tra đầu vào và hồ sơ năng lực chi tiết theo từng kỹ năng nhỏ (`subskill_scores`).
- `study_plans` và `daily_logs`: Lộ trình 24 tuần có khả năng tái cân bằng khi điểm yếu hoặc lỗi lặp thay đổi.
- `lesson_progress`: Lưu trạng thái từng bước trong quy trình 10 bước, tách riêng `completed` và `mastery_score` (0 đến 100).
- `writing_drafts`, `writing_revisions`, `writing_reviews`: Lưu nháp tự động, lịch sử sửa bài, so sánh bản đầu và bản viết lại, đánh giá tiêu chí.
- `reading_attempts`: Câu trả lời, danh sách câu ghim khó, highlight đoạn văn, ghi chú cá nhân, điểm thô và thời gian làm bài.
- `speaking_attempts`: Bản gỡ băng chỉnh sửa được, mã tham chiếu audio trong IndexedDB, câu hỏi nối tiếp và nhận xét.
- `fsrs_cards`: Trạng thái FSRS tách riêng nhận biết (`passive`) và vận dụng chủ động (`active`).
- `error_notebook`: Lỗi tự động thu thập từ mọi kỹ năng, đếm `recurrence_count`, gắn ngày ôn FSRS tiếp theo và trạng thái khắc phục.
- `mock_attempts` và `listening_scores`: Lưu bài thi thử từng kỹ năng hoặc mô phỏng 3 kỹ năng và điểm Listening thủ công.
- `bookmarks`, `personal_notes`, `ai_usage_log`, `ai_cache`.
- `content_fts`: Bảng ảo `FTS5` đồng bộ chỉ mục tìm kiếm cho hàng nghìn mục từ vựng, bài ngữ pháp, đề Writing, bài Reading, Speaking và Topic Encyclopedia.

## 4. Kiến trúc AI và chế độ Gemini Ultra thủ công

1. Toàn bộ hệ thống học tập, làm bài, kiểm tra Reading, phân tích lỗi Writing cơ bản, FSRS và Sổ lỗi sai hoạt động đầy đủ **không cần API key**.
2. Khi người dùng có tài khoản **Gemini Ultra** trên web nhưng không muốn cấu hình API trả phí, tính năng **Gemini Ultra thủ công** sẽ tự động gói đề bài, dữ liệu gốc của biểu đồ/bài đọc, bài làm của người học và tiêu chí IELTS vào một prompt chuẩn xác để sao chép sang Gemini, hỗ trợ xuất ảnh PNG biểu đồ Task 1, rồi dán phản hồi thô trở lại để hệ thống phân tích thành thẻ tiêu chí, bản sửa tối thiểu, bản nâng cấp và ghi vào Sổ lỗi sai mà không bắt người học tự sửa JSON.
3. Nếu người dùng chủ động nhập Gemini API key ở Settings (lưu tại `data/.secrets.json` phía server, không bao giờ gửi xuống trình duyệt), `GeminiApiProvider` áp dụng rate limit, timeout 30 giây, tối đa 2 lần thử lại có backoff, cache theo hash prompt và chặn cứng khi chi phí ước tính chạm ngân sách tháng.

## 5. Khả năng sao lưu và mở rộng đồng bộ

- Người dùng có thể xuất toàn bộ dữ liệu học tập ra một tệp JSON có kiểm định schema và khôi phục lại an toàn trong giao dịch SQLite (`BEGIN ... COMMIT`).
- `SYNC & MIGRATION`: Bảng `schema_migrations` và `auth_sessions` được khởi tạo bằng migration idempotent; dữ liệu người dùng có thể xuất JSON và khôi phục nguyên vẹn từ bản local lên bản cloud qua giao dịch cơ sở dữ liệu.
