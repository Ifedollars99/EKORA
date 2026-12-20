import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL || '';
const apiOrigin = API_BASE.startsWith('http') ? new URL(API_BASE).origin : '';

export const TOKEN_KEY = 'ekora_token';
export const REGISTRATION_TOKEN_KEY = 'ekora_registration_token';
export const PENDING_AUTH_KEY = 'ekora_pending_auth';

export const socketBaseUrl = configuredSocketUrl || apiOrigin || undefined;

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function storeToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function assetUrl(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return apiOrigin ? `${apiOrigin}${path}` : path;
}

// Private community media is delivered by an authenticated API route. The
// access token is appended because an <img> element cannot set headers.
export function privateAssetUrl(path) {
  if (!path) return '';
  const url = assetUrl(path);
  const token = getStoredToken();
  if (!token) return url;
  return `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
}

const api = axios.create({
  baseURL: API_BASE,
  // Render's free tier can take a while to wake from sleep. Give the first
  // request enough room to complete instead of failing while the API boots.
  timeout: 45000,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token && !config.headers?.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const sessionCodes = new Set(['UNAUTHENTICATED', 'SESSION_REVOKED', 'ACCOUNT_BANNED', 'ACCOUNT_SUSPENDED']);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.code;
    const hadToken = Boolean(getStoredToken());

    if (status === 401 && hadToken && sessionCodes.has(code)) {
      clearStoredToken();
      window.dispatchEvent(
        new CustomEvent('ekora:session-expired', {
          detail: { message: error.response?.data?.message || 'Your session has expired. Please sign in again.' },
        })
      );
    }
    return Promise.reject(error);
  }
);

export default api;
