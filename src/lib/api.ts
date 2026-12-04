export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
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

export const apiPatch = <T>(url: string, body: unknown) =>
  apiRequest<T>(url, {
    method: "PATCH",
    body: JSON.stringify(body),
  });

export const apiDelete = <T>(url: string) => apiRequest<T>(url, { method: "DELETE" });
