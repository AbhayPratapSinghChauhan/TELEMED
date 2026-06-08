const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export function getAuthToken() {
  return localStorage.getItem('token');
}

export async function apiFetch(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? await res.json().catch(() => null) : await res.text().catch(() => null);

  if (!res.ok) {
    const message = body?.message || body?.error || body || `Request failed: ${res.status}`;
    
    // If the token is invalid/expired or the user doesn't exist in the database (e.g. database reset)
    if (res.status === 401 || (res.status === 404 && typeof message === 'string' && message.includes('User not found'))) {
      if (window.location.pathname !== '/') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
      }
    }

    const err = new Error(message);
    err.status = res.status;
    err.body = body;
    throw err;
  }

  return body;
}

export { API_BASE };

