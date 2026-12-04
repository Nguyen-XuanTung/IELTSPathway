import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

function requireEnv(name: string): string {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

async function main() {
  const baseUrl = requireEnv("PROD_URL").replace(/\/+$/, "");
  const username = requireEnv("PROD_USERNAME");
  const password = requireEnv("PROD_PASSWORD");
  const screenshotDir = process.env.PROD_SCREENSHOT_DIR ?? "docs/screenshots/production";
  fs.mkdirSync(screenshotDir, { recursive: true });

  const results: { name: string; ok: boolean; detail: string }[] = [];
  const record = (name: string, ok: boolean, detail: string) => {
    results.push({ name, ok, detail });
    console.log(`[${ok ? "PASS" : "FAIL"}] ${name}: ${detail}`);
    if (!ok) {
      throw new Error(`Verification failed on "${name}": ${detail}`);
    }
  };

  // 1. Health check
  const t0 = Date.now();
  const healthRes = await fetch(`${baseUrl}/api/health`);
  const healthJson = (await healthRes.json()) as Record<string, unknown>;
  record(
    "Health Check",
    healthRes.status === 200 &&
      healthJson.ok === true &&
      healthJson.mode === "cloudflare_d1" &&
      healthJson.counts === undefined,
    `HTTP ${healthRes.status} in ${Date.now() - t0}ms (mode=${String(healthJson.mode)})`,
  );

  // 2. Unauthenticated access blocked
  const unauthProfile = await fetch(`${baseUrl}/api/user/profile`);
  const unauthBackup = await fetch(`${baseUrl}/api/user/backup/export`);
  const unauthContent = await fetch(`${baseUrl}/api/content/counts`);
  record(
    "Unauthenticated Access Blocked",
    unauthProfile.status === 401 && unauthBackup.status === 401 && unauthContent.status === 401,
    `profile=${unauthProfile.status}, backup=${unauthBackup.status}, content=${unauthContent.status}`,
  );

  // 3. PWA manifest check
  const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
  const manifestJson = (await manifestRes.json()) as {
    display?: unknown;
    icons?: unknown;
  };
  record(
    "PWA Manifest",
    manifestRes.status === 200 &&
      manifestJson.display === "standalone" &&
      Array.isArray(manifestJson.icons) &&
      manifestJson.icons.length >= 2,
    `HTTP ${manifestRes.status}, display=${String(manifestJson.display)}`,
  );

  const browser = await chromium.launch({ headless: true });
  try {
    // Device 1: Desktop browser
    const ctx1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page1 = await ctx1.newPage();

    // 4. Sub-route direct load without login shows login gate cleanly
    await page1.goto(`${baseUrl}/reading`, { waitUntil: "networkidle" });
    await page1.locator("#auth-username").waitFor({ state: "visible", timeout: 15000 });
    await page1.screenshot({ path: path.join(screenshotDir, "prod-login-desktop.png") });
    record("Direct Sub-route Protected", true, "Sub-route /reading shows login screen before auth");

    // 5. Invalid login blocked
    await page1.locator("#auth-username").fill(username);
    await page1.locator("#auth-password").fill("wrong-pass-check-123");
    await page1.getByRole("button", { name: "Đăng nhập" }).click();
    await page1.getByText(/không đúng|thất bại/i).waitFor({ state: "visible", timeout: 10000 });
    record("Invalid Login Blocked", true, "Rejected invalid credentials cleanly");

    // 6. Valid login lands directly on requested route & preserves session across refresh
    await page1.locator("#auth-password").fill(password);
    await page1.getByRole("button", { name: "Đăng nhập" }).click();
    await page1.getByRole("heading", { name: /Reading Academy/i }).waitFor({ state: "visible", timeout: 15000 });
    await page1.reload({ waitUntil: "networkidle" });
    await page1.getByRole("heading", { name: /Reading Academy/i }).waitFor({ state: "visible", timeout: 15000 });
    record("Valid Login & Refresh", true, "Logged in and refreshed /reading without losing session");

    // 7. Heavy API routes & FTS5 search under Workers Free CPU limits
    const heavyPaths = [
      "/api/content/counts",
      "/api/content/search?q=environment",
      "/api/content/vocabulary?page=1&limit=20",
      "/api/content/exercises?page=1&limit=20",
      "/api/learning/practice-catalog",
      "/api/learning/daily-session",
      "/api/vocabulary/due",
    ];
    for (const p of heavyPaths) {
      const apiRes = await page1.evaluate(async (urlPath) => {
        const r = await fetch(urlPath);
        return { status: r.status, bodyLen: (await r.text()).length };
      }, p);
      if (apiRes.status !== 200 || apiRes.bodyLen < 5) {
        throw new Error(`Route ${p} returned HTTP ${apiRes.status}`);
      }
    }
    record("Workers CPU & D1 FTS5 Routes", true, `All ${heavyPaths.length} heavy routes & FTS5 search returned HTTP 200`);

    // 8. Dashboard & Settings check
    await page1.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page1.getByRole("heading", { name: /Hôm nay luyện gì/i }).waitFor({ state: "visible" });
    await page1.screenshot({ path: path.join(screenshotDir, "prod-dashboard-desktop.png") });

    await page1.goto(`${baseUrl}/settings`, { waitUntil: "networkidle" });
    const cloudNotice = await page1.getByText(/Cloudflare D1 Cloud Database/i).isVisible();
    const keyMissing = await page1.getByText(/Chưa cấu hình/i).isVisible();
    const dlPromise = page1.waitForEvent("download");
    await page1.getByRole("button", { name: /Xuất bản sao lưu JSON/i }).click();
    const dl = await dlPromise;
    const backupFile = await dl.path();
    const backupValid = backupFile ? fs.readFileSync(backupFile, "utf-8").includes("schemaVersion") : false;
    record(
      "Cloud Storage, No Gemini Key & Export Backup",
      cloudNotice && keyMissing && backupValid,
      `cloudNotice=${cloudNotice}, keyMissing=${keyMissing}, backup=${dl.suggestedFilename()}`,
    );

    // 9. Cross-device persistence check (Desktop -> Mobile 390x844)
    await page1.goto(`${baseUrl}/notes`, { waitUntil: "networkidle" });
    const marker = `prod-sync-verify-${Date.now()}`;
    await page1.getByPlaceholder("Tiêu đề ghi chú...").fill("Prod Sync Check");
    await page1.getByPlaceholder(/Ghi lại cấu trúc hay/i).fill(marker);
    await page1.getByRole("button", { name: "Lưu ghi chú" }).click();
    await page1.getByText(marker).waitFor({ state: "visible", timeout: 10000 });

    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page2 = await ctx2.newPage();
    await page2.goto(`${baseUrl}/notes`, { waitUntil: "networkidle" });
    await page2.locator("#auth-username").fill(username);
    await page2.locator("#auth-password").fill(password);
    await page2.getByRole("button", { name: "Đăng nhập" }).click();
    await page2.getByText(marker).waitFor({ state: "visible", timeout: 15000 });
    await page2.screenshot({ path: path.join(screenshotDir, "prod-mobile-notes.png") });
    record("Second Device Cloud Sync", true, "Data written on Desktop immediately visible on Mobile device after login");

    // 10. Mobile Reading layout check
    await page2.goto(`${baseUrl}/reading/workspace/rd-001`, { waitUntil: "networkidle" });
    await page2.getByRole("button", { name: /^Bài đọc$/i }).waitFor({ state: "visible" });
    await page2.screenshot({ path: path.join(screenshotDir, "prod-reading-mobile.png") });
    const mobileOverflow = Boolean(
      await page2.evaluate("document.documentElement.scrollWidth > window.innerWidth + 2"),
    );
    record("Mobile Reading & Layout", !mobileOverflow, `overflow=${mobileOverflow}`);

    // 11. Cleanup test note & logout
    await page2.goto(`${baseUrl}/notes`, { waitUntil: "networkidle" });
    const markerCard = page2.locator("div", { hasText: marker }).first();
    const deleteBtn = markerCard.getByRole("button", { name: "Xóa" }).first();
    if (await deleteBtn.isVisible().catch(() => false)) {
      await deleteBtn.click();
    }
    await page2.getByRole("button", { name: "Đăng xuất" }).click();
    await page2.locator("#auth-username").waitFor({ state: "visible", timeout: 10000 });
    record("Logout Flow", true, "Logged out cleanly and returned to login gate");

    await ctx2.close();
    await ctx1.close();
  } finally {
    await browser.close();
  }

  console.log(`\nProduction verification completed: ${results.length}/${results.length} passed.`);
}

main().catch((err) => {
  console.error("Production verification failed:", err);
  process.exit(1);
});
