import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createAppDatabase,
  createEphemeralContentFtsDb,
  type DbAdapter,
} from "../../server/db/adapter.js";
import {
  exportUserBackup,
  importUserBackup,
  openAppDatabase,
  runMigrations,
} from "../../server/db/sqlite.js";
import { ContentRepository } from "../../server/db/contentRepository.js";
import { createApiApp } from "../../server/app.js";
import { hashPassword } from "../../server/auth/authService.js";

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function safeRmDir(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch {
    // Native @libsql/client file handles on Windows can linger until worker exit
  }
}

function extractCookiePair(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  return setCookieHeader.split(";")[0] ?? "";
}

describe("Cloud Database Adapter (@libsql/client), Migrations & Single-User Auth", () => {
  const cleanups: (() => Promise<void> | void)[] = [];

  afterEach(async () => {
    while (cleanups.length) {
      await cleanups.pop()?.();
    }
  });

  it("verifies @libsql/client compatibility: migrations, idempotency, UPSERT, transactions, rollback, foreign keys, backup/restore, and ephemeral FTS5", async () => {
    const dir = makeTempDir("ielts-libsql-");
    const libsqlFile = path.join(dir, "cloud-sim.db");
    const dbUrl = `file:${libsqlFile.replace(/\\/g, "/")}`;

    const db: DbAdapter = await createAppDatabase({
      mode: "turso",
      tursoUrl: dbUrl,
    });
    cleanups.push(async () => {
      await db.close();
      safeRmDir(dir);
    });

    expect(db.mode).toBe("turso_cloud");

    // 1. Migrations apply cleanly
    const mig1 = await runMigrations(db);
    expect(mig1.appliedVersions).toEqual([1, 2]);

    // Insert user data & test idempotent re-run of migrations does NOT wipe or reset it
    await db.execute(
      "UPDATE learner_profile SET display_name = ?, manual_listening_band = ? WHERE id = 'default'",
      ["Tung Cloud Learner", 7.0],
    );
    const mig2 = await runMigrations(db);
    expect(mig2.appliedVersions).toEqual([]);
    const profileAfter = await db.queryOne<{ display_name: string; manual_listening_band: number }>(
      "SELECT display_name, manual_listening_band FROM learner_profile WHERE id = 'default'",
    );
    expect(profileAfter?.display_name).toBe("Tung Cloud Learner");
    expect(profileAfter?.manual_listening_band).toBe(7.0);

    // 2. UPSERT (INSERT OR REPLACE) & scalar subquery
    const now = new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO reading_attempts
       (id, passage_or_test_id, kind, mode, answers_json, flagged_json, highlights_json, notes_json,
        raw_score, total_questions, elapsed_seconds, submitted, created_at, updated_at)
       VALUES (?, ?, 'passage', 'study', '{}', '[]', '[]', '{}', NULL, 13, 10, 0,
         COALESCE((SELECT created_at FROM reading_attempts WHERE id = ?), ?), ?)`,
      ["ra-libsql-1", "rd-001", "ra-libsql-1", now, now],
    );
    const raRow = await db.queryOne<{ id: string; total_questions: number }>(
      "SELECT id, total_questions FROM reading_attempts WHERE id = ?",
      ["ra-libsql-1"],
    );
    expect(raRow?.total_questions).toBe(13);

    // 3. Transaction rollback test + Foreign key check
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(
          "INSERT INTO personal_notes (id, item_id, title, content, updated_at) VALUES (?, NULL, ?, ?, ?)",
          ["note-rb", "Should Rollback", "Temp", now],
        );
        throw new Error("Simulated mid-transaction failure");
      }),
    ).rejects.toThrow("Simulated mid-transaction failure");

    const rolledBack = await db.queryOne("SELECT * FROM personal_notes WHERE id = 'note-rb'");
    expect(rolledBack).toBeUndefined();

    // Verify PRAGMA foreign_keys = ON in @libsql/client
    const fkRow = await db.queryOne<{ foreign_keys: number }>("PRAGMA foreign_keys");
    expect(fkRow?.foreign_keys).toBe(1);

    // 4. Backup export from @libsql/client -> restore into another @libsql/client DB -> works identically
    const bundle = await exportUserBackup(db);
    expect(bundle.schemaVersion).toBe(2);

    const db2Url = `file:${path.join(dir, "cloud-sim-2.db").replace(/\\/g, "/")}`;
    const db2 = await createAppDatabase({ mode: "turso", tursoUrl: db2Url });
    try {
      await runMigrations(db2);
      const restored = await importUserBackup(db2, bundle);
      expect(restored.restoredRows).toBeGreaterThanOrEqual(2);
      const restoredProfile = await db2.queryOne<{ display_name: string }>(
        "SELECT display_name FROM learner_profile WHERE id = 'default'",
      );
      expect(restoredProfile?.display_name).toBe("Tung Cloud Learner");
    } finally {
      await db2.close();
    }

    // 5. Ephemeral FTS5 search stays isolated in memory without polluting cloud user DB
    const contentRepo = new ContentRepository();
    const ftsDb = createEphemeralContentFtsDb();
    const count = contentRepo.rebuildFtsIndex(ftsDb);
    expect(count).toBeGreaterThan(1000);
    const searchHits = contentRepo.searchFts(ftsDb, "environment", "all", 10);
    expect(searchHits.length).toBeGreaterThan(0);
    ftsDb.close();

    const tablesInCloud = await db.queryAll<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'content_fts'",
    );
    expect(tablesInCloud).toHaveLength(0);
  });

  it("fails closed when DB_MODE=turso is missing URL or auth token (never falls back to ephemeral local SQLite)", async () => {
    await expect(
      createAppDatabase({
        mode: "turso",
        tursoUrl: "",
        tursoAuthToken: "",
        env: { DB_MODE: "turso" },
      }),
    ).rejects.toThrow(/TURSO_DATABASE_URL/);

    await expect(
      createAppDatabase({
        mode: "turso",
        tursoUrl: "libsql://example-db-org.turso.io",
        tursoAuthToken: "",
        env: { DB_MODE: "turso" },
      }),
    ).rejects.toThrow(/TURSO_AUTH_TOKEN/);
  });

  it("enforces fail-closed auth, rate limiting, HttpOnly/Secure cookies, CSRF validation, logout revocation, and cloud Gemini key isolation", async () => {
    const dir = makeTempDir("ielts-auth-");
    const dbPath = path.join(dir, "auth-test.db");
    const db = await openAppDatabase(dbPath);
    cleanups.push(async () => {
      await db.close();
      safeRmDir(dir);
    });

    const contentRepo = new ContentRepository();

    // A. Fail-closed when AUTH_REQUIRED=true but secrets are missing
    const misconfiguredApp = createApiApp({
      db,
      contentRepo,
      authEnv: { NODE_ENV: "production", AUTH_REQUIRED: "true" },
    });
    const healthMin = await misconfiguredApp.request("/api/health");
    expect(healthMin.status).toBe(200);
    const healthJson = (await healthMin.json()) as Record<string, unknown>;
    expect(healthJson).toEqual({ ok: true, status: "ok", mode: "local_sqlite" });
    expect(healthJson.counts).toBeUndefined();

    const blocked503 = await misconfiguredApp.request("/api/user/profile");
    expect(blocked503.status).toBe(503);

    // B. Properly configured single-user auth
    const password = "StrongTestPassword!2026";
    const authEnv: Record<string, string | undefined> = {
      NODE_ENV: "production",
      AUTH_REQUIRED: "true",
      AUTH_USERNAME: "tung_owner",
      AUTH_PASSWORD_HASH: hashPassword(password),
      SESSION_SECRET: crypto.randomBytes(32).toString("hex"),
      DB_MODE: "local",
    };
    const app = createApiApp({ db, contentRepo, authEnv });

    // No public signup route
    expect((await app.request("/api/auth/register", { method: "POST" })).status).toBe(404);
    expect((await app.request("/api/auth/signup", { method: "POST" })).status).toBe(404);

    // Unauthenticated reads and writes are denied (401)
    expect((await app.request("/api/user/profile")).status).toBe(401);
    expect((await app.request("/api/user/backup/export")).status).toBe(401);
    expect((await app.request("/api/content/counts")).status).toBe(401);
    expect(
      (
        await app.request("/api/writing/draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ taskId: "wt1-001", taskType: "writing_task_1", mode: "study", text: "Hi" }),
        })
      ).status,
    ).toBe(401);

    // Rate limiting after 5 failed attempts from same IP
    for (let i = 0; i < 4; i++) {
      const bad = await app.request("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.99",
        },
        body: JSON.stringify({ username: "tung_owner", password: "wrong-password" }),
      });
      expect(bad.status).toBe(401);
    }
    const fifthBad = await app.request("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.99",
      },
      body: JSON.stringify({ username: "tung_owner", password: "wrong-password" }),
    });
    expect(fifthBad.status).toBe(429);
    expect(fifthBad.headers.get("retry-after")).toBeTruthy();

    // Valid login from normal IP sets HttpOnly, SameSite=Lax, Secure cookie (under https proxy header)
    const okLogin = await app.request("http://ielts.example.com/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Host: "ielts.example.com",
        Origin: "https://ielts.example.com",
        "x-forwarded-proto": "https",
        "x-forwarded-for": "198.51.100.10",
      },
      body: JSON.stringify({ username: "tung_owner", password }),
    });
    expect(okLogin.status).toBe(200);
    const setCookie = okLogin.headers.get("set-cookie");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Secure");
    const cookie = extractCookiePair(setCookie);
    const loginData = (await okLogin.json()) as { csrfToken: string; authenticated: boolean };
    expect(loginData.authenticated).toBe(true);
    expect(loginData.csrfToken).toBeTruthy();

    // Authenticated GET works
    const authedProfile = await app.request("/api/user/profile", {
      headers: { Cookie: cookie },
    });
    expect(authedProfile.status).toBe(200);
    const profJson = (await authedProfile.json()) as {
      aiStatus: { hasServerKey: boolean; liveEnabled: boolean };
    };
    expect(profJson.aiStatus.liveEnabled).toBe(false);

    // Mutating request WITHOUT X-CSRF-Token is blocked (403)
    const missingCsrf = await app.request("/api/user/notes", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "No CSRF", content: "Blocked" }),
    });
    expect(missingCsrf.status).toBe(403);

    // Mutating request with mismatched Origin is blocked (403)
    const badOrigin = await app.request("http://ielts.example.com/api/user/notes", {
      method: "POST",
      headers: {
        Host: "ielts.example.com",
        Origin: "https://evil.example.net",
        Cookie: cookie,
        "X-CSRF-Token": loginData.csrfToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title: "Evil origin", content: "Blocked" }),
    });
    expect(badOrigin.status).toBe(403);

    // Mutating request WITH valid Cookie + CSRF + Origin succeeds
    const validWrite = await app.request("http://ielts.example.com/api/user/notes", {
      method: "POST",
      headers: {
        Host: "ielts.example.com",
        Origin: "https://ielts.example.com",
        Cookie: cookie,
        "X-CSRF-Token": loginData.csrfToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title: "Cloud Note", content: "Persisted securely" }),
    });
    expect(validWrite.status).toBe(200);

    // Logout revokes session server-side
    const logoutRes = await app.request("/api/auth/logout", {
      method: "POST",
      headers: { Cookie: cookie, "X-CSRF-Token": loginData.csrfToken },
    });
    expect(logoutRes.status).toBe(200);
    expect((await app.request("/api/user/profile", { headers: { Cookie: cookie } })).status).toBe(401);

    // Expired session rejected
    const expiredLogin = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.11" },
      body: JSON.stringify({ username: "tung_owner", password }),
    });
    const expCookie = extractCookiePair(expiredLogin.headers.get("set-cookie"));
    await db.execute("UPDATE auth_sessions SET expires_at = '2020-01-01T00:00:00.000Z'");
    expect((await app.request("/api/user/profile", { headers: { Cookie: expCookie } })).status).toBe(401);
  });
});
