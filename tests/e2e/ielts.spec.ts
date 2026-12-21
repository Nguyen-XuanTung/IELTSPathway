import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium, expect, test, type Page } from "@playwright/test";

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
const settled = (page: Page) => page.waitForTimeout(900);
const data = <T>(file: string) => JSON.parse(readFileSync(`dist/client/data/${file}`, "utf8")) as T;
interface Q {
  id: string;
  n: number;
  accepted: string[];
  options?: { k: string; t?: string }[];
}
interface Group {
  type: string;
  options?: { k: string }[];
  qs: Q[];
}
/** Trả lời một nhóm câu hỏi đúng như người học thao tác: gõ, chọn danh sách hoặc bấm lựa chọn. */
async function answer(page: Page, groups: Group[], pick: (q: Q) => string | null) {
  for (const g of groups)
    for (const q of g.qs) {
      const v = pick(q);
      if (v === null) continue;
      const li = page.locator(`[id="q-${q.id}"]`);
      await li.waitFor();
      if (await li.locator("input[type=radio]").count())
        await li.locator("label", { has: page.locator(`input[value="${v}"]`) }).click();
      else if (await li.locator("select").count())
        await li.locator("select").first().selectOption(v);
      else await li.getByRole("textbox").fill(v);
    }
}

/** File WAV im lặng, đủ để trình phát chạy hết một lượt thật nhanh. */
function silence(secs: number) {
  const n = Math.round(8000 * secs);
  const b = Buffer.alloc(44 + n, 128);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write("data", 36);
  b.writeUInt32LE(n, 40);
  return b;
}

test("mở lần đầu: không đăng nhập, sáu kỹ năng bấm vào là tới", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bạn muốn luyện gì?");
  for (const [name, url] of [
    ["Listening", "/listening"],
    ["Reading", "/reading"],
    ["Writing", "/writing"],
    ["Speaking", "/speaking"],
    ["Từ vựng", "/vocabulary"],
    ["Ngữ pháp", "/grammar"],
  ] as const) {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Các kỹ năng" })
      .getByRole("link", { name: new RegExp(`^${name}`) })
      .click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  }
});

test("Reading: luyện một dạng, chấm từng nhóm, xem bằng chứng, câu sai vào Sổ lỗi rồi tự ra khi làm đúng", async ({
  page,
}) => {
  const p = data<{ groups: Group[] }>("reading/rd-001.json");
  const g = p.groups.find((x) => x.type === "tfng")!;
  await page.goto("/reading/dang/tfng");
  await expect(page.getByRole("heading", { name: "Cách làm" })).toBeVisible();
  await page.goto("/reading/rd-001?dang=tfng");
  const wrong = (q: Q) => (q.accepted[0] === "TRUE" ? "FALSE" : "TRUE");
  await answer(page, [g], (q) => (q.n === g.qs[0]!.n ? wrong(q) : q.accepted[0]!));
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(
    page.getByRole("heading", { name: `Đúng ${g.qs.length - 1} trên ${g.qs.length} câu` }),
  ).toBeVisible();
  await expect(page.getByText(/band \d/i)).toHaveCount(0);
  await page
    .getByRole("button", { name: /Xem trong đoạn/ })
    .first()
    .click();
  await expect(page.locator("mark, [data-hit]").first()).toBeInViewport();
  await settled(page);
  await page.goto("/saved/so-loi");
  await expect(page.getByText("Câu làm sai (1)")).toBeVisible();

  // Làm lại đúng hết thì câu đó rời Sổ lỗi.
  await page.goto("/reading/rd-001?dang=tfng");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Làm lại từ đầu" }).click();
  await answer(page, [g], (q) => q.accepted[0]!);
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText("Những câu đã làm đều đúng.")).toBeVisible();
  await settled(page);
  await page.goto("/saved/so-loi");
  await expect(page.getByText("Chưa có lỗi nào", { exact: false })).toBeVisible();
});

test("Chấm từng nhóm mà chưa nộp cả bài thì câu sai vẫn vào Sổ lỗi, ở Reading, Listening và Ngữ pháp", async ({
  page,
}) => {
  const p = data<{ groups: Group[] }>("reading/rd-001.json");
  const g = p.groups.find((x) => x.type === "tfng")!;
  const wrong = (q: Q) => (q.accepted[0] === "TRUE" ? "FALSE" : "TRUE");
  await page.goto("/reading/rd-001");
  await answer(page, [g], (q) => (q.n === g.qs[0]!.n ? wrong(q) : q.accepted[0]!));
  await page.getByRole("button", { name: /^Chấm nhóm này/ }).nth(p.groups.indexOf(g)).click();
  await settled(page);
  await page.goto("/saved/so-loi");
  await expect(page.getByText("Câu làm sai (1)")).toBeVisible();

  // Nộp cả bài sau đó không ghi trùng câu đã ghi.
  await page.goto("/reading/rd-001");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await settled(page);
  await page.goto("/saved/so-loi");
  await expect(page.getByText("Câu làm sai (1)")).toBeVisible();

  const l = data<{ groups: Group[] }>("listening/ls-01.json");
  await page.goto("/listening/ls-01");
  const first = l.groups[0]!;
  await answer(page, [first], (q) => (q.n === first.qs[0]!.n ? "zzz" : q.accepted[0]!));
  await page.getByRole("button", { name: /^Chấm nhóm này/ }).first().click();
  await settled(page);
  await page.goto("/saved/so-loi");
  await expect(page.getByText("Câu làm sai (2)")).toBeVisible();

  const quiz = data<{ quiz: { options?: string[]; answer?: number }[] }>("grammar/gram-05.json").quiz;
  const at = quiz.findIndex((m) => m.options?.length);
  const m = quiz[at]!;
  await page.goto("/grammar/gram-05");
  await page.locator("section[aria-labelledby=quiz] ol > li").nth(at).getByRole("button", { name: m.options![(m.answer! + 1) % m.options!.length]!, exact: true }).click();
  await settled(page);
  await page.goto("/saved/so-loi");
  await expect(page.getByText("Câu làm sai (3)")).toBeVisible();
});

test("Reading: đề 40 câu nộp trắng không có band, làm đủ thì có band kèm lời dặn", async ({
  page,
}) => {
  const test1 = data<{ id: string; parts: string[] }[]>("reading/tests.json")[0]!;
  await page.goto(`/tests/reading/${test1.id}`);
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { name: "Bạn chưa trả lời câu nào" })).toBeVisible();
  await expect(page.getByText(/band \d/i)).toHaveCount(0);
  await settled(page);
  await page.goto("/tests/ket-qua");
  await expect(page.getByText("Chưa có lần làm bài nào", { exact: false })).toBeVisible();

  await page.goto(`/tests/reading/${test1.id}`);
  await page.getByRole("button", { name: "Làm lại từ đầu" }).click();
  const start = page.getByRole("button", { name: "Bắt đầu làm bài" });
  if (await start.count()) await start.click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: `Bài ${i + 1}`, exact: true }).click();
    const part = data<{ groups: Group[] }>(`reading/${test1.parts[i]}.json`);
    await answer(page, part.groups, (q) => q.accepted[0]!);
  }
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { name: "Đúng 40 trên 40 câu" })).toBeVisible();
  await expect(page.getByText("chưa được chuẩn hóa độ khó", { exact: false })).toBeVisible();
});

test("Listening: nghe thật, chấm, nghe lại đúng đoạn, thấy lời thoại", async ({ page }) => {
  const p = data<{ groups: Group[] }>("listening/ls-01.json");
  await page.goto("/listening/ls-01");
  await page.getByRole("button", { name: "Nghe cả bài" }).click();
  const seek = page.getByRole("slider", { name: "Vị trí trong bài nghe" });
  await expect
    .poll(async () => Number(await seek.inputValue()), { timeout: 15_000 })
    .toBeGreaterThan(1);
  // Khi chưa chấm, lời thoại không tự hiện ra.
  await expect(page.getByText("ends in O W", { exact: false })).toHaveCount(0);
  await answer(page, p.groups, (q) => (q.n === 3 ? "Mill" : q.accepted[0]!));
  await page.getByRole("button", { name: "Chấm cả bài" }).click();
  await expect(page.getByRole("heading", { name: "Đúng 9 trên 10 câu" })).toBeVisible();
  await page
    .locator('[id="q-ls-01-q3"]')
    .getByRole("button", { name: "Nghe lại đoạn này" })
    .click();
  await expect
    .poll(async () => page.evaluate(() => document.querySelectorAll("[data-line]").length))
    .toBeGreaterThan(10);
});

test.describe("đề nghe", () => {
  // Service worker nhận yêu cầu tải trước Playwright, nên phải tắt thì mới thay được file âm thanh.
  test.use({ serviceWorkers: "block" });
  test("Listening: đề thi phát mỗi phần đúng một lần rồi tự sang bước soát lại", async ({
    page,
  }) => {
    // Thay âm thanh dài bằng file ngắn để kiểm tra trình tự, không kiểm tra nội dung nghe.
    const short = silence(1.5);
    await page.route("**/audio/l/**", (r) => r.fulfill({ body: short, contentType: "audio/wav" }));
    await page.goto("/tests/listening/lt-01");
    await page.getByRole("button", { name: "Bắt đầu nghe" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Đọc câu hỏi" })).toBeVisible();
    for (let part = 1; part <= 4; part++) {
      await expect(page.getByText(`Part ${part}`, { exact: true }).first()).toBeVisible();
      await page.getByRole("button", { name: "Nghe luôn" }).click();
      await expect(page.getByRole("button", { name: /Dừng|Tạm dừng/ })).toHaveCount(0);
      await page
        .getByRole("button", { name: part < 4 ? "Sang phần sau" : "Soát cả bài" })
        .click({ timeout: 10_000 });
    }
    const groups = ["ls-01", "ls-02", "ls-03", "ls-04"].flatMap(
      (id) => data<{ groups: Group[] }>(`listening/${id}.json`).groups,
    );
    await answer(page, groups, (q) => q.accepted[0]!);
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByRole("heading", { name: "Đúng 40 trên 40 câu" })).toBeVisible();
  });
});

test("Writing: đề Task 1 có biểu đồ và bảng số liệu, bài tự lưu, gợi ý không bắt nhầm câu đúng", async ({
  page,
}) => {
  await page.goto("/writing/wt1-001");
  await expect(page.locator("svg[role=img], figure svg").first()).toBeVisible();
  await page.getByText("Xem số liệu chính xác").click();
  await expect(page.getByRole("table")).toBeVisible();
  const box = page.getByRole("textbox", { name: /Bài viết/ });
  await box.fill(
    "The line graph shows how electricity was generated in Germany between 2000 and 2020. Overall, coal fell while renewables rose.",
  );
  await page.getByRole("button", { name: "Tìm lỗi hay gặp" }).click();
  await expect(page.getByText(/Chưa thấy|Không thấy/)).toBeVisible();
  await settled(page);
  await page.reload();
  await expect(box).toHaveValue(/renewables rose\.$/);
  await page.goto("/writing/bai-cua-toi");
  await expect(
    page.getByText("sản lượng điện theo nguồn năng lượng", { exact: false }),
  ).toBeVisible();
});

test("Speaking: thẻ Part 2 có đồng hồ chuẩn bị, câu mẫu chỉ hiện khi cần, phản xạ chạy được", async ({
  page,
}) => {
  await page.goto("/speaking/part-1");
  await page
    .getByRole("main")
    .getByRole("link", { name: /\d+ câu$/ })
    .first()
    .click();
  await expect(page.getByRole("button", { name: "Ghi âm giọng mình" })).toBeVisible();
  // Câu trả lời tham khảo đóng sẵn, để người học tự nói trước.
  await expect(page.getByRole("button", { name: "Nghe cả câu trả lời" })).toBeHidden();
  await page.getByText("Một câu trả lời tham khảo").click();
  await expect(page.getByRole("button", { name: "Nghe cả câu trả lời" })).toBeVisible();
  const id = data<{ p2: { id: string }[] }>("speaking/index.json").p2[0]!.id;
  await page.goto(`/speaking/${id}`);
  await expect(page.getByText("You should say:")).toBeVisible();
  await page
    .getByRole("button", { name: /chuẩn bị/i })
    .first()
    .click();
  await expect(page.getByText(/Chuẩn bị: còn 5\d giây/)).toBeVisible();
  await page.goto("/speaking/phan-xa");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("Speaking: ghi âm rồi nghe lại, bản ghi còn sau khi tải lại trang", async () => {
  // Micro giả của Chromium, chỉ bật riêng cho bài này.
  const b = await chromium.launch({
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--mute-audio"],
  });
  try {
    const p = await (
      await b.newContext({ baseURL: test.info().project.use.baseURL, permissions: ["microphone"] })
    ).newPage();
    await p.goto("/speaking/sp1-01");
    await p.getByRole("button", { name: "Ghi âm giọng mình" }).click();
    await expect(p.getByRole("button", { name: /Dừng ghi \(0:01\)/ })).toBeVisible();
    await p.getByRole("button", { name: /Dừng ghi/ }).click();
    await expect(p.getByRole("button", { name: "Ghi lại" })).toBeVisible();
    await p.reload();
    await expect(p.getByRole("button", { name: "Ghi lại" })).toBeVisible();
    await expect(p.getByText(/band \d/i)).toHaveCount(0);
  } finally {
    await b.close();
  }
});

test("Speaking: không cho dùng micro thì vẫn luyện được và được chỉ cách mở quyền", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  await page.goto("/speaking/sp1-01");
  await page.getByRole("button", { name: "Ghi âm giọng mình" }).click();
  await expect(page.getByText("Bạn chưa cho phép dùng micro", { exact: false })).toBeVisible();
});

test("Từ vựng và ngữ pháp: lưu từ theo chủ đề, tra nhanh, tìm không cần gõ dấu", async ({
  page,
}) => {
  const w = data<{ id: string; w: string }[]>("vocab/education.json")[0]!;
  await page.goto(`/vocabulary/chu-de/education/${w.id}`);
  await page.getByRole("button", { name: "Lưu để ôn" }).click();
  await settled(page);
  await page.goto("/saved");
  await expect(page.getByRole("link", { name: w.w, exact: true })).toBeVisible();

  await page.goto("/grammar");
  await page.getByRole("searchbox", { name: "Tìm mục ngữ pháp" }).fill("mao tu");
  await page.getByRole("link", { name: /A, the, hay không có gì/ }).click();
  for (const h of [
    "Cách dùng",
    "Khác gì với cách nói gần giống",
    "Đúng và sai",
    "Người Việt hay sai ở đâu",
    "Thử ngay",
  ])
    await expect(page.getByRole("heading", { name: h })).toBeVisible();
});

test("sao lưu rồi khôi phục ở máy khác, gộp chứ không ghi đè", async ({ page, browser }) => {
  await page.goto("/vocabulary/get");
  await page.getByRole("button", { name: "Lưu để ôn" }).click();
  await settled(page);
  await page.goto("/settings");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Xuất file sao lưu" }).click(),
  ]);
  const path = await file.path();

  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto("/vocabulary/make");
  await p2.getByRole("button", { name: "Lưu để ôn" }).click();
  await settled(p2);
  await p2.goto("/settings");
  await p2.locator("input[type=file]").setInputFiles(path);
  await expect(p2.getByText(/Đã (khôi phục|gộp|thêm)/)).toBeVisible();
  await settled(p2);
  await p2.goto("/saved");
  await expect(p2.getByRole("link", { name: "get", exact: true })).toBeVisible();
  await expect(p2.getByRole("link", { name: "make", exact: true })).toBeVisible();
  await other.close();
});

test("mất mạng: trang đã mở và gói đã tải vẫn dùng được, kể cả âm thanh", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout: 30_000,
  });
  await page.goto("/settings");
  await page
    .locator("li", { hasText: "Listening" })
    .getByRole("button", { name: /Tải về/ })
    .click();
  await expect(
    page.locator("li", { hasText: "Listening" }).getByText("Đã tải", { exact: false }),
  ).toBeVisible({ timeout: 60_000 });
  await page.goto("/grammar/gram-05");
  await expect(page.getByRole("heading", { name: "Cách dùng" })).toBeVisible();
  await context.setOffline(true);
  // Trình duyệt tự ghi lỗi mạng ra console khi ngắt mạng, đó không phải lỗi của ứng dụng.
  await page.goto("/grammar/gram-05");
  await expect(page.getByRole("heading", { name: "Cách dùng" })).toBeVisible();
  await page.goto("/listening/ls-04");
  await page.getByRole("button", { name: "Nghe cả bài" }).click();
  await expect
    .poll(async () => Number(await page.getByRole("slider").inputValue()), { timeout: 15_000 })
    .toBeGreaterThan(1);
  await page.goto("/reading/rd-050");
  await expect(page.getByRole("alert")).toBeVisible();
  await context.setOffline(false);
  for (let i = errors.length - 1; i >= 0; i--)
    if (/ERR_INTERNET_DISCONNECTED|Failed to load resource|Failed to fetch/.test(errors[i]!))
      errors.splice(i, 1);
});

test("đường dẫn của bản cũ vẫn tới đúng chỗ", async ({ page }) => {
  for (const [from, to] of [
    ["/today", "/"],
    ["/learn/running-late", "/explore/tinh-huong/running-late"],
    ["/reading/workspace/rd-001", "/reading/rd-001"],
    ["/writing/workspace/task-1/wt1-001", "/writing/wt1-001"],
    ["/mock-tests", "/tests"],
    ["/discover/phrases", "/vocabulary/cum-tu"],
    ["/flashcards", "/review"],
    ["/errors", "/saved/so-loi"],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(new RegExp(`${to}$`));
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Không có trang này");
  }
});

const PAGES = [
  "/",
  "/listening",
  "/listening/ls-02",
  "/reading",
  "/reading/dang/tfng",
  "/reading/rd-001",
  "/writing",
  "/writing/wt1-001",
  "/writing/wt2-001",
  "/speaking",
  "/speaking/part-1",
  "/speaking/part-2",
  "/writing/y-tuong",
  "/vocabulary/cum-tu",
  "/topics",
  "/vocabulary",
  "/vocabulary/get",
  "/vocabulary/chu-de/education",
  "/grammar",
  "/grammar/gram-05",
  "/grammar/gram-09",
  "/speaking/mo-rong",
  "/speaking/cach-noi",
  "/writing/lap-luan",
  "/writing/wt2-161",
  "/tests",
  "/tests/dinh-dang",
  "/topics/education",
  "/explore",
  "/review",
  "/settings",
];
for (const width of [360, 390, 768, 1280, 1440])
  test(`không tràn ngang ở ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    for (const url of PAGES) {
      await page.goto(url);
      await expect(page.getByRole("heading").first()).toBeVisible();
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, url).toBeLessThanOrEqual(0);
    }
  });

for (const scheme of ["light", "dark"] as const)
  test(`đạt kiểm tra tiếp cận ở nền ${scheme === "light" ? "sáng" : "tối"}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.setViewportSize(phone);
    for (const url of PAGES) {
      await page.goto(url);
      await expect(page.getByRole("heading").first()).toBeVisible();
      await page.waitForTimeout(200);
      const r = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(
        r.violations.map(
          (v) =>
            `${url} ${v.id}: ${v.nodes
              .slice(0, 3)
              .map((n) => n.target.join(" "))
              .join(" | ")}`,
        ),
      ).toEqual([]);
    }
  });

test("địa chỉ gõ nhầm và trang không tải được đều có lời báo, không trắng màn hình", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  for (const path of ["/vocabulary/common-1", "/vocabulary/khong-co-tu-nay", "/writing/thu/khong-co", "/tests/reading/khong-co", "/reading/dang/khong-co"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveText("Không có nội dung này");
  }
  await page.route(/\/assets\/Grammar-.*\.js/, (route) => route.abort());
  await page.goto("/grammar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chưa tải được trang này");
  // Phần còn lại của web vẫn dùng được mà không phải tải lại.
  await page.getByRole("link", { name: "Từ vựng" }).filter({ visible: true }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Từ vựng");
  await page.unroute(/\/assets\/Grammar-.*\.js/);
  await page.goto("/grammar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ngữ pháp");
  await context.close();
});

test("Listening: máy không phát được âm thanh từ bộ nhớ thì phát thẳng từ file, không rơi xuống giọng máy", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.addInitScript(() => {
    URL.createObjectURL = () => `blob:${location.origin}/khong-phat-duoc`;
  });
  await page.goto("/listening/ls-01");
  await page.getByRole("button", { name: "Nghe cả bài" }).click();
  await expect
    .poll(async () => Number(await page.getByRole("slider").inputValue()), { timeout: 15_000 })
    .toBeGreaterThan(1);
  await expect(page.getByText("Không tải được bản ghi", { exact: false })).toHaveCount(0);
  await context.close();
});
