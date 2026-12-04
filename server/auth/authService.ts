import crypto from "node:crypto";
import type { DbAdapter } from "../db/adapter.js";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_FAILURES = 5;

export const SESSION_COOKIE_NAME = "ielts_session";

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a, "utf8").digest();
  const hb = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function hashPassword(plainPassword: string): string {
  if (plainPassword.length < 12) {
    throw new Error("Mật khẩu phải có ít nhất 12 ký tự.");
  }
  const saltHex = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plainPassword, Buffer.from(saltHex, "hex"), KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${saltHex}$${derived.toString("hex")}`;
}

export function isValidPasswordHashFormat(storedHash: string): boolean {
  const parts = storedHash.trim().split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4] ?? "";
  const hashHex = parts[5] ?? "";
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  if (n < 1024 || r < 1 || p < 1) return false;
  return /^[0-9a-f]{32,}$/i.test(saltHex) && /^[0-9a-f]{64,}$/i.test(hashHex);
}

export function verifyPassword(plainPassword: string, storedHash: string): boolean {
  const parts = storedHash.trim().split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4] ?? "";
  const hashHex = parts[5] ?? "";
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) return false;

  const expected = Buffer.from(hashHex, "hex");
  if (expected.length === 0) return false;

  try {
    const derived = crypto.scryptSync(plainPassword, Buffer.from(saltHex, "hex"), expected.length, {
      N: n,
      r,
      p,
    });
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function isAuthRequired(env: Record<string, string | undefined> = process.env): boolean {
  if (env.AUTH_REQUIRED === "true") return true;
  if (env.AUTH_REQUIRED === "false") return false;
  return env.NODE_ENV === "production" || env.RENDER === "true";
}

export interface AuthConfig {
  username: string;
  passwordHash: string;
  sessionSecret: string;
}

export function readAuthConfig(env: Record<string, string | undefined> = process.env): AuthConfig | null {
  const username = (env.AUTH_USERNAME ?? "").trim();
  const passwordHash = (env.AUTH_PASSWORD_HASH ?? "").trim();
  const sessionSecret = (env.SESSION_SECRET ?? "").trim();

  if (username.length < 2) return null;
  if (!isValidPasswordHashFormat(passwordHash)) return null;
  if (sessionSecret.length < 32) return null;

  return { username, passwordHash, sessionSecret };
}

export interface SessionInfo {
  username: string;
  csrfToken: string;
  expiresAt: string;
}

export type LoginAttemptResult =
  | { ok: true; rawToken: string; session: SessionInfo }
  | { ok: false; code: "misconfigured" | "invalid_credentials" | "rate_limited"; retryAfterSeconds?: number };

export class AuthService {
  private failedByIp = new Map<string, number[]>();

  constructor(
    private db: DbAdapter,
    private env: Record<string, string | undefined> = process.env,
  ) {}

  isAuthRequired(): boolean {
    return isAuthRequired(this.env);
  }

  isConfigured(): boolean {
    return readAuthConfig(this.env) !== null;
  }

  private hashSessionToken(rawToken: string, sessionSecret: string): string {
    return crypto.createHash("sha256").update(`${rawToken}:${sessionSecret}`, "utf8").digest("hex");
  }

  private getRemainingRateLimitSeconds(ip: string, nowMs: number): number {
    const recent = (this.failedByIp.get(ip) ?? []).filter(
      (ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS,
    );
    if (recent.length === 0) {
      this.failedByIp.delete(ip);
      return 0;
    }
    this.failedByIp.set(ip, recent);
    if (recent.length < RATE_LIMIT_MAX_FAILURES) return 0;
    const oldest = recent[0]!;
    return Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - nowMs) / 1000));
  }

  private recordFailure(ip: string, nowMs: number): void {
    const recent = (this.failedByIp.get(ip) ?? []).filter(
      (ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS,
    );
    recent.push(nowMs);
    this.failedByIp.set(ip, recent);
  }

  async login(username: string, password: string, clientIp: string): Promise<LoginAttemptResult> {
    const cfg = readAuthConfig(this.env);
    if (!cfg) {
      return { ok: false, code: "misconfigured" };
    }

    const nowMs = Date.now();
    const retryAfter = this.getRemainingRateLimitSeconds(clientIp, nowMs);
    if (retryAfter > 0) {
      return { ok: false, code: "rate_limited", retryAfterSeconds: retryAfter };
    }

    const userMatch = timingSafeEqualStrings(username.trim(), cfg.username);
    const passMatch = verifyPassword(password, cfg.passwordHash);
    if (!userMatch || !passMatch) {
      this.recordFailure(clientIp, nowMs);
      const lockedAfter = this.getRemainingRateLimitSeconds(clientIp, nowMs);
      if (lockedAfter > 0) {
        return { ok: false, code: "rate_limited", retryAfterSeconds: lockedAfter };
      }
      return { ok: false, code: "invalid_credentials" };
    }

    this.failedByIp.delete(clientIp);
    await this.pruneExpiredSessions();

    const rawToken = crypto.randomBytes(32).toString("base64url");
    const csrfToken = crypto.randomBytes(24).toString("base64url");
    const tokenHash = this.hashSessionToken(rawToken, cfg.sessionSecret);
    const nowIso = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + SESSION_TTL_MS).toISOString();

    await this.db.execute(
      `INSERT INTO auth_sessions (token_hash, username, csrf_token, created_at, expires_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [tokenHash, cfg.username, csrfToken, nowIso, expiresAt, nowIso],
    );

    return {
      ok: true,
      rawToken,
      session: {
        username: cfg.username,
        csrfToken,
        expiresAt,
      },
    };
  }

  async validateSession(rawToken: string | undefined): Promise<SessionInfo | null> {
    if (!rawToken) return null;
    const cfg = readAuthConfig(this.env);
    if (!cfg) return null;

    const tokenHash = this.hashSessionToken(rawToken, cfg.sessionSecret);
    const row = await this.db.queryOne<{
      username: string;
      csrf_token: string;
      expires_at: string;
    }>("SELECT username, csrf_token, expires_at FROM auth_sessions WHERE token_hash = ?", [
      tokenHash,
    ]);

    if (!row) return null;

    if (Date.parse(row.expires_at) <= Date.now()) {
      await this.db.execute("DELETE FROM auth_sessions WHERE token_hash = ?", [tokenHash]);
      return null;
    }

    return {
      username: String(row.username),
      csrfToken: String(row.csrf_token),
      expiresAt: String(row.expires_at),
    };
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const cfg = readAuthConfig(this.env);
    if (!cfg) return;
    const tokenHash = this.hashSessionToken(rawToken, cfg.sessionSecret);
    await this.db.execute("DELETE FROM auth_sessions WHERE token_hash = ?", [tokenHash]);
  }

  async pruneExpiredSessions(): Promise<void> {
    await this.db.execute("DELETE FROM auth_sessions WHERE expires_at <= ?", [
      new Date().toISOString(),
    ]);
  }
}

export function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}
