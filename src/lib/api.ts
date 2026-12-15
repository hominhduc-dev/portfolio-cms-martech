export const API_BASE = "/api";
export const PREVIEW_DRAFT_STORAGE_KEY = "preview_draft_post";
export const LOGIN_PATH = "/admin/login";

/** Error from the API, with the HTTP status so callers can tell 401 from 500. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** The parsed JSON error body, for details such as a 409's conflict data. */
    readonly data: unknown = null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const isUnauthorized = (err: unknown) => err instanceof ApiError && err.status === 401;

/**
 * Calls the backend through Next's /api rewrite. The admin session travels in
 * an httpOnly cookie that the browser attaches; scripts never see the token.
 * A 401 on an admin call means the session ended, so it sends the browser to
 * the login page.
 */
export async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${path}`;
  const headers = new Headers(options.headers || {});

  const isFormData = options.body instanceof FormData;

  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  // Required by the backend for cookie-authenticated writes (CSRF guard).
  headers.set("X-Requested-With", "fetch");

  const response = await fetch(url, { ...options, headers, credentials: "same-origin" });

  const maybeJson = await safeJson(response);
  if (!response.ok) {
    const message = (maybeJson as { error?: string } | null)?.error || response.statusText || "Request failed";
    const error = new ApiError(message, response.status, maybeJson);
    if (response.status === 401 && isAdminPath(path)) {
      redirectToLogin();
    }
    throw error;
  }

  return maybeJson as T;
}

function isAdminPath(path: string) {
  return path.startsWith("/admin/") || path === "/auth/me";
}

function redirectToLogin() {
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith(LOGIN_PATH)) return;
  window.location.assign(LOGIN_PATH);
}

async function safeJson(response: Response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}
