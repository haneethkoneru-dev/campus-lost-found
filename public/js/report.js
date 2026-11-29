// Report lost/found item (create + edit) with image compression and live duplicate alerts
import { api, ApiError } from './api.js';
import { requireLogin } from './auth.js';
import { renderChrome } from './nav.js';
import { $, el, clear, fmtDate, showFieldErrors, setBusy, toast, typeBadge } from './ui.js';

renderChrome();

const form = $('#report-form');
const editId = new URLSearchParams(location.search).get('edit');
let imageDataUrl = null;

async function init() {
  const meta = await api('/meta').catch(() => ({ categories: [], locations: [] }));
  for (const c of meta.categories) form.elements.category.append(el('option', { value: c }, c));
  for (const l of meta.locations) form.elements.location.append(el('option', { value: l }, l));
  form.elements.date.max = new Date().toISOString().slice(0, 10);
  form.elements.date.value = form.elements.date.max;

  if (editId) {
    $('#page-title').textContent = 'Edit your listing';
    $('#submit-btn').textContent = 'Save changes';
    try {
      const { item } = await api(`/items/${encodeURIComponent(editId)}`);
      for (const k of ['title', 'category', 'location', 'description']) form.elements[k].value = item[k];
      form.elements.date.value = item.date.slice(0, 10);
      form.elements.type.value = item.type;
      if (item.imageUrl) $('#img-preview').replaceChildren(el('img', { class: 'img-preview', src: item.imageUrl, alt: 'Current photo' }));
    } catch (err) { toast(err.message, 'err'); }
  }
  const pre = new URLSearchParams(location.search).get('type');
  if (!editId && (pre === 'lost' || pre === 'found')) form.elements.type.value = pre;
  checkDuplicates();
}

// ---- Image: validate type/size, resize to max 900px, convert to JPEG data URL ----
form.elements.image.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  const slot = $('#img-preview');
  clear(slot);
  imageDataUrl = null;
  showFieldErrors(form, {});
  if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return showFieldErrors(form, { image: 'Only JPG, PNG or WebP images are allowed.' });
  if (file.size > 8 * 1024 * 1024) return showFieldErrors(form, { image: 'Image is too large (max 8 MB).' });
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    imageDataUrl = canvas.toDataURL('image/jpeg', 0.8);
    slot.append(el('img', { class: 'img-preview', src: imageDataUrl, alt: 'Selected photo preview' }));
  } catch { showFieldErrors(form, { image: 'Could not read this image. Try another file.' }); }
});

// ---- CUSTOM FEATURE: duplicate-item alert (debounced) ----
let timer;
async function checkDuplicates() {
  const box = $('#dup-box');
  const title = form.elements.title.value.trim();
  const { category, location, date, type } = form.elements;
  if (title.length < 3 || !category.value || !location.value) return clear(box);
  const p = new URLSearchParams({ title, category: category.value, location: location.value, date: date.value, type: type.value });
  if (editId) p.set('exclude', editId);
  try {
    const { matches } = await api(`/items/duplicates?${p}`);
    clear(box);
    if (!matches.length) return;
    const dups = matches.some((m) => m.relation === 'possible_duplicate');
    box.append(el('div', { class: `alert ${dups ? 'alert-warn' : 'alert-info'}`, role: 'status' },
      el('strong', {}, dups ? '⚠ Similar listings already exist - is yours a duplicate?' : '💡 Possible matches found - this may already be on the portal!'),
      el('ul', {}, matches.map((m) => el('li', {},
        el('span', {}, typeBadge(m.item.type), ' ', m.item.title, ` · ${m.item.location} · ${fmtDate(m.item.date)}`),
        el('span', {}, el('span', { class: 'small muted' }, `${m.score}% match `), el('a', { class: 'btn btn-outline btn-sm', href: `/item.html?id=${m.item.id}`, target: '_blank', rel: 'noopener' }, 'View')))))));
  } catch { /* alert is optional - ignore errors */ }
}
for (const name of ['title', 'category', 'location', 'date']) {
  form.elements[name].addEventListener(name === 'title' ? 'input' : 'change', () => { clearTimeout(timer); timer = setTimeout(checkDuplicates, 500); });
}

// ---- Submit ----
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const alertBox = $('#form-alert');
  alertBox.hidden = true;
  const body = {
    type: form.elements.type.value,
    title: form.elements.title.value.trim(),
    category: form.elements.category.value,
    location: form.elements.location.value,
    date: form.elements.date.value,
    description: form.elements.description.value.trim()
  };
  if (imageDataUrl) body.image = imageDataUrl;

  const errors = {};
  if (body.title.length < 3) errors.title = 'Item name must be at least 3 characters.';
  if (!body.category) errors.category = 'Choose a category.';
  if (!body.location) errors.location = 'Choose where it was lost/found.';
  if (!body.date) errors.date = 'Choose a date.';
  if (body.description.length < 10) errors.description = 'Description must be at least 10 characters.';
  showFieldErrors(form, errors);
  if (Object.keys(errors).length) return;

  const btn = $('#submit-btn');
  setBusy(btn, true, 'Saving…');
  try {
    const data = editId
      ? await api(`/items/${encodeURIComponent(editId)}`, { method: 'PUT', body })
      : await api('/items', { method: 'POST', body });
    toast(editId ? 'Listing updated.' : 'Report submitted!');
    if (!editId && data.possibleMatches && data.possibleMatches.length) {
      sessionStorage.setItem('clf_matches', JSON.stringify(data.possibleMatches));
    }
    location.href = `/item.html?id=${data.item.id}`;
  } catch (err) {
    showFieldErrors(form, err.errors);
    alertBox.textContent = err.message; alertBox.hidden = false;
    setBusy(btn, false);
  }
});

// radio buttons: 'change' on the group
form.querySelectorAll('input[name="type"]').forEach((r) => r.addEventListener('change', () => { clearTimeout(timer); timer = setTimeout(checkDuplicates, 300); }));

if (requireLogin()) init();
