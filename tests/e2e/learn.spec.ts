import { expect, test, type Page } from "@playwright/test";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => {
  expect(errors, "không có lỗi trong console").toEqual([]);
});

const phone = { width: 390, height: 800 };
/** Dữ liệu được ghi gộp sau một nhịp ngắn, nên đợi tới khi trang báo đã lưu xong. */
const settled = (page: Page) => page.waitForTimeout(900);

test("kho tình huống: nghe, tra từ, lưu cụm, học xong một bài, tải lại vẫn còn tiến độ", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("/explore/tinh-huong");
  await page.getByRole("link", { name: /Trễ hẹn vì kẹt xe/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Trễ hẹn vì kẹt xe" })).toBeVisible();

  // Nghe: thời gian thật sự chạy, không chỉ đổi biểu tượng nút.
  await page.getByRole("button", { name: "Nghe cả bài" }).click();
  const seek = page.getByRole("slider", { name: "Vị trí trong bài nghe" });
  await expect.poll(async () => Number(await seek.inputValue()), { timeout: 15_000 }).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Dừng", exact: true }).first().click();

  // Lời thoại ẩn lúc đầu, mở ra rồi tra từ ngay trong câu.
  await expect(page.getByText("The traffic is terrible", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Hiện lời" }).click();
  await page.locator("[data-line] .w", { hasText: /^waiting$|^late$|^traffic$/ }).first().click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("button", { name: "Lưu để ôn" })).toBeVisible();
  // Đợi bảng trượt lên xong rồi mới đo: cả bảng phải nằm trong màn hình.
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const box = (await sheet.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(phone.width);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(phone.height);
  await sheet.getByRole("button", { name: "Lưu để ôn" }).click();
  await expect(sheet.getByText("Đã lưu để ôn")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);

  // Trả lời sai vẫn thấy lời giải và câu bằng chứng.
  const first = page.locator("#nghe fieldset").first();
  await first.getByRole("button").first().click();
  await expect(first.getByRole("status")).toBeVisible();

  await page.getByRole("button", { name: /Lưu \d cụm từ để ôn/ }).click();
  await page.getByRole("button", { name: "Học xong bài này" }).click();
  await expect(page.getByText("Bạn đã học xong bài này.")).toBeVisible();
  await settled(page);

  await page.reload();
  await expect(page.getByText("Bạn đã học xong bài này.")).toBeVisible();
  await page.goto("/explore/tinh-huong");
  await expect(page.getByRole("listitem").filter({ hasText: "Trễ hẹn vì kẹt xe" })).toContainText("Đã nghe");
});

test("học dở giữa chừng thì lần sau mở đúng phần đang học", async ({ page }) => {
  await page.goto("/explore/tinh-huong/running-late");
  await page.locator("#mau-cau").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById("mau-cau")!.scrollIntoView());
  await expect(page.locator('nav a[href="#mau-cau"]')).toHaveAttribute("aria-current", "true");
  await settled(page);
  await page.goto("/");
  await page.getByRole("link", { name: /Trễ hẹn vì kẹt xe/ }).click();
  await expect(page).toHaveURL(/running-late#mau-cau$/);
  await expect(page.locator("#mau-cau")).toBeInViewport();
});

test("bài viết tự lưu, gợi ý chỉ nêu lỗi thật", async ({ page }) => {
  await page.goto("/explore/tinh-huong/running-late");
  const box = page.getByLabel("Viết câu chuyện của bạn bằng tiếng Anh");
  await box.fill("Yesterday I was late because the bus broke down. My friend was very kind about it.");
  await page.getByRole("button", { name: "Tìm lỗi hay gặp" }).click();
  await expect(page.locator("#cua-ban").getByRole("status")).toContainText(/Chưa thấy|Không thấy/);
  await box.fill("I am agree with my friend.");
  await page.getByRole("button", { name: "Tìm lỗi hay gặp" }).click();
  await expect(page.locator("#cua-ban")).toContainText("I agree");
  await settled(page);
  await page.reload();
  await expect(box).toHaveValue("I am agree with my friend.");
});

test("ôn tập hỏi lại mục đã lưu và ghi lịch từ câu trả lời", async ({ page }) => {
  await page.goto("/vocabulary/achieve");
  await page.getByRole("button", { name: "Lưu để ôn" }).click();
  await settled(page);
  await page.goto("/review");
  await page.getByRole("link", { name: /Ôn 1 mục/ }).click();
  await expect(page.getByRole("heading", { name: "Từ này nghĩa là gì?" })).toBeVisible();
  // Từ đơn thì đáp án sai cũng phải viết theo lối giải nghĩa từ, không phải nghĩa của một cụm.
  await expect(page.getByRole("button", { name: /quên mang theo|đổi ý vào phút cuối|nói chuyện với người lạ/ })).toHaveCount(0);
  await page.getByRole("button", { name: /đạt được/ }).click();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByRole("heading", { name: "Xong lượt này" })).toBeVisible();
  await settled(page);
  await page.goto("/review");
  await expect(page.getByText("Hôm nay không còn gì đến hạn", { exact: false })).toBeVisible();
});
