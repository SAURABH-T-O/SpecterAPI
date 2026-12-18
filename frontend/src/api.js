const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function api(path, { token, ...options } = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  let payload;
  try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok || payload?.success === false) {
    const error = new ApiError(payload?.error?.message || `Request failed (${response.status})`, response.status, payload?.error?.code);
    if (response.status === 401 && token) {
      localStorage.removeItem("specter-token");
      window.dispatchEvent(new Event("specter:unauthorized"));
    }
    throw error;
  }
  return payload?.data;
}

export const authenticatedApi = (path, token, options) => api(path, { ...options, token });
