// Small fetch wrapper for the Express API. The login cookie is HttpOnly, so the client
// never touches the token; the browser sends it automatically on same-origin requests.
export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

// Called when the server says the login is no longer valid (expired or revoked), so the
// UI can log out too. Auth endpoints are excluded: a wrong password is not an expired session.
let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function api(path, { method = "GET", body, signal } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError("Network error – could not reach the server.", 0);
  }
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch {
    if (!res.ok) throw new ApiError(`Request failed (${res.status}).`, res.status);
  }
  if (res.status === 401 && !path.startsWith("/auth/") && onUnauthorized) onUnauthorized();
  if (!res.ok) throw new ApiError(data?.message || `Request failed (${res.status}).`, res.status, data?.errors);
  return data;
}

export const toQuery = (params) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "" && v !== false && v !== "all") q.set(k, String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : "";
};
