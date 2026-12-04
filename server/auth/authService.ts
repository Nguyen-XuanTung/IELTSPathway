import crypto from "node:crypto";
import type { DbAdapter } from "../db/types.js";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_FAILURES = 5;

export const SESSION_COOKIE_NAME = "ielts_session";

interface JwkPublicKey {
  kid?: string;
  kty: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

const jwksCache = new Map<string, { fetchedAt: number; keys: JwkPublicKey[] }>();
const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;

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

export async function hashPasswordPbkdf2(
  plainPassword: string,
  iterations = 100_000,
): Promise<string> {
  if (plainPassword.length < 12) {
    throw new Error("Mật khẩu phải có ít nhất 12 ký tự.");
  }
  const salt = crypto.randomBytes(16);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(plainPassword),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256,
  );
  return `pbkdf2$${iterations}$${salt.toString("hex")}$${Buffer.from(bits).toString("hex")}`;
}

export function isValidPasswordHashFormat(storedHash: string): boolean {
  const parts = storedHash.trim().split("$");
  if (parts[0] === "pbkdf2" && parts.length === 4) {
    const iter = Number(parts[1]);
    return (
      Number.isInteger(iter) &&
      iter >= 10000 &&
      /^[0-9a-f]{32,}$/i.test(parts[2] ?? "") &&
      /^[0-9a-f]{64,}$/i.test(parts[3] ?? "")
    );
  }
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

async function verifyPbkdf2Password(plainPassword: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.trim().split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2] ?? "";
  const hashHex = parts[3] ?? "";
  if (!Number.isInteger(iterations) || iterations < 10000) return false;
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) return false;
  const expected = Buffer.from(hashHex, "hex");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(plainPassword),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(saltHex, "hex"), iterations },
    key,
    expected.length * 8,
  );
  return crypto.timingSafeEqual(Buffer.from(bits), expected);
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

export async function verifyPasswordAsync(
  plainPassword: string,
  storedHash: string,
): Promise<boolean> {
  if (storedHash.trim().startsWith("pbkdf2$")) {
    return verifyPbkdf2Password(plainPassword, storedHash);
  }
  return verifyPassword(plainPassword, storedHash);
}

export function isAuthRequired(env: Record<string, string | undefined> = process.env): boolean {
  if (env.AUTH_REQUIRED === "true") return true;
  if (env.AUTH_REQUIRED === "false") return false;
  return env.NODE_ENV === "production" || env.CF_WORKER === "true";
}

export interface AuthConfig {
  username: string;
  passwordHash: string;
  sessionSecret: string;
}

export function readAuthConfig(
  env: Record<string, string | undefined> = process.env,
): AuthConfig | null {
  const username = (env.AUTH_USERNAME ?? "").trim();
  const passwordHash = (env.AUTH_PASSWORD_HASH ?? "").trim();
  const sessionSecret = (env.SESSION_SECRET ?? "").trim();

  if (username.length < 2) return null;
  if (!isValidPasswordHashFormat(passwordHash)) return null;
  if (sessionSecret.length < 32) return null;

  return { username, passwordHash, sessionSecret };
}

export interface CloudflareAccessConfig {
  teamDomain: string;
  aud: string;
  allowedEmail: string;
}

export function readCloudflareAccessConfig(
  env: Record<string, string | undefined> = process.env,
): CloudflareAccessConfig | null {
  const teamDomain = (env.CF_ACCESS_TEAM_DOMAIN ?? "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  const aud = (env.CF_ACCESS_AUD ?? "").trim();
  const allowedEmail = (env.CF_ACCESS_ALLOWED_EMAIL ?? "").trim().toLowerCase();

  if (!teamDomain || !aud || !allowedEmail || !allowedEmail.includes("@")) {
    return null;
  }
  return { teamDomain, aud, allowedEmail };
}

export function isCloudflareAccessConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return readCloudflareAccessConfig(env) !== null;
}

function decodeBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  return Uint8Array.from(Buffer.from(full, "base64"));
}

async function getAccessJwks(teamDomain: string): Promise<JwkPublicKey[]> {
  const now = Date.now();
  const cached = jwksCache.get(teamDomain);
  if (cached && now - cached.fetchedAt < JWKS_CACHE_TTL_MS) {
    return cached.keys;
  }
  const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Không thể tải Cloudflare Access JWKS (${res.status}).`);
  }
  const data = (await res.json()) as { keys?: JwkPublicKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache.set(teamDomain, { fetchedAt: now, keys });
  return keys;
}

export async function verifyCloudflareAccessJwt(
  jwtToken: string | undefined,
  env: Record<string, string | undefined> = process.env,
): Promise<SessionInfo | null> {
  if (!jwtToken) return null;
  const cfg = readCloudflareAccessConfig(env);
  if (!cfg) return null;

  const segments = jwtToken.trim().split(".");
  if (segments.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = segments as [string, string, string];

  let header: { kid?: string; alg?: string };
  let payload: { aud?: unknown; exp?: unknown; email?: unknown; iat?: unknown; iss?: unknown };
  try {
    header = JSON.parse(new TextDecoder().decode(decodeBase64Url(headerB64)));
    payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(payloadB64)));
  } catch {
    return null;
  }

  if (header.alg !== "RS256") return null;

  const audList = Array.isArray(payload.aud)
    ? payload.aud
    : typeof payload.aud === "string"
      ? [payload.aud]
      : [];
  if (!audList.includes(cfg.aud)) return null;

  const expSeconds = Number(payload.exp ?? 0);
  if (!Number.isFinite(expSeconds) || expSeconds * 1000 <= Date.now()) return null;

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!email || !timingSafeEqualStrings(email, cfg.allowedEmail)) return null;

  try {
    const keys = await getAccessJwks(cfg.teamDomain);
    const matching = header.kid ? keys.filter((k) => k.kid === header.kid) : keys;
    const candidates = matching.length > 0 ? matching : keys;
    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const signature = decodeBase64Url(sigB64);

    let verified = false;
    for (const jwk of candidates) {
      if (jwk.kty !== "RSA" || !jwk.n || !jwk.e) continue;
      const key = await crypto.subtle.importKey(
        "jwk",
        jwk as JsonWebKey,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
      if (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signingInput)) {
        verified = true;
        break;
      }
    }
    if (!verified) return null;

    const secretSeed = (env.SESSION_SECRET ?? cfg.aud).trim();
    const csrfToken = crypto
      .createHmac("sha256", secretSeed)
      .update(`${email}:${String(payload.iat ?? expSeconds)}:${cfg.aud}`)
      .digest("base64url");

    return {
      username: email,
      csrfToken,
      expiresAt: new Date(expSeconds * 1000).toISOString(),
    };
  } catch {
    return null;
  }
}

export interface SessionInfo {
  username: string;
  csrfToken: string;
  expiresAt: string;
}

export type LoginAttemptResult =
  | { ok: true; rawToken: string; session: SessionInfo }
  | {
      ok: false;
      code: "misconfigured" | "invalid_credentials" | "rate_limited";
      retryAfterSeconds?: number;
    };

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
    return readAuthConfig(this.env) !== null || isCloudflareAccessConfigured(this.env);
  }

  hasPasswordAuth(): boolean {
    return readAuthConfig(this.env) !== null;
  }

  hasCloudflareAccess(): boolean {
    return isCloudflareAccessConfigured(this.env);
  }

  private hashSessionToken(rawToken: string, sessionSecret: string): string {
    return crypto.createHash("sha256").update(`${rawToken}:${sessionSecret}`, "utf8").digest("hex");
  }

  private computeRemainingLockSeconds(failures: number[], nowMs: number): number {
    const recent = failures.filter((ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS);
    if (recent.length < RATE_LIMIT_MAX_FAILURES) return 0;
    const oldest = recent[0]!;
    return Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - nowMs) / 1000));
  }

  private async readFailures(ip: string, nowMs: number): Promise<number[]> {
    try {
      const row = await this.db.queryOne<{ failures_json: string }>(
        "SELECT failures_json FROM auth_rate_limits WHERE ip = ?",
        [ip],
      );
      if (row) {
        const parsed = JSON.parse(row.failures_json) as unknown;
        if (Array.isArray(parsed)) {
          return parsed
            .map((x) => Number(x))
            .filter((ts) => Number.isFinite(ts) && nowMs - ts < RATE_LIMIT_WINDOW_MS);
        }
      }
      return [];
    } catch {
      return (this.failedByIp.get(ip) ?? []).filter((ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS);
    }
  }

  private async writeFailures(ip: string, failures: number[], nowMs: number): Promise<void> {
    const recent = failures.filter((ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS);
    try {
      if (recent.length === 0) {
        await this.db.execute("DELETE FROM auth_rate_limits WHERE ip = ?", [ip]);
      } else {
        await this.db.execute(
          `INSERT OR REPLACE INTO auth_rate_limits (ip, failures_json, updated_at) VALUES (?, ?, ?)`,
          [ip, JSON.stringify(recent), new Date(nowMs).toISOString()],
        );
      }
    } catch {
      if (recent.length === 0) {
        this.failedByIp.delete(ip);
      } else {
        this.failedByIp.set(ip, recent);
      }
    }
  }

  async login(username: string, password: string, clientIp: string): Promise<LoginAttemptResult> {
    const cfg = readAuthConfig(this.env);
    if (!cfg) {
      return { ok: false, code: "misconfigured" };
    }

    const nowMs = Date.now();
    const recent = await this.readFailures(clientIp, nowMs);
    const retryAfter = this.computeRemainingLockSeconds(recent, nowMs);
    if (retryAfter > 0) {
      return { ok: false, code: "rate_limited", retryAfterSeconds: retryAfter };
    }

    const userMatch = timingSafeEqualStrings(username.trim(), cfg.username);
    const passMatch = await verifyPasswordAsync(password, cfg.passwordHash);
    if (!userMatch || !passMatch) {
      recent.push(nowMs);
      await this.writeFailures(clientIp, recent, nowMs);
      const lockedAfter = this.computeRemainingLockSeconds(recent, nowMs);
      if (lockedAfter > 0) {
        return { ok: false, code: "rate_limited", retryAfterSeconds: lockedAfter };
      }
      return { ok: false, code: "invalid_credentials" };
    }

    await this.writeFailures(clientIp, [], nowMs);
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

  async validateRequest(headers: {
    cookieHeader?: string;
    cfAccessJwt?: string;
  }): Promise<SessionInfo | null> {
    if (this.hasCloudflareAccess()) {
      const accessSession = await verifyCloudflareAccessJwt(headers.cfAccessJwt, this.env);
      if (accessSession) {
        return accessSession;
      }
    }
    if (this.hasPasswordAuth()) {
      const rawToken = parseCookieValue(headers.cookieHeader, SESSION_COOKIE_NAME);
      return this.validateSession(rawToken);
    }
    return null;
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
