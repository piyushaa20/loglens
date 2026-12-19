const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'loglens_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errMessage =
      data?.error?.message || `Request failed with status ${response.status}`;
    const err = new Error(errMessage);
    err.status = response.status;
    err.code = data?.error?.code;
    err.details = data?.error?.details;
    throw err;
  }

  return data;
}

function toQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  // Auth
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/auth/me'),

  // Projects
  listProjects: () => request('/projects'),
  createProject: (payload) => request('/projects', { method: 'POST', body: JSON.stringify(payload) }),
  rotateApiKey: (id) => request(`/projects/${id}/rotate-key`, { method: 'POST' }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  // Stats & Releases
  getStats: (params = {}) => request(`/stats${toQueryString(params)}`),

  // Issues
  listIssues: (params = {}) => request(`/issues${toQueryString(params)}`),
  getIssue: (id) => request(`/issues/${id}`),
  updateIssue: (id, payload) =>
    request(`/issues/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  bulkUpdateIssues: (ids, action) =>
    request('/issues/bulk', { method: 'POST', body: JSON.stringify({ ids, action }) }),
  deleteIssue: (id) => request(`/issues/${id}`, { method: 'DELETE' }),
  downloadExport: async (params = {}, format = 'csv') => {
    const token = getStoredToken();
    const res = await fetch(`${BASE_URL}/issues/export${toQueryString({ ...params, format })}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Export failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `loglens-issues.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // Ingest
  simulateIngest: (payload) =>
    request('/ingest/simulate', { method: 'POST', body: JSON.stringify(payload) }),
  loadSampleData: (projectId) =>
    request('/ingest/sample', { method: 'POST', body: JSON.stringify({ projectId }) }),
  previewFingerprint: (payload) =>
    request('/ingest/fingerprint-preview', { method: 'POST', body: JSON.stringify(payload) }),

  // Alerts
  listAlertRules: (projectId) => request(`/alerts/rules${toQueryString({ projectId })}`),
  createAlertRule: (payload) =>
    request('/alerts/rules', { method: 'POST', body: JSON.stringify(payload) }),
  updateAlertRule: (id, payload) =>
    request(`/alerts/rules/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAlertRule: (id) => request(`/alerts/rules/${id}`, { method: 'DELETE' }),
  listAlertEvents: (params = {}) => request(`/alerts/events${toQueryString(params)}`),
  updateAlertEvent: (id, status) =>
    request(`/alerts/events/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};

export function formatRelativeTime(dateInput) {
  if (!dateInput) return '—';
  const diffMs = Date.now() - new Date(dateInput).getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateInput).toLocaleDateString();
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  return new Date(dateInput).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
