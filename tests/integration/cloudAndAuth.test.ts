import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import type { SQLInputValue } from "node:sqlite";
import type {
  D1Database,
  D1DatabaseSession,
  D1ExecResult,
  D1PreparedStatement,
  D1Result,
} from "@cloudflare/workers-types";
import { afterEach, describe, expect, it } from "vitest";
import { createAppDatabase } from "../../server/db/adapter.js";
import { D1CloudAdapter } from "../../server/db/d1Adapter.js";
import { D1ContentRepository } from "../../server/db/d1ContentRepository.js";
import {
  exportUserBackup,
  importUserBackup,
  openAppDatabase,
} from "../../server/db/sqlite.js";
import { ContentRepository } from "../../server/db/contentRepository.js";
import { createApiApp } from "../../server/app.js";
import {
  hashPasswordPbkdf2,
  isCloudflareAccessConfigured,
} from "../../server/auth/authService.js";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function safeRmDir(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch {
    // ignore Windows file lock cleanup race
  }
}

function extractCookiePair(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  return setCookieHeader.split(";")[0] ?? "";
}

function createSqliteD1Mock(sqlite: InstanceType<typeof DatabaseSync>): D1Database {
  const makePrepared = (sql: string, boundArgs: SQLInputValue[] = []): D1PreparedStatement => {
    const stmt: D1PreparedStatement = {
      bind(...values: unknown[]) {
        return makePrepared(
          sql,
          values.map((v) => (v === undefined ? null : (v as SQLInputValue))),
        );
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const row = sqlite.prepare(sql).get(...boundArgs) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) return (row[colName] ?? null) as T;
        return row as T;
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const res = sqlite.prepare(sql).run(...boundArgs);
        return {
          results: [],
          success: true,
          meta: {
            duration: 0,
            changes: Number(res.changes ?? 0),
            last_row_id: Number(res.lastInsertRowid ?? 0),
            changed_db: true,
            size_after: 0,
            rows_read: 0,
            rows_written: Number(res.changes ?? 0),
          },
        };
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const rows = sqlite.prepare(sql).all(...boundArgs) as T[];
        return {
          results: rows,
          success: true,
          meta: {
            duration: 0,
            changes: 0,
            last_row_id: 0,
            changed_db: false,
            size_after: 0,
            rows_read: rows.length,
            rows_written: 0,
          },
        };
      },
      async raw<T = unknown[]>(): Promise<T[]> {
        return [] as T[];
      },
      _sql: sql,
      _args: boundArgs,
    } as D1PreparedStatement & { _sql: string; _args: SQLInputValue[] };
    return stmt;
  };

  return {
    prepare(sql: string) {
      return makePrepared(sql);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      sqlite.exec("BEGIN IMMEDIATE;");
      try {
        const out: D1Result<T>[] = [];
        for (const s of statements) {
          out.push(await s.run<T>());
        }
        sqlite.exec("COMMIT;");
        return out;
      } catch (err) {
        try {
          sqlite.exec("ROLLBACK;");
        } catch {
          // ignore
        }
        throw err;
      }
    },
    async exec(sql: string): Promise<D1ExecResult> {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession() {
      return this as unknown as D1DatabaseSession;
    },
  };
}

describe("Cloudflare D1 Adapter, Content Repository & Single-User Auth", () => {
  const cleanups: (() => Promise<void> | void)[] = [];

  afterEach(async () => {
    while (cleanups.length) {
      await cleanups.pop()?.();
    }
  });

  it("verifies D1 schema, D1CloudAdapter batch rollback, backup/restore, and D1ContentRepository indexed queries + FTS5", async () => {
    const sqlite = new DatabaseSync(":memory:");
    const d1Mock = createSqliteD1Mock(sqlite);
    cleanups.push(() => sqlite.close());

    const migrationDir = path.resolve("migrations");
    for (const file of fs.readdirSync(migrationDir).filter((f) => f.endsWith(".sql")).sort()) {
      sqlite.exec(fs.readFileSync(path.join(migrationDir, file), "utf-8"));
    }

    const db = new D1CloudAdapter(d1Mock);
    expect(db.mode).toBe("cloudflare_d1");
    expect(await db.healthCheck()).toBe(true);

    // 1. User CRUD & atomic batchExecute rollback test
    await db.execute("UPDATE learner_profile SET display_name = ?, manual_listening_band = ? WHERE id = 'default'", [
      "Tung D1 Learner",
      7.0,
    ]);
    await expect(
      db.batchExecute([
        {
          sql: "INSERT INTO personal_notes (id, item_id, title, content, updated_at) VALUES (?, NULL, ?, ?, ?)",
          params: ["note-rb", "Should Rollback", "Temp", new Date().toISOString()],
        },
        {
          sql: "INSERT INTO nonexistent_table (id) VALUES (?)",
          params: ["boom"],
        },
      ]),
    ).rejects.toThrow();

    const rolledBack = await db.queryOne("SELECT * FROM personal_notes WHERE id = 'note-rb'");
    expect(rolledBack).toBeUndefined();

    // 2. Backup export from D1 -> restore into clean D1 via atomic batchExecute
    const bundle = await exportUserBackup(db);
    expect(bundle.schemaVersion).toBe(2);

    const sqlite2 = new DatabaseSync(":memory:");
    cleanups.push(() => sqlite2.close());
    for (const file of fs.readdirSync(migrationDir).filter((f) => f.endsWith(".sql")).sort()) {
      sqlite2.exec(fs.readFileSync(path.join(migrationDir, file), "utf-8"));
    }
    const db2 = new D1CloudAdapter(createSqliteD1Mock(sqlite2));
    const restored = await importUserBackup(db2, bundle);
    expect(restored.restoredRows).toBeGreaterThanOrEqual(1);
    const restoredProfile = await db2.queryOne<{ display_name: string; manual_listening_band: number }>(
      "SELECT display_name, manual_listening_band FROM learner_profile WHERE id = 'default'",
    );
    expect(restoredProfile?.display_name).toBe("Tung D1 Learner");
    expect(restoredProfile?.manual_listening_band).toBe(7.0);

    // 3. Seed sample curriculum rows into D1 & verify D1ContentRepository fast paths
    const localRepo = new ContentRepository();
    const bank = localRepo.getBank();
    await db.execute("INSERT OR REPLACE INTO content_meta (key, value_json) VALUES (?, ?)", [
      "counts",
      JSON.stringify(localRepo.getCounts()),
    ]);
    await db.execute("INSERT OR REPLACE INTO content_meta (key, value_json) VALUES (?, ?)", [
      "summary:grammar",
      JSON.stringify(localRepo.getGrammarSummaries()),
    ]);
    const sampleVocab = bank.vocabulary.slice(0, 5);
    for (let i = 0; i < sampleVocab.length; i++) {
      const v = sampleVocab[i]!;
      await db.execute(
        `INSERT OR REPLACE INTO content_items (collection, item_id, sort_order, topic, difficulty, sub_type, extra_key, search_text, data_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          "vocabulary",
          v.id,
          i,
          v.topic,
          v.difficulty,
          v.register,
          v.word.toLowerCase(),
          `${v.word} ${v.viMeaning} ${v.collocations.join(" ")}`.toLowerCase(),
          JSON.stringify(v),
        ],
      );
      await db.execute(
        "INSERT INTO content_fts (id, skill, topic, difficulty, title, body) VALUES (?, ?, ?, ?, ?, ?)",
        [v.id, v.skill, v.topic, v.difficulty, `${v.word} - ${v.viMeaning}`, v.exampleEn],
      );
    }

    const d1Content = new D1ContentRepository(d1Mock);
    const counts = await d1Content.getCounts();
    expect(counts.grammar).toBeGreaterThan(10);
    const grammarSummaries = await d1Content.getGrammarSummaries();
    expect(grammarSummaries.length).toBeGreaterThan(10);

    const vocabPage = await d1Content.queryVocabulary({ page: 1, limit: 3 });
    expect(vocabPage.total).toBe(5);
    expect(vocabPage.items).toHaveLength(3);

    const byIds = await d1Content.getByIds("vocabulary", [sampleVocab[0]!.id, sampleVocab[2]!.id]);
    expect(byIds).toHaveLength(2);

    const ftsHits = await d1Content.search(sampleVocab[0]!.word, "all", 5);
    expect(ftsHits.length).toBeGreaterThan(0);
    expect(ftsHits[0]?.id).toBe(sampleVocab[0]!.id);
  });

  it("enforces fail-closed auth (PBKDF2), D1 rate limiting, HttpOnly/Secure cookies, CSRF validation, logout revocation, and Cloudflare Access config", async () => {
    const dir = makeTempDir("ielts-auth-");
    const dbPath = path.join(dir, "auth-test.db");
    const db = await openAppDatabase(dbPath);
    cleanups.push(async () => {
      await db.close();
      safeRmDir(dir);
    });

    const contentRepo = new ContentRepository();

    expect(isCloudflareAccessConfigured({})).toBe(false);
    expect(
      isCloudflareAccessConfigured({
        CF_ACCESS_TEAM_DOMAIN: "myteam.cloudflareaccess.com",
        CF_ACCESS_AUD: "aud-123",
        CF_ACCESS_ALLOWED_EMAIL: "owner@example.com",
      }),
    ).toBe(true);

    // A. Fail-closed when AUTH_REQUIRED=true and no auth method configured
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

    expect((await misconfiguredApp.request("/api/user/profile")).status).toBe(503);

    // B. Properly configured PBKDF2 single-user auth
    const password = "StrongTestPassword!2026";
    const passwordHash = await hashPasswordPbkdf2(password);
    const authEnv: Record<string, string | undefined> = {
      NODE_ENV: "production",
      CF_WORKER: "true",
      AUTH_REQUIRED: "true",
      AUTH_USERNAME: "tung_owner",
      AUTH_PASSWORD_HASH: passwordHash,
      SESSION_SECRET: crypto.randomBytes(32).toString("hex"),
    };
    const app = createApiApp({ db, contentRepo, authEnv });

    expect((await app.request("/api/auth/register", { method: "POST" })).status).toBe(404);
    expect((await app.request("/api/user/profile")).status).toBe(401);
    expect((await app.request("/api/content/counts")).status).toBe(401);

    // Rate limiting persisted across app instances via DB
    for (let i = 0; i < 4; i++) {
      const bad = await app.request("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.99",
        },
        body: JSON.stringify({ username: "tung_owner", password: "wrong-password" }),
      });
      expect(bad.status).toBe(401);
    }
    // New isolate/app instance sharing same DB still enforces lockout on 5th try
    const appSecondIsolate = createApiApp({ db, contentRepo, authEnv });
    const fifthBad = await appSecondIsolate.request("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.99",
      },
      body: JSON.stringify({ username: "tung_owner", password: "wrong-password" }),
    });
    expect(fifthBad.status).toBe(429);
    expect(fifthBad.headers.get("retry-after")).toBeTruthy();

    // Valid login sets HttpOnly, SameSite=Lax, Secure cookie
    const okLogin = await app.request("https://ielts.example.workers.dev/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Host: "ielts.example.workers.dev",
        Origin: "https://ielts.example.workers.dev",
        "cf-connecting-ip": "198.51.100.10",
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

    // Authenticated GET works & Gemini server key is off
    const authedProfile = await app.request("/api/user/profile", {
      headers: { Cookie: cookie },
    });
    expect(authedProfile.status).toBe(200);
    const profJson = (await authedProfile.json()) as {
      aiStatus: { hasServerKey: boolean; liveEnabled: boolean };
    };
    expect(profJson.aiStatus.hasServerKey).toBe(false);
    expect(profJson.aiStatus.liveEnabled).toBe(false);

    // POST /api/user/ai-key rejected on cloud
    const keySetAttempt = await app.request("https://ielts.example.workers.dev/api/user/ai-key", {
      method: "POST",
      headers: {
        Host: "ielts.example.workers.dev",
        Origin: "https://ielts.example.workers.dev",
        Cookie: cookie,
        "X-CSRF-Token": loginData.csrfToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ apiKey: "AIzaSyDummyKey1234567890" }),
    });
    expect(keySetAttempt.status).toBe(400);

    // CSRF and Origin enforcement
    expect(
      (
        await app.request("/api/user/notes", {
          method: "POST",
          headers: { Cookie: cookie, "Content-Type": "application/json" },
          body: JSON.stringify({ title: "No CSRF", content: "Blocked" }),
        })
      ).status,
    ).toBe(403);

    expect(
      (
        await app.request("/api/translations/index")
      ).status,
    ).toBe(401);

    expect(
      (
        await app.request("/api/playbook/index")
      ).status,
    ).toBe(401);

    expect(
      (
        await app.request("/api/discovery/index")
      ).status,
    ).toBe(401);

    expect(
      (
        await app.request("/api/discovery/annotations", {
          method: "POST",
          headers: { Cookie: cookie, "Content-Type": "application/json" },
          body: JSON.stringify({
            itemKey: "story:st-001",
            quoteText: "No CSRF",
          }),
        })
      ).status,
    ).toBe(403);

    expect(
      (
        await app.request("https://ielts.example.workers.dev/api/user/notes", {
          method: "POST",
          headers: {
            Host: "ielts.example.workers.dev",
            Origin: "https://evil.example.net",
            Cookie: cookie,
            "X-CSRF-Token": loginData.csrfToken,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title: "Evil", content: "Blocked" }),
        })
      ).status,
    ).toBe(403);

    // Valid write & logout revocation
    expect(
      (
        await app.request("https://ielts.example.workers.dev/api/user/notes", {
          method: "POST",
          headers: {
            Host: "ielts.example.workers.dev",
            Origin: "https://ielts.example.workers.dev",
            Cookie: cookie,
            "X-CSRF-Token": loginData.csrfToken,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title: "D1 Note", content: "Persisted" }),
        })
      ).status,
    ).toBe(200);

    expect(
      (
        await app.request("/api/auth/logout", {
          method: "POST",
          headers: { Cookie: cookie, "X-CSRF-Token": loginData.csrfToken },
        })
      ).status,
    ).toBe(200);
    expect((await app.request("/api/user/profile", { headers: { Cookie: cookie } })).status).toBe(401);
  });

  it("local SQLite adapter remains fully intact for offline/desktop use", async () => {
    const dir = makeTempDir("ielts-local-");
    const db = await createAppDatabase({ dbPath: path.join(dir, "local.db") });
    cleanups.push(async () => {
      await db.close();
      safeRmDir(dir);
    });
    expect(db.mode).toBe("local_sqlite");
    expect(await db.healthCheck()).toBe(true);
  });
});
