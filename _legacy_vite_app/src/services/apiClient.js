/**
 * INVESTRA AI — Backend API Client
 * Communicates with the Node.js + Express + MongoDB backend using HTTP-only cookies.
 * Never stores secrets or tokens in localStorage.
 *
 * URL resolution:
 *   - By default, uses relative `/api/*` paths so both Vite's local dev proxy and
 *     Vercel's same-origin `/api/*` rewrite work seamlessly with first-party cookies.
 *   - Optionally supports `VITE_API_BASE_URL` (e.g. `https://pbl-investra-api.vercel.app`)
 *     while automatically stripping trailing slashes and preventing duplicate `/api/api` prefixes.
 */

const RAW_API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').trim();
const IS_DEV = Boolean(import.meta.env?.DEV);

export function resolveApiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!RAW_API_BASE) {
    return normalizedPath;
  }

  let base = RAW_API_BASE.replace(/\/+$/, '');
  // Prevent duplicate `/api/api/...` if VITE_API_BASE_URL ends with `/api`
  if (base.endsWith('/api') && normalizedPath.startsWith('/api/')) {
    base = base.slice(0, -4);
  }
  return `${base}${normalizedPath}`;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, signal } = options;
  const requestUrl = resolveApiUrl(path);

  const headers = {
    Accept: 'application/json',
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(requestUrl, {
      method,
      headers,
      credentials: 'include',
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    });

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json().catch(() => null);
    }

    if (!response.ok) {
      if (
        response.status === 401 &&
        (path.startsWith('/api/workspace') ||
          path.startsWith('/api/portfolio') ||
          path.startsWith('/api/watchlist') ||
          path.startsWith('/api/journal')) &&
        typeof window !== 'undefined'
      ) {
        window.dispatchEvent(new CustomEvent('investra_session_expired'));
      }

      const fallbackError =
        response.status === 502 || response.status === 503 || response.status === 504
          ? IS_DEV
            ? `Unable to reach the Investra backend (HTTP ${response.status}). Ensure the local Express server is running on port 5001 and try again.`
            : `The Investra backend service is temporarily unavailable (HTTP ${response.status}). Please try again shortly.`
          : `Request failed (HTTP ${response.status})`;

      return {
        ok: false,
        status: response.status,
        error: data?.error || fallbackError,
        errors: data?.errors || null,
        data,
      };
    }

    return {
      ok: true,
      status: response.status,
      data,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, status: 0, aborted: true, error: 'Request cancelled.' };
    }
    return {
      ok: false,
      status: 0,
      error: IS_DEV
        ? 'Unable to reach the local Investra backend server. Ensure the backend is running on port 5001.'
        : 'Unable to reach the Investra server. Check your internet connection and try again.',
    };
  }
}

export default apiRequest;
