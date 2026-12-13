const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const API_ORIGIN = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, "") || "";
const TOKEN_KEY = "qt_auth_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function authFetch(path: string, opts?: RequestInit): Promise<any> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(opts?.headers as Record<string, string> | undefined),
  };
  const r = await fetch(`${API_ORIGIN}${BASE}${path}`, { ...opts, headers });
  const body = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((body as any)?.error || `HTTP ${r.status}`);
  return body;
}
