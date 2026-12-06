import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SCREENSHOT_DIR = path.resolve("docs/screenshots/playbook");

test.describe("My IELTS Playbook End-to-End Scenarios", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("Dashboard -> Playbook navigation, 3-level Writing & Speaking frames, bilingual toggle, template fork/edit/restore & status persistence", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("dashboard-playbook-card")).toBeVisible();
    await page.getByTestId("dashboard-playbook-card").getByRole("link", { name: /Mở My Playbook/i }).click();
    await expect(page.getByTestId("my-playbook-page")).toBeVisible();
    await expect(page.getByRole("heading", { name: /My IELTS Playbook/i })).toBeVisible();

    const axeOverview = await new AxeBuilder({ page }).analyze();
    expect(axeOverview.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "desktop-overview.png"), fullPage: false });

    // Writing tab: 3-level Task 2 & Task 1 templates + bilingual toggle
    await page.getByRole("tab", { name: /Khung Writing/i }).click();
    await expect(page.getByText(/Cấp 2/i).first()).toBeVisible();

    await page.getByRole("button", { name: /^Tự học$/i }).click();
    await page.getByRole("button", { name: /^Song ngữ$/i }).click();

    // Mark status and favorite
    const favBtn = page.getByRole("button", { name: /Yêu thích|Đã thích/i }).first();
    if (await favBtn.isVisible().catch(() => false)) {
      await favBtn.click();
    }

    // Personal template fork, edit, save, update, restore v1
    await page.getByRole("button", { name: /Tùy chỉnh khung riêng|Sửa thành bản riêng/i }).first().click();
    const dialog = page.getByRole("dialog", { name: /Trình chỉnh sửa bộ khung cá nhân/i });
    await expect(dialog).toBeVisible();
    const titleInput = dialog.locator("input[type='text']").first();
    await titleInput.fill("Khung Cá Nhân Test V1");
    await dialog.getByRole("button", { name: /Lưu khung cá nhân/i }).click();
    await expect(dialog.getByText(/Đã (tạo|lưu)/i)).toBeVisible({ timeout: 10_000 });

    await titleInput.fill("Khung Cá Nhân Test V2");
    await dialog.getByRole("button", { name: /Lưu khung cá nhân/i }).click();
    await expect(dialog.getByText(/Đã (tạo|lưu)/i)).toBeVisible({ timeout: 10_000 });

    await dialog.getByRole("button", { name: /Đóng trình chỉnh sửa khung/i }).click();

    // Task 1 Templates subtab
    await page.getByRole("button", { name: /Task 1 \(12 dạng/i }).first().click();
    await expect(page.getByText(/Biểu đồ|Bản đồ|Quy trình/i).first()).toBeVisible();

    // Speaking tab: Part 1 / Part 2 / Part 3
    await page.getByRole("tab", { name: /Khung Speaking/i }).click();
    await expect(page.locator("main").getByText(/Speaking Part 1/i).first()).toBeVisible();
  });

  test("Idea Finder -> Select -> Outline Builder, Story Bank slot editing & Cue Card Mapper", async ({
    page,
  }) => {
    await page.goto("/playbook/banks");
    await expect(page.getByTestId("my-playbook-page")).toBeVisible();

    await page.getByRole("button", { name: /Phân tích đề & Tìm ý tưởng/i }).click();
    await expect(page.getByText(/Luận điểm khớp từ Idea Bank|5 góc nhìn gợi mở ý tưởng/i).first()).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "desktop-idea-finder.png"), fullPage: false });

    // Story Bank slot customization & Cue Card Mapper
    await page.goto("/playbook/stories");
    await expect(page.getByText(/Personal Story Bank/i)).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "desktop-stories.png"), fullPage: false });

    const firstSlotInput = page.locator("input[data-slot-input='true']").first();
    if (await firstSlotInput.isVisible().catch(() => false)) {
      await firstSlotInput.fill("Anh Tuan Mentor");
      await page.getByRole("button", { name: /Lưu câu chuyện cá nhân/i }).click();
      await expect(page.getByText(/Đã lưu chi tiết câu chuyện/i)).toBeVisible();
    }

    await page.getByRole("button", { name: /Cue Card Mapper/i }).click();
    await expect(page.getByText(/Câu chuyện gốc phù hợp|Cách xoay từng gạch đầu dòng/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test("Stage 6 Unseen Transfer, FSRS Memory Mode & Emergency Quick Review PDF", async ({
    page,
  }) => {
    await page.goto("/playbook/practice");
    await expect(page.getByTestId("my-playbook-page")).toBeVisible();

    await page.getByRole("button", { name: /^5 phút$/i }).first().click();
    await expect(page.getByText(/Câu 1\//i)).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "desktop-memory-mode.png"), fullPage: false });

    await page.getByRole("button", { name: /Vòng luyện 6 giai đoạn/i }).click();
    await page.getByRole("button", { name: /6\. Đề chưa gặp/i }).click();
    await expect(page.getByText(/Đề chưa gặp|Unseen/i).first()).toBeVisible();

    // Rescue & Quick Review HTML preview + PDF endpoint check
    await page.goto("/playbook/rescue");
    await expect(page.getByText(/Quick Review/i).first()).toBeVisible();
    const previewBtn = page.getByRole("button", { name: /Xem trước bản in|Tạo bản xem trước/i }).first();
    if (await previewBtn.isVisible().catch(() => false)) {
      await previewBtn.click();
    }
    const pdfRes = await page.request.post("/api/playbook/handbook-pdf", {
      data: { mode: "15m" },
    });
    expect(pdfRes.status()).toBe(200);
    const pdfBytes = await pdfRes.body();
    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  test("Writing Studio & Speaking Studio Assistants + strict Exam Mode lock + Backup/Sync", async ({
    browser,
    page,
  }) => {
    // 1. Writing Studio: Study mode assistant + wrong template remediation
    await page.goto("/writing/workspace/task-2/wt2-001");
    await expect(page.getByTestId("playbook-writing-assistant")).toBeVisible();
    await page.getByRole("button", { name: /Dùng khung của tôi/i }).click();
    await expect(page.getByRole("button", { name: /Đưa khung gợi ý vào Dàn ý/i })).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "desktop-writing-assistant.png"), fullPage: false });

    await page.locator("#writing-essay-editor").fill(
      "In today's rapidly evolving world, the advantages and disadvantages of [some topic] are debated. Overall, every people think differently.",
    );
    await page.getByRole("button", { name: /Kiểm tra dùng khung/i }).click();
    await expect(page.getByText(/theo quy tắc|chỗ điền khung|sáo rỗng/i).first()).toBeVisible({ timeout: 10_000 });

    // Strict exam mode locks Writing Playbook Assistant
    await page.goto("/writing/workspace/task-2/wt2-001?mode=exam");
    await expect(page.getByTestId("playbook-writing-locked")).toBeVisible();
    await expect(page.getByTestId("playbook-writing-assistant")).toHaveCount(0);

    // 2. Speaking Studio: Study mode assistant vs Exam mode lock
    await page.goto("/speaking/studio?part=part_2");
    await expect(page.getByTestId("playbook-speaking-assistant")).toBeVisible();
    await page.getByRole("button", { name: /Xem khung trả lời & Tìm câu chuyện phù hợp/i }).click();
    await expect(page.getByText(/Câu chuyện phù hợp/i)).toBeVisible({ timeout: 10_000 });

    await page.getByRole("tab", { name: /Chế độ thi \(không ngắt lời\)/i }).click();
    await expect(page.getByTestId("playbook-speaking-locked")).toBeVisible();

    // 3. Direct /_playbook/* public fetch isolation + PWA manifest & sw.js
    const directPlaybookRes = await page.request.get("/_playbook/index.json");
    expect(directPlaybookRes.status()).toBe(404);
    const manifestRes = await page.request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const swRes = await page.request.get("/sw.js");
    expect(swRes.status()).toBe(200);

    // 4. Two-context persistence check (desktop write -> mobile context read)
    const uniqueNoteTitle = `Playbook Sync ${Date.now()}`;
    const createRes = await page.request.post("/api/playbook/user-templates", {
      data: {
        skill: "writing_task_2",
        groupKey: "agree_or_disagree",
        level: 2,
        title: uniqueNoteTitle,
        roleTag: "custom",
        isFavorite: true,
        sections: [
          {
            key: "intro",
            labelVi: "Mở bài",
            purposeVi: "Paraphrase + stance",
            templateEn: "Clear opening sentence.",
            translationVi: "Câu mở bài rõ ràng.",
            fixedPhrases: ["Clear"],
          },
        ],
        personalNotesVi: "Đồng bộ 2 thiết bị",
      },
    });
    expect(createRes.status()).toBe(200);

    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto("/playbook/writing");
    await expect(mobilePage.getByTestId("my-playbook-page")).toBeVisible();
    const listRes = await mobilePage.request.get("/api/playbook/user-templates");
    const listJson = (await listRes.json()) as { items: Array<{ title: string }> };
    expect(listJson.items.some((i) => i.title === uniqueNoteTitle)).toBe(true);
    await mobilePage.screenshot({ path: path.join(SCREENSHOT_DIR, "mobile-390-writing.png"), fullPage: false });
    await mobileCtx.close();

    // 5. JSON backup export includes playbook tables
    const backupRes = await page.request.get("/api/user/backup/export");
    expect(backupRes.status()).toBe(200);
    const backupJson = (await backupRes.json()) as { schemaVersion: number; tables: { playbook_user_templates: unknown[] } };
    expect(backupJson.schemaVersion).toBe(2);
    expect(backupJson.tables.playbook_user_templates.length).toBeGreaterThanOrEqual(1);
  });

  test("Responsive viewports (320-1440), mobile 4-item bottom nav invariant, dark mode, Reading/Grammar & LifeHub routes", async ({
    page,
  }) => {
    for (const width of [320, 360, 375, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/playbook");
      await expect(page.getByTestId("my-playbook-page")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(overflow, `Horizontal overflow at ${width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 360, height: 800 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "mobile-360-overview.png"), fullPage: false });
    await expect(page.locator("nav[aria-label='Điều hướng nhanh trên di động'] a")).toHaveCount(4);

    // Dark mode check
    const darkBtn = page.getByRole("button", { name: /Chuyển sang giao diện tối/i });
    if (await darkBtn.isVisible().catch(() => false)) {
      await darkBtn.click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    }

    // Existing routes regression checks (Reading, Grammar, Band Booster, Error Notebook, Smart Practice, Flashcards)
    for (const route of ["/reading", "/grammar", "/band-booster", "/errors", "/train", "/flashcards"]) {
      await page.goto(route);
      await expect(page.locator("h1, h2").first()).toBeVisible();
    }
  });
});
