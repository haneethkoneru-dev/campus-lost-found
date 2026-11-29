import { api, session } from './api.js';
import { renderChrome } from './nav.js';
import { $, showFieldErrors, setBusy, toast } from './ui.js';

renderChrome();
if (session.token) location.replace('/dashboard.html');

const form = $('#login-form');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const alertBox = $('#form-alert');
  alertBox.hidden = true;
  showFieldErrors(form, {});
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  const errors = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Password is required.';
  if (Object.keys(errors).length) return showFieldErrors(form, errors);

  const btn = form.querySelector('button[type="submit"]');
  setBusy(btn, true, 'Logging in…');
  try {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    session.save(data);
    toast('Welcome back!');
    const next = new URLSearchParams(location.search).get('next');
    location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : (data.user.role === 'admin' ? '/admin.html' : '/dashboard.html');
  } catch (err) {
    alertBox.textContent = err.message;
    alertBox.hidden = false;
    setBusy(btn, false);
  }
});
