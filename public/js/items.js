// Browse page: keyword search + filters (type, category, location) + sorting + pagination
import { api } from './api.js';
import { renderChrome } from './nav.js';
import { $, el, clear, itemCard, loading, emptyState } from './ui.js';

renderChrome();
const form = $('#filters');
const grid = $('#results');
const summary = $('#summary');
const pager = $('#pager');
let page = 1;

function readUrl() {
  const p = new URLSearchParams(location.search);
  for (const name of ['q', 'type', 'category', 'location', 'sort', 'status']) {
    if (p.get(name) && form.elements[name]) form.elements[name].value = p.get(name);
  }
  page = parseInt(p.get('page'), 10) || 1;
}

function currentParams() {
  const p = new URLSearchParams();
  for (const name of ['q', 'type', 'category', 'location', 'sort', 'status']) {
    const v = form.elements[name].value.trim();
    if (v) p.set(name, v);
  }
  return p;
}

async function load() {
  const params = currentParams();
  history.replaceState(null, '', `${location.pathname}${params.toString() ? '?' + params : ''}${page > 1 ? (params.toString() ? '&' : '?') + 'page=' + page : ''}`);
  params.set('page', page);
  params.set('limit', 12);
  clear(grid).append(loading('Searching…'));
  try {
    const data = await api(`/items?${params}`);
    clear(grid);
    summary.textContent = `${data.total} item${data.total === 1 ? '' : 's'} found`;
    if (!data.items.length) {
      grid.classList.remove('grid');
      grid.append(emptyState('No items match your search. Try different keywords or clear the filters.'));
    } else {
      grid.classList.add('grid');
      data.items.forEach((i) => grid.append(itemCard(i)));
    }
    clear(pager);
    if (data.pages > 1) {
      pager.append(
        el('button', { class: 'btn btn-outline btn-sm', type: 'button', disabled: page <= 1, onclick: () => { page--; load(); scrollTo(0, 0); } }, '← Previous'),
        el('span', { class: 'muted' }, `Page ${data.page} of ${data.pages}`),
        el('button', { class: 'btn btn-outline btn-sm', type: 'button', disabled: page >= data.pages, onclick: () => { page++; load(); scrollTo(0, 0); } }, 'Next →'));
    }
  } catch (err) {
    clear(grid).append(emptyState(`Error: ${err.message}`));
  }
}

async function init() {
  try {
    const meta = await api('/meta');
    for (const c of meta.categories) $('#f-category').append(el('option', { value: c }, c));
    for (const l of meta.locations) $('#f-location').append(el('option', { value: l }, l));
  } catch { /* filters still work with free text */ }
  readUrl();
  load();
}

let timer;
form.addEventListener('submit', (e) => { e.preventDefault(); page = 1; load(); });
form.addEventListener('change', () => { page = 1; load(); });
form.elements.q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { page = 1; load(); }, 400); });
$('#reset').addEventListener('click', () => { form.reset(); page = 1; load(); });
init();
