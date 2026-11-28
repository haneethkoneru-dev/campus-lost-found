// Admin dashboard: statistics + charts, manage listings, claims and view users
import { api } from './api.js';
import { requireAdmin } from './auth.js';
import { renderChrome } from './nav.js';
import { $, $$, el, clear, fmtDate, timeAgo, typeBadge, statusBadge, loading, emptyState, toast } from './ui.js';

renderChrome();

let tab = 'items';
const filters = { q: '', status: '', type: '', page: 1 };

async function boot() {
  $$('.tab').forEach((t) => t.addEventListener('click', () => select(t.dataset.tab)));
  loadStats();
  select('items');
}

// ---------- Statistics & charts ----------
function bars(rows, cls = '') {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return el('div', { class: 'bars' }, rows.map((r) => el('div', { class: 'bar-row' },
    el('span', {}, r.label),
    el('div', { class: 'bar-track', role: 'img', 'aria-label': `${r.label}: ${r.value}` }, el('div', { class: `bar-fill ${cls}`, style: `width:${(r.value / max) * 100}%` })),
    el('strong', {}, r.value))));
}

async function loadStats() {
  const box = clear($('#stats'));
  try {
    const s = await api('/admin/stats');
    box.append(
      ...[['Users', s.totals.users], ['Listings', s.totals.items], ['Claims', s.totals.claims],
        ['Resolved', s.totals.resolved], ['Recovery rate', `${s.recoveryRate}%`], ['Pending claims', s.claimsByStatus.pending]]
        .map(([l, v]) => el('div', { class: 'stat' }, el('strong', {}, v), el('span', {}, l))));
    const max = Math.max(1, ...s.itemsLast14Days.map((d) => d.count));
    const charts = clear($('#charts'));
    charts.append(
      el('section', { class: 'panel' }, el('h3', {}, 'Reports per day (last 14 days)'),
        el('div', { class: 'cols', role: 'img', 'aria-label': 'Bar chart of reports per day' }, s.itemsLast14Days.map((d) =>
          el('div', { class: 'col', title: `${d.date}: ${d.count}` }, el('div', { class: 'bar', style: `height:${(d.count / max) * 100}%` }), el('span', {}, d.date.slice(8)))))),
      el('section', { class: 'panel' }, el('h3', {}, 'Items by category'), bars(s.itemsByCategory.map((c) => ({ label: c.category, value: c.count })))),
      el('section', { class: 'panel' }, el('h3', {}, 'Lost vs found'),
        bars([{ label: 'Lost', value: s.itemsByType.lost }], 'lost'), el('div', { style: 'height:.5rem' }), bars([{ label: 'Found', value: s.itemsByType.found }], 'found')),
      el('section', { class: 'panel' }, el('h3', {}, 'Claims by status'),
        bars(Object.entries(s.claimsByStatus).map(([label, value]) => ({ label, value })), 'accent')));
  } catch (err) { box.append(emptyState(err.message)); }
}

// ---------- Tabs ----------
function select(name) {
  tab = name;
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
  if (name === 'items') loadItems(); else if (name === 'claims') loadClaims(); else loadUsers();
}

async function mutate(path, method, body, msg, reload) {
  try { await api(path, { method, body }); toast(msg); loadStats(); reload(); } catch (err) { toast(err.message, 'err'); }
}

async function loadItems() {
  const panel = clear($('#panel'));
  const q = el('input', { type: 'search', placeholder: 'Search by title…', value: filters.q, 'aria-label': 'Search listings' });
  const status = el('select', { 'aria-label': 'Status filter' }, [['', 'All statuses'], ['open', 'Open'], ['resolved', 'Resolved'], ['archived', 'Archived']].map(([v, t]) => el('option', { value: v, selected: v === filters.status }, t)));
  const type = el('select', { 'aria-label': 'Type filter' }, [['', 'Lost & found'], ['lost', 'Lost'], ['found', 'Found']].map(([v, t]) => el('option', { value: v, selected: v === filters.type }, t)));
  const apply = () => { filters.q = q.value.trim(); filters.status = status.value; filters.type = type.value; filters.page = 1; loadItems(); };
  q.addEventListener('change', apply); status.addEventListener('change', apply); type.addEventListener('change', apply);
  panel.append(el('div', { class: 'toolbar' }, q, status, type), loading());
  try {
    const p = new URLSearchParams({ page: filters.page });
    for (const k of ['q', 'status', 'type']) if (filters[k]) p.set(k, filters[k]);
    const data = await api(`/admin/items?${p}`);
    panel.lastChild.remove();
    if (!data.items.length) return panel.append(emptyState('No listings match.'));
    const rows = data.items.map((i) => {
      const sel = el('select', { 'aria-label': `Status of ${i.title}` }, ['open', 'resolved', 'archived'].map((s) => el('option', { value: s, selected: s === i.status }, s)));
      sel.addEventListener('change', () => mutate(`/items/${i.id}/status`, 'PATCH', { status: sel.value }, 'Status updated.', loadItems));
      const del = el('button', { class: 'btn btn-danger btn-sm', type: 'button' }, 'Delete');
      del.addEventListener('click', () => { if (confirm(`Delete "${i.title}" and its claims?`)) mutate(`/items/${i.id}`, 'DELETE', undefined, 'Listing deleted.', loadItems); });
      return el('tr', {}, el('td', {}, el('a', { href: `/item.html?id=${i.id}` }, i.title)), el('td', {}, typeBadge(i.type)), el('td', {}, i.reporterName || '—'),
        el('td', {}, fmtDate(i.createdAt)), el('td', {}, sel), el('td', {}, del));
    });
    panel.append(el('div', { class: 'table-wrap' }, el('table', {}, el('thead', {}, el('tr', {}, ['Item', 'Type', 'Reporter', 'Posted', 'Status', ''].map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, rows))));
    if (data.pages > 1) panel.append(el('div', { class: 'pagination' },
      el('button', { class: 'btn btn-outline btn-sm', disabled: filters.page <= 1, onclick: () => { filters.page--; loadItems(); } }, '← Prev'),
      el('span', { class: 'muted' }, `Page ${data.page} of ${data.pages} (${data.total} listings)`),
      el('button', { class: 'btn btn-outline btn-sm', disabled: filters.page >= data.pages, onclick: () => { filters.page++; loadItems(); } }, 'Next →')));
  } catch (err) { panel.append(emptyState(err.message)); }
}

async function loadClaims() {
  const panel = clear($('#panel')).appendChild(loading()).parentNode;
  try {
    const { claims } = await api('/admin/claims');
    clear(panel);
    if (!claims.length) return panel.append(emptyState('No claims yet.'));
    const rows = claims.map((c) => {
      const act = el('div', { class: 'row' });
      if (c.status === 'pending') {
        const ok = el('button', { class: 'btn btn-ok btn-sm', type: 'button' }, 'Approve');
        const no = el('button', { class: 'btn btn-danger btn-sm', type: 'button' }, 'Reject');
        ok.addEventListener('click', () => mutate(`/claims/${c.id}/status`, 'PATCH', { status: 'approved' }, 'Claim approved.', loadClaims));
        no.addEventListener('click', () => mutate(`/claims/${c.id}/status`, 'PATCH', { status: 'rejected' }, 'Claim rejected.', loadClaims));
        act.append(ok, no);
      } else act.append('—');
      return el('tr', {}, el('td', {}, el('a', { href: `/item.html?id=${c.item.id}` }, c.item.title)), el('td', {}, c.claimant.name || '—'),
        el('td', {}, c.message.length > 70 ? c.message.slice(0, 70) + '…' : c.message), el('td', {}, timeAgo(c.createdAt)), el('td', {}, statusBadge(c.status)), el('td', {}, act));
    });
    panel.append(el('div', { class: 'table-wrap' }, el('table', {}, el('thead', {}, el('tr', {}, ['Item', 'Claimant', 'Message', 'Submitted', 'Status', 'Action'].map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, rows))));
  } catch (err) { clear(panel).append(emptyState(err.message)); }
}

async function loadUsers() {
  const panel = clear($('#panel')).appendChild(loading()).parentNode;
  try {
    const { users } = await api('/admin/users');
    clear(panel).append(el('div', { class: 'table-wrap' }, el('table', {}, el('thead', {}, el('tr', {}, ['Name', 'Email', 'Student ID', 'Role', 'Joined'].map((h) => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, users.map((u) => el('tr', {}, el('td', {}, u.name), el('td', {}, u.email), el('td', {}, u.studentId || '—'), el('td', {}, u.role), el('td', {}, fmtDate(u.createdAt))))))));
  } catch (err) { clear(panel).append(emptyState(err.message)); }
}

if (requireAdmin()) boot();
