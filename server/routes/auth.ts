import { Hono, type Context } from "hono";
import {
  AuthService,
  SESSION_COOKIE_NAME,
  parseCookieValue,
  timingSafeEqualStrings,
} from "../auth/authService.js";

const SESSION_MAX_AGE_SECONDS = 14 * 24 * 60 * 60;

export function getClientIp(c: Context): string {
  const cfIp = c.req.header("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const fwd = c.req.header("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = c.req.header("x-real-ip")?.trim();
  return realIp || "local";
}

export function isSecureRequest(c: Context, env: Record<string, string | undefined> = process.env): boolean {
  const proto = c.req.header("x-forwarded-proto")?.toLowerCase();
  if (proto === "https") return true;
  if (c.req.url.startsWith("https://")) return true;
  return env.CF_WORKER === "true" || env.NODE_ENV === "production";
}

export function isSameOriginRequest(c: Context): boolean {
  const requestHost = (c.req.header("x-forwarded-host") ?? c.req.header("host") ?? "").toLowerCase();
  const origin = c.req.header("origin");
  if (origin) {
    if (!requestHost) return false;
    try {
      return new URL(origin).host.toLowerCase() === requestHost;
    } catch {
      return false;
    }
  }
  const referer = c.req.header("referer");
  if (referer && requestHost) {
    try {
      return new URL(referer).host.toLowerCase() === requestHost;
    } catch {
      return false;
    }
  }
  return true;
}

function formatSessionCookie(
  value: string,
  maxAgeSeconds: number,
  secure: boolean,
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function createAuthRoutes(
  authService: AuthService,
  env: Record<string, string | undefined> = process.env,
) {
  const app = new Hono();

  app.get("/status", async (c) => {
    const authRequired = authService.isAuthRequired();
    const configured = authService.isConfigured();
    if (!authRequired) {
      return c.json({
        authRequired: false,
        configured,
        authenticated: true,
        username: "local",
        csrfToken: null,
      });
    }

    if (!configured) {
      return c.json({
        authRequired: true,
        configured: false,
        authenticated: false,
        username: null,
        csrfToken: null,
      });
    }

    const session = await authService.validateRequest({
      cookieHeader: c.req.header("cookie"),
      cfAccessJwt: c.req.header("cf-access-jwt-assertion"),
    });
    if (!session) {
      return c.json({
        authRequired: true,
        configured: true,
        authenticated: false,
        username: null,
        csrfToken: null,
      });
    }

    return c.json({
      authRequired: true,
      configured: true,
      authenticated: true,
      username: session.username,
      csrfToken: session.csrfToken,
    });
  });

  app.post("/login", async (c) => {
    if (!isSameOriginRequest(c)) {
      return c.json({ error: "Nguồn gốc yêu cầu không hợp lệ." }, 403);
    }

    if (!authService.isAuthRequired()) {
      return c.json({
        authenticated: true,
        username: "local",
        csrfToken: null,
      });
    }

    if (!authService.isConfigured()) {
      return c.json(
        {
          error:
            "Cấu hình xác thực chưa hoàn tất trên máy chủ (thiếu AUTH_USERNAME, AUTH_PASSWORD_HASH hoặc SESSION_SECRET).",
        },
        503,
      );
    }

    let body: { username?: unknown; password?: unknown };
    try {
      body = (await c.req.json()) as { username?: unknown; password?: unknown };
    } catch {
      return c.json({ error: "Dữ liệu đăng nhập không hợp lệ." }, 400);
    }

    const username = typeof body.username === "string" ? body.username : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!username.trim() || !password) {
      return c.json({ error: "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu." }, 400);
    }

    const result = await authService.login(username, password, getClientIp(c));
    if (!result.ok) {
      if (result.code === "rate_limited") {
        c.header("Retry-After", String(result.retryAfterSeconds ?? 900));
        return c.json(
          {
            error: `Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${result.retryAfterSeconds ?? 60} giây.`,
          },
          429,
        );
      }
      if (result.code === "misconfigured") {
        return c.json({ error: "Cấu hình xác thực trên máy chủ chưa hoàn tất." }, 503);
      }
      return c.json({ error: "Tên đăng nhập hoặc mật khẩu không đúng." }, 401);
    }

    const secure = isSecureRequest(c, env);
    c.header("Set-Cookie", formatSessionCookie(result.rawToken, SESSION_MAX_AGE_SECONDS, secure));
    return c.json({
      authenticated: true,
      username: result.session.username,
      csrfToken: result.session.csrfToken,
    });
  });

  app.post("/logout", async (c) => {
    if (!isSameOriginRequest(c)) {
      return c.json({ error: "Nguồn gốc yêu cầu không hợp lệ." }, 403);
    }

    const rawToken = parseCookieValue(c.req.header("cookie"), SESSION_COOKIE_NAME);
    if (authService.isAuthRequired() && rawToken) {
      const session = await authService.validateSession(rawToken);
      if (session) {
        const csrfHeader = c.req.header("x-csrf-token") ?? "";
        if (!timingSafeEqualStrings(csrfHeader, session.csrfToken)) {
          return c.json({ error: "Thiếu mã bảo mật CSRF hợp lệ." }, 403);
        }
      }
    }

    await authService.logout(rawToken);
    const secure = isSecureRequest(c, env);
    c.header("Set-Cookie", formatSessionCookie("", 0, secure));
    return c.json({ ok: true });
  });

  return app;
}
