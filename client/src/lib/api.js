const TOKEN_KEY = 'ff.token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable (private mode) – session lasts until reload */
  }
};

/** Error thrown for every non-2xx response. `details` maps field names to messages (400/409 validation). */
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details || {};
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

async function request(method, path, body, { asBlob = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (res.ok) {
    if (res.status === 204) return null;
    if (asBlob) {
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = /filename="?([^";]+)"?/.exec(disposition);
      return { blob: await res.blob(), filename: match ? match[1] : 'download.csv' };
    }
    return res.json();
  }

  const data = await res.json().catch(() => null);
  // An expired/invalid token on a protected call logs the user out. (A wrong password on /auth/login must not.)
  if (res.status === 401 && token && !path.startsWith('/auth/login')) onUnauthorized();
  throw new ApiError(res.status, (data && data.error) || `Request failed (${res.status})`, data && data.details);
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body = {}) => request('PUT', path, body),
  del: (path) => request('DELETE', path),
  download: (path) => request('GET', path, undefined, { asBlob: true }),
};

/** Saves a Blob through a temporary link (works with auth headers, unlike a plain <a href>). */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
