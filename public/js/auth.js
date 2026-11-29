// Client-side route protection (the server ALSO enforces all permissions).
import { session, api } from './api.js';

export function requireLogin() {
  if (!session.token || !session.user) {
    const next = encodeURIComponent(location.pathname + location.search);
    location.replace(`/login.html?next=${next}`);
    return false;
  }
  return true;
}

export function requireAdmin() {
  if (!requireLogin()) return false;
  if (session.user.role !== 'admin') { location.replace('/dashboard.html'); return false; }
  return true;
}

export async function logout() {
  session.clear();
  location.href = '/';
}

// Re-validates the stored token with the server (clears it if expired)
export async function refreshSession() {
  if (!session.token) return null;
  try {
    const { user } = await api('/auth/me');
    session.save({ token: session.token, user });
    return user;
  } catch { return null; }
}
