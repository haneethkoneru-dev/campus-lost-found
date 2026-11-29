import { api, session } from './api.js';
import { renderChrome } from './nav.js';
import { $, showFieldErrors, setBusy, toast } from './ui.js';

renderChrome();
if (session.token) location.replace('/dashboard.html');

const form = $('#register-form');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const alertBox = $('#form-alert');
  alertBox.hidden = true;
  const body = {
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
    studentId: form.elements.studentId.value.trim(),
    password: form.elements.password.value
  };
  const errors = {};
  if (body.name.length < 2) errors.name = 'Name must be at least 2 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email)) errors.email = 'Enter a valid email address.';
  if (body.password.length < 8 || !/[A-Za-z]/.test(body.password) || !/\d/.test(body.password)) {
    errors.password = 'Use at least 8 characters with a letter and a number.';
  }
  if (body.password !== form.elements.confirm.value) errors.confirm = 'Passwords do not match.';
  showFieldErrors(form, errors);
  if (Object.keys(errors).length) return;

  const btn = form.querySelector('button[type="submit"]');
  setBusy(btn, true, 'Creating account…');
  try {
    const data = await api('/auth/register', { method: 'POST', body });
    session.save(data);
    toast('Account created!');
    location.href = '/dashboard.html';
  } catch (err) {
    showFieldErrors(form, err.errors);
    alertBox.textContent = err.message;
    alertBox.hidden = false;
    setBusy(btn, false);
  }
});
