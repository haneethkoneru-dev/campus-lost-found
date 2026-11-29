import { api } from './api.js';
import { renderChrome } from './nav.js';
import { $, clear, itemCard, loading, emptyState } from './ui.js';

renderChrome();

$('#home-search').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('#home-q').value.trim();
  const type = $('#home-type').value;
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (type) params.set('type', type);
  location.href = `/items.html${params.toString() ? '?' + params : ''}`;
});

async function load() {
  const grid = clear($('#recent'));
  grid.append(loading('Loading recent reports…'));
  try {
    const [{ items }, meta] = await Promise.all([api('/items?limit=8&sort=newest'), api('/meta')]);
    clear(grid);
    if (!items.length) grid.replaceWith(emptyState('No items reported yet. Be the first to report one!'));
    else items.forEach((i) => grid.append(itemCard(i)));
    $('#stat-open').textContent = meta.counts.open;
    $('#stat-resolved').textContent = meta.counts.resolved;
  } catch (err) {
    clear(grid).append(emptyState(`Could not load items: ${err.message}`));
  }
}
load();
