const TOKEN_KEY = 'd5_token';
const USER_KEY = 'd5_user';

export function apiBase() {
  const fromEnv = import.meta.env.VITE_API_BASE_URL || '';
  const fromWindow = typeof window !== 'undefined' ? window.D5_API_BASE || '' : '';
  return String(fromWindow || fromEnv || 'http://localhost:8080').replace(/\/+$/, '');
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}
export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch (e) {
    return null;
  }
}
export function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && getToken()) headers.Authorization = 'Bearer ' + getToken();
  const res = await fetch(apiBase() + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    data = { raw: text };
  }
  if (res.status === 401 && auth) {
    clearSession();
    window.dispatchEvent(new Event('d5:unauthorized'));
  }
  if (!res.ok) {
    const err = new Error((data.error && data.error.message) || 'خطأ في الطلب');
    err.code = data.error && data.error.code;
    err.details = data.error && data.error.details;
    err.status = res.status;
    throw err;
  }
  return data;
}

export const money = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';

export const dateTime = (d) => (d ? new Date(d).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'short', timeStyle: 'short' }) : '—');
