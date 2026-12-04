export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

let currentCsrfToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setCsrfToken(token: string | null): void {
  currentCsrfToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function apiFetchRaw(url: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers ?? {});
  if (!headers.has("Content-Type") && init?.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  const method = (init?.method ?? "GET").toUpperCase();
  if (currentCsrfToken && method !== "GET" && method !== "HEAD") {
    headers.set("X-CSRF-Token", currentCsrfToken);
  }

  const res = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers,
  });

  if (res.status === 401 && url !== "/api/auth/login" && url !== "/api/auth/status") {
    unauthorizedHandler?.();
  }
  return res;
}

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await apiFetchRaw(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    throw new ApiError(res.status, String(data.error ?? `Lỗi máy chủ (${res.status})`));
  }
  return data as T;
}

export const apiGet = <T>(url: string) => apiRequest<T>(url, { method: "GET" });

export const apiPost = <T>(url: string, body?: unknown) =>
  apiRequest<T>(url, {
    method: "POST",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

export const apiPut = <T>(url: string, body: unknown) =>
  apiRequest<T>(url, {
    method: "PUT",
    body: JSON.stringify(body),
  });

export const apiPatch = <T>(url: string, body: unknown) =>
  apiRequest<T>(url, {
    method: "PATCH",
    body: JSON.stringify(body),
  });

export const apiDelete = <T>(url: string) => apiRequest<T>(url, { method: "DELETE" });
