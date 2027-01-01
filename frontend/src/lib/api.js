// Small fetch wrapper for the backend API (backend/). Base URL from VITE_API_URL.
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// `body` is sent as JSON, or as multipart when it is FormData. `headers` adds extra request headers (e.g. the backend's dev-bypass headers).
export const apiFetch = async (path, { token, method = 'GET', body, headers } = {}) => {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, `Can't reach the Click Mart 24 server (${API_URL}). Is the backend running?`);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.message || `Request failed (${res.status})`, data?.error?.details);
  return data;
};
