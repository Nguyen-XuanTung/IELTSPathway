import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const VIEWPORT_WIDTHS = [320, 360, 375, 390, 430, 768, 1440] as const;

test.describe("Bilingual Learning Engine & Error Feedback E2E", () => {
  test("Reading bilingual switching, word lookup + FSRS save, 12-point remediation & reload persistence", async ({
    page,
  }) => {
    await page.goto("/reading/workspace/rd-001");
    await expect(page.locator(".reading-prose")).toBeVisible();

    // Switch to bilingual mode and confirm Vietnamese paragraph appears & persists across reload
    await page.getByRole("button", { name: "Song ngữ" }).click();
    await expect(page.getByText(/Across secondary schools and universities/i)).toBeVisible();
    await expect(page.getByText(/Tại các trường trung học|học nhồi nhét/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await page.reload();
    await expect(page.getByRole("button", { name: "Song ngữ" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Toggle back to on_demand (Khi cần) and test clicking a word in English text + saving to FSRS
    await page.getByRole("button", { name: "Khi cần" }).click();
    await page.getByRole("button", { name: "Hỗ trợ nền tảng" }).click();

    const firstClickableWord = page
      .locator(".reading-prose button")
      .filter({ hasText: /^[A-Za-z]{4,}$/ })
      .first();
    await firstClickableWord.click();
    await expect(page.getByRole("button", { name: /Lưu vào ôn tập \(FSRS\)/i })).toBeVisible();
    await page.getByRole("button", { name: /Lưu vào ôn tập \(FSRS\)/i }).click();
    await expect(page.getByText(/Đã lưu vào ôn tập/i)).toBeVisible({ timeout: 10_000 });

    // Submit Reading passage (intentionally leave Q1 empty or pick wrong) to inspect 12-point remediation
    await page.getByRole("button", { name: /Nộp bài và xem bằng chứng/i }).click();
    await expect(page.getByText(/Kết quả:/i)).toBeVisible();
    await expect(page.getByText(/Vì sao đáp án đúng chính xác:/i).first()).toBeVisible();
    await expect(page.getByText(/Vì sao dễ chọn sai \(Bẫy đáp án nhiễu\):/i).first()).toBeVisible();
    await expect(page.getByText(/Chiến thuật từng bước:/i).first()).toBeVisible();
  });

  test("Writing Task 1 bilingual chart meanings & 7-part structured error card", async ({ page }) => {
    await page.goto("/writing/workspace/task-1/wt1-001");
    await page.getByRole("button", { name: "Song ngữ" }).click();
    await expect(page.getByText(/Giải nghĩa biểu đồ & thuật ngữ/i)).toBeVisible({
      timeout: 10_000,
    });

    const editor = page.locator("#writing-essay-editor");
    await editor.fill(
      "The line graph shows energy sources in Germany. Overall, renewables grew fast while coal dropped. The number of visitors were increased rapidly from 2000 to 2020.",
    );
    await page.getByRole("button", { name: /Nhận xét và chấm ước lượng/i }).click();

    await expect(page.getByText(/Câu bạn viết:/i).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Câu đã sửa:/i).first()).toBeVisible();
    await expect(page.getByText(/Tại sao sửa như vậy:/i).first()).toBeVisible();
    await expect(page.getByText(/Cách áp dụng sang câu khác:/i).first()).toBeVisible();
  });

  test("Speaking Part 1 instant meaning & model hidden until click + Band Booster bilingual examples", async ({
    page,
  }) => {
    await page.goto("/speaking/part-1");
    await page.getByRole("button", { name: "Khi cần" }).click();
    await expect(page.getByText(/Where is your hometown/i)).toBeVisible();

    // Model answer stays hidden until learner clicks "Xem tham khảo sau khi nói"
    const modelText = page.getByText(/Da Nang, a coastal city in central Vietnam/i);
    await expect(modelText).toBeHidden();

    const revealPromptBtn = page.getByRole("button", { name: /Xem nghĩa/i }).first();
    await revealPromptBtn.click();
    await expect(page.getByText(/Quê hương|quê/i).first()).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: /Xem tham khảo sau khi nói/i }).first().click();
    await expect(modelText).toBeVisible();

    // Band Booster bilingual before/after checks
    await page.goto("/band-booster");
    await page.getByRole("button", { name: "Song ngữ" }).click();
    await expect(
      page.getByText(/Chính phủ nên xây dựng thêm các công viên công cộng/i),
    ).toBeVisible();
  });

  test("Responsive matrix (320px to 1440px) zero overflow & Axe accessibility", async ({ page }) => {
    for (const width of VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: 844 });
      for (const route of ["/reading/workspace/rd-001", "/writing/workspace/task-1/wt1-001"]) {
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `Horizontal overflow at ${width}px on ${route}`).toBeLessThanOrEqual(2);
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/reading/workspace/rd-001");
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
  });
});
