/**
 * INVESTRA AI — Backend API Client
 * Communicates with the Node.js + Express + MongoDB backend using HTTP-only cookies.
 * Never stores secrets or tokens in localStorage.
 */

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, signal } = options;

  const headers = {
    Accept: 'application/json',
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(path, {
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
          ? 'Unable to reach the Investra authentication backend (HTTP 502). Ensure the Express server is running on port 5001 and try again.'
          : `Request failed (${response.status})`;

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
      error:
        'Unable to reach the Investra authentication server. Ensure the backend is running on port 5001.',
    };
  }
}

export default apiRequest;
