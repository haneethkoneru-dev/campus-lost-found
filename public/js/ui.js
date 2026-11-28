// Small DOM helpers. Everything is inserted with textContent/createTextNode, which prevents XSS.
import { session } from './api.js';

export function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs || {})) {
    if (val === null || val === undefined || val === false) continue;
    if (key === 'class') node.className = val;
    else if (key.startsWith('on') && typeof val === 'function') node.addEventListener(key.slice(2).toLowerCase(), val);
    else if (val === true) node.setAttribute(key, '');
    else node.setAttribute(key, val);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const clear = (node) => { node.replaceChildren(); return node; };

export function toast(message, kind = 'ok') {
  const box = document.getElementById('toasts');
  if (!box) return;
  const t = el('div', { class: `toast ${kind}`, role: 'status' }, message);
  box.append(t);
  setTimeout(() => t.remove(), 4000);
}

export const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export function timeAgo(d) {
  const mins = Math.floor((Date.now() - new Date(d)) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  return days < 30 ? `${days} day${days > 1 ? 's' : ''} ago` : fmtDate(d);
}

export const EMOJI = {
  'Electronics': '🎧', 'Books & Stationery': '📚', 'ID & Cards': '🪪', 'Keys': '🔑', 'Clothing & Accessories': '🧥',
  'Bags': '🎒', 'Wallets & Money': '👛', 'Sports Equipment': '⚽', 'Other': '📦'
};

export const typeBadge = (type) => el('span', { class: `badge badge-${type}` }, type);
export const statusBadge = (status) => el('span', { class: `badge b-${status}` }, status);

export function itemCard(item) {
  const media = el('div', { class: 'card-media' },
    item.imageUrl ? el('img', { src: item.imageUrl, alt: item.title, loading: 'lazy' }) : el('span', { 'aria-hidden': 'true' }, EMOJI[item.category] || '📦'),
    typeBadge(item.type));
  return el('article', { class: 'card' }, media,
    el('div', { class: 'card-body' },
      el('h3', {}, el('a', { href: `/item.html?id=${item.id}` }, item.title)),
      el('div', { class: 'meta' }, el('span', {}, `📍 ${item.location}`), el('span', {}, `📅 ${fmtDate(item.date)}`)),
      el('div', { class: 'meta' }, el('span', {}, item.category), item.status !== 'open' ? statusBadge(item.status) : null)));
}

export const loading = (text = 'Loading…') => el('div', { class: 'spinner', role: 'status' }, text);
export const emptyState = (text) => el('div', { class: 'empty' }, text);

// Shows API field errors under inputs: errors = { fieldName: 'message' }
export function showFieldErrors(form, errors = {}) {
  $$('.field-error', form).forEach((n) => { n.textContent = ''; });
  $$('.invalid', form).forEach((n) => n.classList.remove('invalid'));
  for (const [name, msg] of Object.entries(errors)) {
    const input = form.elements[name];
    const slot = form.querySelector(`[data-error-for="${name}"]`);
    if (input && input.classList) input.classList.add('invalid');
    if (slot) slot.textContent = msg;
  }
}

export function setBusy(button, busy, text) {
  if (!button) return;
  if (busy) { button.dataset.label = button.textContent; button.textContent = text || 'Please wait…'; button.disabled = true; }
  else { button.textContent = button.dataset.label || button.textContent; button.disabled = false; }
}

export const isLoggedIn = () => !!session.token && !!session.user;
