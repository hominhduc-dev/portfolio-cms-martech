import { getToken } from "./auth";

export const API_BASE = "/api";
export const PREVIEW_DRAFT_STORAGE_KEY = "preview_draft_post";

type ApiOptions = RequestInit & {
  token?: string;
};

export async function apiFetch<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  const url = `${API_BASE}${path}`;
  const headers = new Headers(options.headers || {});

  const isFormData = options.body instanceof FormData;

  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = options.token ?? getToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, { ...options, headers });

  const maybeJson = await safeJson(response);
  if (!response.ok) {
    const message = (maybeJson as { error?: string } | null)?.error || response.statusText || "Request failed";
    throw new Error(message);
  }

  return maybeJson as T;
}

async function safeJson(response: Response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}
