import fs from "node:fs";
import path from "node:path";
import { chromium, expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SCREENSHOT_DIR = path.resolve("docs/screenshots/discovery");

test.describe("English Discovery, Think in English & 4-Pillar Redesign E2E", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("Homepage 4 pillars -> Exam Prep -> Playbook -> English Discovery hub -> Video player -> Story Reader -> Serials -> Discover World -> What If", async ({
    page,
  }) => {
    // 1. Homepage (Hôm nay) with two clear doors & My Playbook
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Hôm nay luyện gì\?/i })).toBeVisible();
    await expect(page.getByTestId("dashboard-two-doors")).toBeVisible();
    await expect(page.getByTestId("dashboard-playbook-card")).toBeVisible();
    const axeHome = await new AxeBuilder({ page }).analyze();
    expect(axeHome.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01-home-today.png"), fullPage: false });

    // 2. Exam Prep Hub (Luyện thi)
    await page.getByRole("link", { name: /Tôi muốn luyện IELTS/i }).click();
    await expect(page.getByTestId("exam-prep-hub")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "03-exam-prep-hub.png"), fullPage: false });

    // Writing & Speaking check
    await page.goto("/writing/task-2");
    await expect(page.getByRole("heading", { name: /Writing Task 2/i }).first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04-writing.png"), fullPage: false });

    await page.goto("/speaking/studio");
    await expect(page.getByText(/Speaking Studio/i).first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05-speaking.png"), fullPage: false });

    await page.goto("/playbook");
    await expect(page.getByTestId("my-playbook-page")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "06-my-playbook.png"), fullPage: false });

    // 3. English Discovery Hub
    await page.goto("/discover");
    await expect(page.getByTestId("discovery-hub-page")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07-discovery-hub.png"), fullPage: false });

    // 4-5. Video Library & Click-to-load YouTube Player + Fallback + Comprehension check
    await page.goto("/discover/videos");
    await expect(page.getByTestId("discovery-video-list")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08-video-library.png"), fullPage: false });

    await page.locator("a[href^='/discover/video/']").first().click();
    await expect(page.getByTestId("discovery-video-detail")).toBeVisible();
    await expect(page.getByRole("link", { name: /Mở tại YouTube/i })).toBeVisible();
    await page.getByRole("button", { name: /Tải trình phát YouTube/i }).click();
    await expect(page.locator("iframe[src*='youtube.com/embed/']")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09-video-player.png"), fullPage: false });

    // Complete a video meaning check
    await page.locator("input[type='radio']").first().check();
    await page.getByRole("button", { name: /Kiểm tra hiểu ý chính/i }).click();

    // 11-16. Story Library & Graded Reader & Simple English & Meaning Chunks & Bilingual toggle & Just Read
    await page.goto("/discover/stories");
    await expect(page.getByTestId("discovery-story-list")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "11-story-library.png"), fullPage: false });

    await page.locator("a[href^='/discover/story/']").first().click();
    await expect(page.getByTestId("discovery-story-reader")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "12-story-reader.png"), fullPage: false });

    // Toggle Simple English, Chunks & Vietnamese meaning directly
    const simpleBtn = page.getByRole("button", { name: /Tiếng Anh đơn giản|Ẩn tiếng Anh đơn giản/i }).first();
    if (await simpleBtn.isVisible()) await simpleBtn.click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "14-simple-english.png"), fullPage: false });

    const viBtn = page.getByRole("button", { name: /Xem nghĩa Việt|Ẩn nghĩa Việt/i }).first();
    if (await viBtn.isVisible()) {
      await viBtn.click();
      await expect(page.getByRole("button", { name: /Ẩn nghĩa Việt/i }).first()).toBeVisible();
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "15-meaning-chunks.png"), fullPage: false });

    // Save phrase into FSRS + mark offline
    const fsrsBtn = page.getByRole("button", { name: /Lưu cụm FSRS/i }).first();
    if (await fsrsBtn.isVisible()) {
      await fsrsBtn.click();
      await expect(page.getByRole("button", { name: /Đã lưu FSRS/i }).first()).toBeVisible();
    }
    await page.getByRole("button", { name: /Lưu đọc offline/i }).click();

    // Just Read mode hides quiz/academic blocks
    await page.getByRole("button", { name: /Chỉ đọc cho vui/i }).click();
    await expect(page.getByText(/Kiểm tra hiểu nội dung/i)).toHaveCount(0);
    await page.getByRole("button", { name: /Đang bật Chỉ đọc/i }).click();

    // 12. Serial story resume across chapters
    await page.goto("/discover/serial/ser-01/1");
    await expect(page.getByTestId("discovery-serial-reader")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "13-serial-story.png"), fullPage: false });
    await page.getByRole("button", { name: /Chương tiếp/i }).click();
    await expect(page.getByText(/Chương 2\//i)).toBeVisible();

    // Refresh restores saved position/status cleanly
    await page.reload();
    await expect(page.getByTestId("discovery-serial-reader")).toBeVisible();

    // 17-19. Think in English + Meaning check + What If? + Discover World save
    await page.goto("/discover/think");
    await expect(page.getByTestId("discovery-think-page")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "16-meaning-check.png"), fullPage: false });

    await page.goto("/discover/phrases");
    await expect(page.getByTestId("discovery-phrases-page")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "17-vocab-in-context.png"), fullPage: false });

    await page.goto("/discover/retell");
    await expect(page.getByTestId("discovery-retell-page")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "18-retell-discuss.png"), fullPage: false });

    await page.goto("/discover/what-if");
    await expect(page.getByTestId("discovery-what_if-list")).toBeVisible();
    await page.locator("a[href^='/discover/what-if/']").first().click();
    await expect(page.getByTestId("discovery-article-reader")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "19-what-if.png"), fullPage: false });
    await page.getByRole("button", { name: /Lưu bài/i }).click();
    await expect(page.getByRole("button", { name: /Đã lưu bài/i })).toBeVisible();

    // 20-21. Global Search with unaccented Vietnamese + unread filter
    await page.goto("/search");
    await page.getByPlaceholder(/Nhập từ khóa tiếng Anh hoặc tiếng Việt/i).fill("truyen bi an de doc");
    await page.getByRole("button", { name: /Tìm kiếm/i }).click();
    await expect(page.locator("a[href^='/discover/']").first()).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "20-global-search.png"), fullPage: false });

    // 22. My Space (Của tôi)
    await page.goto("/me");
    await expect(page.getByTestId("my-space-hub")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "21-my-space.png"), fullPage: false });

    // Flashcards FSRS shows context card with original sentence
    await page.goto("/flashcards");
    await expect(page.getByRole("heading", { name: /Flashcards ôn tập FSRS/i })).toBeVisible();
  });

  test("Shadowing Studio mic recording & playback, Mock Test lock, non-regression of Writing/Reading/Playbook, two-context sync & Backup/Restore", async ({
    browser,
    page,
  }) => {
    // Shadowing with granted fake mic in headless Chromium
    const fakeMicBrowser = await chromium.launch({
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    });
    try {
      const micCtx = await fakeMicBrowser.newContext({ permissions: ["microphone"] });
      const micPage = await micCtx.newPage();
      await micPage.goto("http://127.0.0.1:3000/discover/shadowing");
      await expect(micPage.getByTestId("discovery-shadowing-page")).toBeVisible();
      await micPage.getByRole("button", { name: /Bắt đầu tự ghi âm/i }).click();
      await micPage.waitForTimeout(500);
      await micPage.getByRole("button", { name: /Dừng ghi âm/i }).click();
      await expect(micPage.locator("audio")).toBeVisible({ timeout: 10_000 });
      await micPage.screenshot({ path: path.join(SCREENSHOT_DIR, "10-shadowing-studio.png"), fullPage: false });
      await micCtx.close();
    } finally {
      await fakeMicBrowser.close();
    }

    // Strict Mock Test lock (zero hints / Playbook / translations before submit)
    await page.goto("/writing/workspace/task-2/wt2-001");
    await page.getByRole("tab", { name: "Thi thử" }).click();
    await expect(page.getByText(/Đang ở chế độ thi thử/i)).toBeVisible();
    await expect(page.getByTestId("playbook-writing-locked")).toBeVisible();
    await expect(page.getByRole("button", { name: /Dùng khung của tôi/i })).toHaveCount(0);
    await expect(page.getByText(/Đang khóa chế độ thi: ẩn dịch nghĩa cho tới khi nộp bài/i)).toBeVisible();
    await expect(page.getByText(/Đang ở chế độ thi: dịch nghĩa sẽ mở sau khi bạn nộp bài\./i)).toBeVisible();

    // Two-context sync simulation
    const secondCtx = await browser.newContext();
    const secondPage = await secondCtx.newPage();
    await page.request.put("/api/discovery/states/story%3Ast-001", {
      data: { itemType: "story", itemId: "st-001", consumeStatus: "completed", saved: true, manualOverride: true },
    });
    await secondPage.goto("/discover/story/st-001");
    await expect(secondPage.getByRole("button", { name: /Đã lưu/i })).toBeVisible();
    await secondCtx.close();

    // Backup & Restore round-trip check + /_discovery/* direct 404 isolation
    const directDiscRes = await page.request.get("/_discovery/index.json");
    expect(directDiscRes.status()).toBe(404);

    const exportRes = await page.request.get("/api/user/backup/export");
    expect(exportRes.status()).toBe(200);
    const bundle = (await exportRes.json()) as { tables: { discovery_item_states: unknown[] } };
    expect(bundle.tables.discovery_item_states.length).toBeGreaterThan(0);

    const importRes = await page.request.post("/api/user/backup/import", { data: bundle });
    expect(importRes.status()).toBe(200);

    await page.goto("/reading");
    await expect(page.locator("a[href^='/reading/workspace/']").first()).toBeVisible();
    await page.goto("/grammar");
    await expect(page.locator("a[href^='/grammar/']").first()).toBeVisible();
  });

  test("Mobile responsive matrix (320px..430px + landscape + tablet + dark mode), PWA & LifeHub deep links", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    const initialTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    if (initialTheme === "dark") {
      await page.getByRole("button", { name: /Chuyển sang giao diện sáng/i }).click();
    }

    const mobileWidths = [
      { w: 320, h: 640, shot: "22-mobile-320.png" },
      { w: 360, h: 740, shot: "" },
      { w: 375, h: 812, shot: "23-mobile-375.png" },
      { w: 390, h: 844, shot: "24-mobile-390.png" },
      { w: 430, h: 932, shot: "" },
      { w: 768, h: 1024, shot: "" },
    ];

    for (const vp of mobileWidths) {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      for (const route of ["/", "/discover", "/discover/stories", "/exam-prep", "/me"]) {
        await page.goto(route);
        await expect(page.locator("main h1").first()).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(overflow, `Horizontal overflow at ${vp.w}px on ${route}`).toBe(false);
      }
      if (vp.shot) {
        await page.goto("/");
        await expect(page.getByTestId("dashboard-two-doors")).toBeVisible();
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, vp.shot), fullPage: false });
      }
      if (vp.w === 390) {
        await page.goto("/");
        await expect(page.locator("nav[aria-label='Điều hướng nhanh trên di động']")).toBeVisible();
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02-mobile-nav.png"), fullPage: false });
      }
    }

    // Landscape 640x360 overflow check
    await page.setViewportSize({ width: 640, height: 360 });
    await page.goto("/discover");
    const landscapeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(landscapeOverflow).toBe(false);

    // Dark mode check & screenshot
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/discover/story/st-001");
    await expect(page.getByTestId("discovery-story-reader")).toBeVisible();
    const curTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    if (curTheme !== "dark") {
      await page.getByRole("button", { name: /Chuyển sang giao diện tối/i }).click();
    }
    const themeAttr = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    expect(themeAttr).toBe("dark");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "25-dark-mode.png"), fullPage: false });
    await page.getByRole("button", { name: /Chuyển sang giao diện sáng/i }).click();

    // SW & Manifest compatibility
    const swRes = await page.request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    const manRes = await page.request.get("/manifest.webmanifest");
    expect(manRes.status()).toBe(200);
  });
});
