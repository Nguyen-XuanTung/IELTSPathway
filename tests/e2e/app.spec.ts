import { chromium, expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("IELTS Pathway 7.5 End-to-End Journeys", () => {
  test("full learning loop: Diagnostic -> Study Plan -> Grammar 10 steps -> Error Notebook -> Dashboard & Accessibility", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Hôm nay luyện gì\?/i })).toBeVisible();

    const axeDash = await new AxeBuilder({ page }).analyze();
    expect(axeDash.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);

    await page.goto("/diagnostic");
    await expect(page.getByRole("heading", { name: /Kiểm tra chẩn đoán/i })).toBeVisible();
    await page.getByLabel("increased").first().check();
    await page.locator("textarea").nth(0).fill(
      "The line graph illustrates internet usage from 2010 to 2020. Overall, fibre optic grew rapidly while DSL declined steadily.",
    );
    await page.locator("textarea").nth(1).fill(
      "Prioritising rail investment helps cities reduce traffic congestion because trains carry thousands of commuters cleanly along dedicated tracks.",
    );
    await page.getByRole("button", { name: /Hoàn thành kiểm tra đầu vào/i }).click();
    await expect(page.getByText(/Hồ sơ năng lực chẩn đoán mới nhất/i)).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: /Xem lộ trình cá nhân/i }).click();
    await expect(page.getByRole("heading", { name: /Lộ trình cá nhân 24 tuần/i })).toBeVisible();
    await expect(page.getByText(/Tuần 24/i)).toBeVisible();

    await page.goto("/grammar");
    const firstGrammar = page.locator("a[href^='/grammar/']").first();
    await expect(firstGrammar).toBeVisible();
    await firstGrammar.click();
    await expect(page.getByText(/Bản chất kiến thức/i)).toBeVisible();
    await page.getByRole("button", { name: /Tôi chưa hiểu/i }).click();
    await expect(page.getByText(/Nhìn ví dụ đơn giản trước rồi mới suy ra quy tắc/i)).toBeVisible();
    await page.getByRole("button", { name: /Giải thích lại từ đầu/i }).click();
    await expect(page.getByText(/Đi lại từ gốc kiến thức nền/i)).toBeVisible();
    await page.getByRole("button", { name: /Tại sao tôi sai\?/i }).click();
    await expect(page.getByText(/Phân tích đúng chỗ bạn vừa làm sai/i)).toBeVisible();
    await page.getByRole("button", { name: /Giải thích bằng hình ảnh/i }).click();
    await expect(page.getByText(/Sơ đồ minh họa ngữ pháp/i)).toBeVisible();
    await page.getByRole("button", { name: /Bước tiếp theo/i }).click();
    await expect(page.getByText(/Ví dụ đối chiếu đúng và sai/i)).toBeVisible();

    await page.goto("/errors");
    await expect(page.getByRole("heading", { name: /Ôn tập thông minh 10 nhóm lỗi & Sổ lỗi sai/i })).toBeVisible();
    await page.getByRole("button", { name: /Đồng bộ lỗi mới/i }).click();
  });

  test("Writing Task 1 SVG chart -> draft autosave -> Manual Gemini Ultra import -> rewrite diff & a11y", async ({
    page,
  }) => {
    await page.goto("/writing/task-1");
    const firstWorkspaceLink = page.locator("a[href^='/writing/workspace/task-1/']").first();
    await expect(firstWorkspaceLink).toBeVisible();
    await firstWorkspaceLink.click();

    await expect(page.locator("svg[role='img']").first()).toBeVisible();
    const axeWrite = await new AxeBuilder({ page }).analyze();
    expect(axeWrite.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);

    const editor = page.locator("#writing-essay-editor");
    await editor.fill(
      "The chart illustrates changes over time. Overall, there was an upward trend in renewable output across the whole period while coal declined noticeably from 2010 to 2020.",
    );

    await page.getByRole("button", { name: /Lưu phiên bản/i }).click();
    await page.getByRole("button", { name: /Dùng Gemini Ultra thủ công/i }).click();
    await page.locator("#manual-gemini-paste").fill(
      "Task Achievement: 6.5\nCoherence and Cohesion: 6.5\nLexical Resource: 6.0\nGrammatical Range and Accuracy: 6.0\nOverall: 6.5\nStrengths:\n- Có Overview tách riêng.\nTop Errors:\n- Cần bổ sung số liệu cụ thể ở thân bài.\nMinimal Fix:\nThe chart illustrates key changes from 2010 to 2020.\nUpgraded Version:\nThe chart compares marked shifts in output over the decade.",
    );
    await page.getByRole("button", { name: /Kiểm tra định dạng trước khi lưu/i }).click();
    await page.getByRole("button", { name: /Xác nhận lưu vào bài review/i }).click();
    await expect(page.getByText(/Đánh giá chi tiết bài viết/i)).toBeVisible();

    await editor.fill(
      "The line graph compares clear shifts between 2010 and 2020. Overall, renewable output rose markedly whereas coal dropped steadily across all regions.",
    );
    await page.getByRole("button", { name: /So sánh bản đầu và bản viết lại/i }).click();
    await expect(page.getByText(/Đối chiếu bản viết đầu tiên và bản hiện tại/i)).toBeVisible();
  });

  test("Reading split-screen workspace -> highlight evidence on review & a11y", async ({ page }) => {
    await page.goto("/reading");
    const firstReading = page.locator("a[href^='/reading/workspace/']").first();
    await expect(firstReading).toBeVisible();
    await firstReading.click();
    await expect(page.locator(".reading-prose")).toBeVisible();

    const axeRead = await new AxeBuilder({ page }).analyze();
    expect(axeRead.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);

    await page.getByRole("button", { name: /Nộp bài và xem bằng chứng/i }).click();
    await expect(page.getByText(/Kết quả:/i)).toBeVisible();
    const evidenceBtn = page.locator("button:has-text('Soi bằng chứng đoạn')").filter({ hasNotText: "N/A" }).first();
    await evidenceBtn.click();
    await expect(page.locator("[data-evidence-mark='true']").first()).toBeVisible();
  });

  test("Speaking Studio handles granted fake mic, mic denied, and missing SpeechRecognition without faking Pronunciation", async ({
    browser,
  }) => {
    // 1. Granted fake mic test
    const fakeMicBrowser = await chromium.launch({
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    });
    try {
      const micCtx = await fakeMicBrowser.newContext({ permissions: ["microphone"] });
      const micPage = await micCtx.newPage();
      await micPage.goto("http://127.0.0.1:3000/speaking/studio");
      await micPage.getByRole("button", { name: /Bắt đầu thu âm/i }).click();
      await micPage.waitForTimeout(700);
      await micPage.getByRole("button", { name: /Dừng thu âm/i }).click();
      await expect(micPage.getByRole("button", { name: /Nghe lại bản ghi/i })).toBeVisible();
      await micCtx.close();
    } finally {
      await fakeMicBrowser.close();
    }

    // 2. Denied mic + missing SpeechRecognition fallback test
    const context = await browser.newContext({ permissions: [] });
    const page = await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(window, "SpeechRecognition", { value: undefined });
      Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined });
      if (navigator.mediaDevices) {
        navigator.mediaDevices.getUserMedia = async () => {
          throw new DOMException("Permission denied", "NotAllowedError");
        };
      }
    });

    await page.goto("/speaking/studio");
    await page.getByRole("button", { name: /Bắt đầu thu âm/i }).click();
    await expect(page.getByText(/Không thể truy cập microphone/i)).toBeVisible();

    const transcriptBox = page.locator("textarea[id^='transcript-']");
    await transcriptBox.fill(
      "I am currently working as a software developer in Hanoi, and I enjoy solving practical problems with my team every day.",
    );
    await page.getByRole("button", { name: /Lưu câu trả lời và xem nhận xét/i }).click();
    await expect(page.getByText(/Pronunciation và Fluency thực tế phụ thuộc vào sóng âm/i)).toBeVisible();
    await expect(page.getByText(/Chưa chấm \(offline\)/i).first()).toBeVisible();

    // Speak -> Feedback -> Self-fix -> Re-speak Attempt 2 comparison loop
    await page.getByRole("button", { name: /Nói lại lần 2 để so sánh tiến bộ/i }).click();
    await transcriptBox.fill(
      "I work as a software engineer in Hanoi, because I genuinely enjoy building practical web systems with my colleagues, for instance helping clinics schedule appointments faster.",
    );
    await page.getByRole("button", { name: /Lưu câu trả lời và xem nhận xét/i }).click();
    await expect(page.getByText(/So sánh trực tiếp Lần 1 vs Lần 2/i)).toBeVisible();
    await context.close();
  });

  test("Settings no-API-key mode, backup export, and responsive viewports (375, 768, 1440) + dark mode", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(page.getByText(/Chưa cấu hình/i)).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Xuất bản sao lưu JSON/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain("ielts-pathway-backup");

    // Quick test of Smart Practice Hub (/train) and Band Booster (/band-booster) in <= 2 taps from Home
    await page.goto("/");
    await page.getByRole("link", { name: /15 phút/i }).click();
    await expect(page.getByRole("heading", { name: /Luyện đề thông minh/i })).toBeVisible();

    await page.goto("/band-booster");
    await expect(page.getByRole("heading", { name: /Band Booster từ 5.5 lên 7.5\+/i })).toBeVisible();

    // Multi-viewport mobile-first layout matrix (360px, 375px, 390px, 430px, landscape, tablet, desktop)
    for (const vp of [
      { width: 360, height: 800 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
      { width: 812, height: 375 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(overflow).toBe(false);
    }

    // Verify 4-item mobile bottom navigation, Reading pane scroll preservation, and Writing chart zoom at 360px
    await page.setViewportSize({ width: 360, height: 800 });
    const mobileNavLinks = page.locator("nav[aria-label='Điều hướng nhanh trên di động'] a");
    await expect(mobileNavLinks).toHaveCount(4);

    await page.goto("/reading/workspace/rd-001");
    await expect(page.getByRole("button", { name: /^Bài đọc$/i })).toBeVisible();
    await page.getByRole("button", { name: /Câu hỏi \(/i }).click();
    await expect(page.getByRole("button", { name: /Nộp bài và xem bằng chứng/i })).toBeVisible();

    await page.goto("/writing/workspace/task-1/wt1-001");
    await page.getByRole("button", { name: /Phóng to biểu đồ/i }).click();
    await expect(page.getByRole("dialog", { name: /Xem biểu đồ phóng to/i })).toBeVisible();
    await page.getByRole("button", { name: /Đóng hộp thoại/i }).click();
    const wt1Overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(wt1Overflow).toBe(false);

    const manifestRes = await page.request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);

    const lightBtn = page.getByRole("button", { name: /Chuyển sang giao diện sáng/i });
    if (await lightBtn.isVisible().catch(() => false)) {
      await lightBtn.click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }
    await page.getByRole("button", { name: /Chuyển sang giao diện tối/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: /Chuyển sang giao diện sáng/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("M22-M32 visual & interactive workflows: WT2 Idea Builder, Sentence Lab, Reading Drills, Speaking Visual/Stories, Pronunciation Visuals & A4 PDF preview", async ({
    page,
  }) => {
    // 1. WT1 interactive chart toolbar & 8 modes
    await page.goto("/writing/workspace/task-1/wt1-001");
    await expect(page.getByText(/8 chế độ luyện viết Task 1 từng bước/i)).toBeVisible();
    await page.getByRole("button", { name: /Viết Overview/i }).click();

    // 2. WT2 Idea Builder
    await page.goto("/writing/workspace/task-2/wt2-001");
    await expect(page.getByText(/Phân tích đề và xây dựng ý tưởng \(Idea Builder\)/i)).toBeVisible();
    await page.getByRole("button", { name: /Chèn câu tiếng Anh vào bài/i }).click();

    // 3. Sentence & Paragraph Lab + accessibility
    await page.goto("/writing/sentence-lab");
    await expect(page.getByRole("heading", { name: /Phòng luyện câu và đoạn văn/i })).toBeVisible();
    await page.locator("#sentence-lab-input").fill("Governments should subsidise clean public transit to lower emissions.");
    await page.getByRole("button", { name: /Kiểm tra và lưu bài viết lại/i }).click();
    await expect(page.getByText(/Mức 1: Câu yếu/i)).toBeVisible();
    const axeLab = await new AxeBuilder({ page }).analyze();
    expect(axeLab.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);

    // 4. Reading foundational skill drills & paraphrase highlights
    await page.goto("/reading");
    await page.getByRole("tab", { name: /Kỹ năng đọc hiểu nền tảng/i }).click();
    await expect(page.getByRole("button", { name: /Kiểm tra câu 1/i })).toBeVisible();

    // 5. Speaking Story Builder, Visual Speaking, Masterclass & Pronunciation diagrams
    await page.goto("/speaking/studio");
    await page.getByRole("tab", { name: /Kho câu chuyện cá nhân/i }).click();
    await expect(page.getByText(/Thêm trải nghiệm thật để tái sử dụng cho Part 2/i)).toBeVisible();
    await page.getByRole("tab", { name: /Phản xạ qua hình ảnh/i }).click();
    await expect(page.getByText(/không phải dạng đề mô tả tranh trong kỳ thi IELTS chính thức/i)).toBeVisible();
    await page.getByRole("tab", { name: /11 kỹ năng Speaking cốt lõi/i }).click();
    await expect(page.getByText(/Trả lời thẳng câu hỏi rồi mới mở rộng/i)).toBeVisible();

    await page.goto("/speaking/pronunciation");
    await expect(page.getByText(/Sơ đồ khẩu hình và ngữ điệu/i)).toBeVisible();

    // 6. Practice Bank A4 PDF preview
    await page.goto("/practice");
    await page.getByRole("button", { name: /Tạo phiếu bài tập in A4/i }).click();
    await page.getByRole("button", { name: /Xem trước bản in/i }).click();
    await expect(page.locator("iframe[title='Xem trước phiếu bài tập A4']")).toBeVisible();
  });

  test("Final release journeys: Daily English section on Home, Unseen 40Q Reading Assessment & Readiness Dashboard", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Hôm nay luyện gì\?/i })).toBeVisible();
    await page.locator("details summary", { hasText: /Nhập điểm Listening tự học/i }).click();
    await expect(page.getByText(/Chủ đề hôm nay:/i)).toBeVisible();

    await page.goto("/mock-tests");
    await expect(page.getByText(/Kiểm tra Reading thực lực/i)).toBeVisible();
    await page.getByRole("link", { name: /Làm bài Reading đánh giá độc lập/i }).click();
    await expect(page.getByText(/Passage 3:/i)).toBeVisible();
    await expect(page.locator(".reading-prose")).toBeVisible();

    await page.goto("/analytics");
    await expect(page.getByText(/Đánh giá mức sẵn sàng thi IELTS \(Readiness\)/i)).toBeVisible();
    await expect(page.getByText(/Hoàn thành 24 tuần học trên phần mềm không bảo đảm tự động đạt Band 7.5/i)).toBeVisible();
  });
});
