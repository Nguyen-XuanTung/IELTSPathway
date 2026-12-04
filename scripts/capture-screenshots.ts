import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const OUT_DIR = path.resolve("docs/screenshots");
fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE = process.env.SCREENSHOT_BASE_URL ?? "http://127.0.0.1:3000";

async function run() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto(BASE, { waitUntil: "networkidle" });
  const darkBtn = page.getByRole("button", { name: /Chuyển sang giao diện tối/i });
  const lightBtn = page.getByRole("button", { name: /Chuyển sang giao diện sáng/i });
  if (await lightBtn.isVisible().catch(() => false)) {
    await lightBtn.click();
    await page.waitForTimeout(200);
  }
  await page.screenshot({ path: path.join(OUT_DIR, "dashboard-light.png"), fullPage: false });

  await darkBtn.click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT_DIR, "dashboard-dark.png"), fullPage: false });
  await lightBtn.click();

  await page.goto(`${BASE}/writing/task-1`, { waitUntil: "networkidle" });
  const wt1Href = await page.locator("a[href^='/writing/workspace/task-1/']").first().getAttribute("href");
  if (wt1Href) {
    await page.goto(`${BASE}${wt1Href}`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(OUT_DIR, "writing-task1-workspace.png") });
  }

  await page.goto(`${BASE}/writing/workspace/task-2/wt2-001`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "writing-task2-idea-builder.png") });

  await page.goto(`${BASE}/writing/sentence-lab`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "sentence-lab.png") });

  await page.goto(`${BASE}/reading`, { waitUntil: "networkidle" });
  const rdHref = await page.locator("a[href^='/reading/workspace/']").first().getAttribute("href");
  if (rdHref) {
    await page.goto(`${BASE}${rdHref}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Nộp bài và xem bằng chứng/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "reading-workspace-evidence.png") });
  }

  await page.goto(`${BASE}/grammar`, { waitUntil: "networkidle" });
  const grHref = await page.locator("a[href^='/grammar/']").first().getAttribute("href");
  if (grHref) {
    await page.goto(`${BASE}${grHref}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Giải thích bằng hình ảnh/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "grammar-mastery-lesson.png") });
  }

  await page.goto(`${BASE}/speaking/studio`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "speaking-studio.png") });

  await page.goto(`${BASE}/speaking/pronunciation`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "pronunciation-visuals.png") });

  await page.goto(`${BASE}/errors`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "smart-review.png") });

  await page.goto(`${BASE}/study-plan`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "study-plan-band-engine.png") });

  await page.goto(`${BASE}/flashcards`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "vocabulary-flashcards.png") });

  await page.goto(`${BASE}/analytics`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "readiness-analytics.png") });

  await page.goto(`${BASE}/mock-tests`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "mock-tests-unseen.png") });

  await page.goto(`${BASE}/topics`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "topic-encyclopedia.png") });

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "mobile-dashboard.png") });

  await browser.close();
  console.log(`Captured real product screenshots to ${OUT_DIR}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
