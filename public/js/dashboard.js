// User dashboard: my listings, claims on my items (review), my claims (track / withdraw)
import { api, session } from './api.js';
import { requireLogin } from './auth.js';
import { renderChrome } from './nav.js';
import { $, $$, el, clear, fmtDate, timeAgo, typeBadge, statusBadge, loading, emptyState, toast } from './ui.js';

renderChrome();

const state = { items: [], received: [], mine: [] };
let tab = (location.hash || '#listings').slice(1);

async function boot() {
  $('#welcome').textContent = `Welcome, ${session.user.name}`;
  $$('.tab').forEach((t) => t.addEventListener('click', () => select(t.dataset.tab)));
  await refresh();
}

async function refresh() {
  $('#panel').replaceChildren(loading());
  try {
    const [a, b, c] = await Promise.all([api('/items/mine'), api('/claims/received'), api('/claims/mine')]);
    state.items = a.items; state.received = b.claims; state.mine = c.claims;
  } catch (err) { return $('#panel').replaceChildren(emptyState(err.message)); }
  const pending = state.received.filter((c) => c.status === 'pending').length;
  $('#s-listings').textContent = state.items.length;
  $('#s-open').textContent = state.items.filter((i) => i.status === 'open').length;
  $('#s-received').textContent = pending;
  $('#s-mine').textContent = state.mine.length;
  $('#pending-pill').textContent = pending || '';
  select(['listings', 'received', 'mine'].includes(tab) ? tab : 'listings');
}

function select(name) {
  tab = name;
  history.replaceState(null, '', `#${name}`);
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
  const panel = clear($('#panel'));
  if (name === 'listings') renderListings(panel);
  else if (name === 'received') renderReceived(panel);
  else renderMine(panel);
}

function renderListings(panel) {
  if (!state.items.length) return panel.append(emptyState('You have not reported anything yet.'), el('p', { class: 'center' }, el('a', { class: 'btn', href: '/report.html' }, 'Report an item')));
  const rows = state.items.map((i) => {
    const toggle = el('button', { class: 'btn btn-outline btn-sm', type: 'button' }, i.status === 'resolved' ? 'Reopen' : 'Mark resolved');
    toggle.addEventListener('click', () => act(`/items/${i.id}/status`, 'PATCH', { status: i.status === 'resolved' ? 'open' : 'resolved' }, 'Status updated.'));
    const del = el('button', { class: 'btn btn-danger btn-sm', type: 'button' }, 'Delete');
    del.addEventListener('click', () => { if (confirm(`Delete "${i.title}" and its claims?`)) act(`/items/${i.id}`, 'DELETE', undefined, 'Listing deleted.'); });
    return el('tr', {},
      el('td', {}, el('a', { href: `/item.html?id=${i.id}` }, i.title)),
      el('td', {}, typeBadge(i.type)), el('td', {}, statusBadge(i.status)),
      el('td', {}, fmtDate(i.date)),
      el('td', {}, i.pendingClaims ? el('span', { class: 'count-pill' }, `${i.pendingClaims} pending`) : '—'),
      el('td', {}, el('div', { class: 'row' }, el('a', { class: 'btn btn-outline btn-sm', href: `/report.html?edit=${i.id}` }, 'Edit'), toggle, del)));
  });
  panel.append(el('div', { class: 'table-wrap' }, el('table', {},
    el('thead', {}, el('tr', {}, ['Item', 'Type', 'Status', 'Date', 'Claims', 'Actions'].map((h) => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, rows))));
}

function renderReceived(panel) {
  if (!state.received.length) return panel.append(emptyState('No one has claimed your items yet.'));
  state.received.forEach((c) => {
    const card = el('article', { class: 'claim-card' },
      el('header', {}, el('strong', {}, c.item.title), statusBadge(c.status)),
      el('p', { class: 'meta' }, `From ${c.claimant.name || 'a student'}${c.claimant.studentId ? ' (' + c.claimant.studentId + ')' : ''} · ${timeAgo(c.createdAt)}`),
      el('blockquote', {}, c.message),
      el('p', { class: 'small' }, `Contact: ${c.contact || c.claimant.email || '—'}`));
    if (c.status === 'pending') {
      const note = el('input', { type: 'text', placeholder: 'Optional note to claimant (e.g. where to collect)', maxlength: '300', 'aria-label': 'Review note' });
      const ok = el('button', { class: 'btn btn-ok btn-sm', type: 'button' }, 'Approve');
      const no = el('button', { class: 'btn btn-danger btn-sm', type: 'button' }, 'Reject');
      ok.addEventListener('click', () => act(`/claims/${c.id}/status`, 'PATCH', { status: 'approved', reviewNote: note.value }, 'Claim approved - item marked resolved.'));
      no.addEventListener('click', () => act(`/claims/${c.id}/status`, 'PATCH', { status: 'rejected', reviewNote: note.value }, 'Claim rejected.'));
      card.append(note, el('div', { class: 'row', style: 'margin-top:.6rem' }, ok, no));
    } else if (c.reviewNote) card.append(el('p', { class: 'small muted' }, `Your note: ${c.reviewNote}`));
    panel.append(card);
  });
}

function renderMine(panel) {
  if (!state.mine.length) return panel.append(emptyState('You have not submitted any claims.'), el('p', { class: 'center' }, el('a', { class: 'btn', href: '/items.html' }, 'Browse items')));
  state.mine.forEach((c) => {
    const card = el('article', { class: 'claim-card' },
      el('header', {}, el('a', { href: `/item.html?id=${c.item.id}` }, el('strong', {}, c.item.title)), statusBadge(c.status)),
      el('p', { class: 'meta' }, `Submitted ${timeAgo(c.createdAt)}`),
      el('blockquote', {}, c.message));
    if (c.reviewNote) card.append(el('p', { class: 'small' }, `Owner's note: ${c.reviewNote}`));
    if (c.status === 'pending') {
      const w = el('button', { class: 'btn btn-outline btn-sm', type: 'button' }, 'Withdraw claim');
      w.addEventListener('click', () => { if (confirm('Withdraw this claim?')) act(`/claims/${c.id}`, 'DELETE', undefined, 'Claim withdrawn.'); });
      card.append(w);
    }
    panel.append(card);
  });
}

async function act(path, method, body, okMsg) {
  try { await api(path, { method, body }); toast(okMsg); await refresh(); }
  catch (err) { toast(err.message, 'err'); }
}

if (requireLogin()) boot();
