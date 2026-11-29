// Item detail page: shows listing, claim form, and owner/admin controls
import { api, session, ApiError } from './api.js';
import { renderChrome } from './nav.js';
import { $, el, clear, EMOJI, fmtDate, timeAgo, typeBadge, statusBadge, loading, emptyState, showFieldErrors, setBusy, toast } from './ui.js';

renderChrome();
const root = $('#item-root');
const id = new URLSearchParams(location.search).get('id');

async function load() {
  if (!id) return clear(root).append(emptyState('No item selected.'));
  clear(root).append(loading());
  try {
    const { item } = await api(`/items/${encodeURIComponent(id)}`);
    document.title = `${item.title} · Campus Lost & Found`;
    render(item);
  } catch (err) {
    clear(root).append(emptyState(err.status === 404 ? 'This item was not found or is no longer available.' : err.message));
  }
}

function render(item) {
  const user = session.token ? session.user : null;
  const isOwner = user && user.id === item.reporterId;
  const isAdmin = user && user.role === 'admin';

  const media = el('div', { class: 'detail-media' },
    item.imageUrl ? el('img', { src: item.imageUrl, alt: item.title }) : el('span', { 'aria-hidden': 'true' }, EMOJI[item.category] || '📦'));

  const info = el('div', {},
    el('div', { class: 'row' }, typeBadge(item.type), statusBadge(item.status)),
    el('h1', { style: 'margin-top:.6rem' }, item.title),
    el('dl', { class: 'facts' },
      el('dt', {}, 'Category'), el('dd', {}, item.category),
      el('dt', {}, 'Location'), el('dd', {}, item.location),
      el('dt', {}, item.type === 'lost' ? 'Date lost' : 'Date found'), el('dd', {}, fmtDate(item.date)),
      el('dt', {}, 'Reported by'), el('dd', {}, item.reporterName || 'A student'),
      el('dt', {}, 'Posted'), el('dd', {}, timeAgo(item.createdAt))),
    el('h3', {}, 'Description'),
    el('p', { style: 'white-space:pre-wrap' }, item.description));

  const side = el('div', {});
  if (isOwner || isAdmin) side.append(managePanel(item, isOwner));
  if (!isOwner) side.append(claimPanel(item, user));

  clear(root);
  // Right after submitting a report, show smart-match suggestions (custom feature)
  const saved = sessionStorage.getItem('clf_matches');
  if (saved) {
    sessionStorage.removeItem('clf_matches');
    try {
      const matches = JSON.parse(saved);
      if (matches.length) root.append(el('div', { class: 'alert alert-info', role: 'status' },
        el('strong', {}, '💡 Your report was posted. These existing listings look similar:'),
        el('ul', {}, matches.map((m) => el('li', {},
          el('span', {}, `${m.item.type.toUpperCase()} · ${m.item.title} · ${m.item.location}`),
          el('span', {}, el('span', { class: 'small muted' }, `${m.score}% match `), el('a', { class: 'btn btn-outline btn-sm', href: `/item.html?id=${m.item.id}` }, 'View')))))));
    } catch { /* ignore */ }
  }
  root.append(el('div', { class: 'detail' }, el('div', {}, media, el('div', { style: 'height:1rem' }), info), side));
}

function claimPanel(item, user) {
  const lost = item.type === 'lost';
  const panel = el('section', { class: 'panel', 'aria-labelledby': 'claim-h' },
    el('h2', { id: 'claim-h' }, lost ? 'Found this item?' : 'Is this yours?'));
  if (item.status !== 'open') { panel.append(el('p', { class: 'muted' }, 'This listing is no longer open for claims.')); return panel; }
  if (!user) {
    panel.append(el('p', {}, 'Log in to submit a claim.'),
      el('a', { class: 'btn', href: `/login.html?next=${encodeURIComponent(location.pathname + location.search)}` }, 'Log in'));
    return panel;
  }
  const form = el('form', { novalidate: true },
    el('div', { class: 'field' },
      el('label', { for: 'claim-message' }, lost ? 'Where and when did you find it?' : 'Proof of ownership'),
      el('textarea', { id: 'claim-message', name: 'message', maxlength: '500', required: true,
        placeholder: lost ? 'Describe where you found it and where it is now.' : 'Describe unique details only the owner would know (marks, contents, serial number…).' }),
      el('div', { class: 'field-error', 'data-error-for': 'message' })),
    el('div', { class: 'field' },
      el('label', { for: 'claim-contact' }, 'Contact (phone / email)'),
      el('input', { id: 'claim-contact', name: 'contact', maxlength: '60', autocomplete: 'off' }),
      el('div', { class: 'field-error', 'data-error-for': 'contact' })),
    el('div', { class: 'form-alert', id: 'claim-alert', hidden: true }),
    el('button', { class: 'btn btn-accent', type: 'submit' }, 'Submit claim'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = form.elements.message.value.trim();
    const alertBox = $('#claim-alert', form);
    alertBox.hidden = true;
    if (message.length < 10) return showFieldErrors(form, { message: 'Please write at least 10 characters.' });
    showFieldErrors(form, {});
    const btn = form.querySelector('button');
    setBusy(btn, true, 'Submitting…');
    try {
      await api('/claims', { method: 'POST', body: { itemId: item.id, message, contact: form.elements.contact.value.trim() } });
      toast('Claim submitted! The owner will review it.');
      clear(panel).append(el('h2', {}, 'Claim submitted ✔'),
        el('p', {}, 'You can track its status from your dashboard.'), el('a', { class: 'btn btn-outline', href: '/dashboard.html' }, 'Go to dashboard'));
    } catch (err) {
      showFieldErrors(form, err.errors);
      alertBox.textContent = err.message; alertBox.hidden = false;
      setBusy(btn, false);
    }
  });
  panel.append(form);
  return panel;
}

function managePanel(item, isOwner) {
  const select = el('select', { id: 'status-select', 'aria-label': 'Listing status' },
    ['open', 'resolved', 'archived'].map((s) => el('option', { value: s, selected: s === item.status }, s)));
  select.addEventListener('change', async () => {
    try { await api(`/items/${item.id}/status`, { method: 'PATCH', body: { status: select.value } }); toast('Status updated.'); load(); }
    catch (err) { toast(err.message, 'err'); select.value = item.status; }
  });
  const del = el('button', { class: 'btn btn-danger btn-sm', type: 'button' }, 'Delete');
  del.addEventListener('click', async () => {
    if (!confirm('Delete this listing and all its claims? This cannot be undone.')) return;
    try { await api(`/items/${item.id}`, { method: 'DELETE' }); toast('Listing deleted.'); location.href = '/dashboard.html'; }
    catch (err) { toast(err.message, 'err'); }
  });
  return el('section', { class: 'panel', 'aria-labelledby': 'manage-h' },
    el('h2', { id: 'manage-h' }, isOwner ? 'Manage your listing' : 'Admin controls'),
    el('div', { class: 'field' }, el('label', { for: 'status-select' }, 'Status'), select),
    el('div', { class: 'row' },
      el('a', { class: 'btn btn-outline btn-sm', href: `/report.html?edit=${item.id}` }, 'Edit'), del,
      isOwner ? el('a', { class: 'btn btn-sm', href: '/dashboard.html#received' }, 'Review claims') : null));
}

load();
