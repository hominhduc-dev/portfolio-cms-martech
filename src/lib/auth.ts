import { apiFetch } from "./api";

export type AdminSessionUser = { id: number; username: string; chatgptEnabled?: boolean };

// Where older builds kept the bearer token. Removed on sight: the session now
// lives in an httpOnly cookie that page scripts cannot read.
const LEGACY_TOKEN_KEY = "adminToken";

export function clearLegacyToken() {
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  } catch {
    // Storage can be unavailable (private mode); nothing to clear then.
  }
}

/** Resolves with the signed-in admin; a missing or expired session redirects to login. */
export async function getSession() {
  clearLegacyToken();
  const { user } = await apiFetch<{ user: AdminSessionUser }>("/auth/me");
  return user;
}

export async function login(username: string, password: string) {
  clearLegacyToken();
  const { user } = await apiFetch<{ user: AdminSessionUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  return user;
}

/** Ends the session on the server (all devices) and clears the cookie. */
export async function logout() {
  clearLegacyToken();
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } catch {
    // Already signed out or offline: the login page is still the right place.
  }
}

/** Changes the password; every other session is signed out, this one stays. */
export async function changePassword(currentPassword: string, newPassword: string) {
  await apiFetch("/auth/password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
