// Builds the shared header + footer on every page.
import { session } from './api.js';
import { logout } from './auth.js';
import { el } from './ui.js';

export function renderChrome() {
  const user = session.token ? session.user : null;
  const path = location.pathname;
  const link = (href, text, cls) => el('li', {}, el('a', { href, class: cls, 'aria-current': path === href ? 'page' : null }, text));

  const links = el('ul', { class: 'nav-links', id: 'nav-links' },
    link('/', 'Home'), link('/items.html', 'Browse Items'), link('/report.html', 'Report Item'));
  if (user) {
    links.append(link('/dashboard.html', 'My Dashboard'));
    if (user.role === 'admin') links.append(link('/admin.html', 'Admin'));
    links.append(el('li', { class: 'nav-user' }, `Hi, ${user.name.split(' ')[0]}`));
    links.append(el('li', {}, el('button', { class: 'link', type: 'button', onclick: logout }, 'Log out')));
  } else {
    links.append(link('/login.html', 'Log in'), link('/register.html', 'Sign up', 'nav-cta'));
  }

  const toggle = el('button', { class: 'nav-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'nav-links' }, '☰ Menu');
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  const header = document.getElementById('site-header');
  if (header) {
    header.replaceChildren(el('div', { class: 'container nav-bar-wrap' },
      el('a', { class: 'brand', href: '/' }, el('span', { class: 'logo', 'aria-hidden': 'true' }, '🔎'), 'Campus Lost & Found'),
      toggle, el('nav', { 'aria-label': 'Main', style: 'display:contents' }, links)));
  }
  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.className = 'site-footer';
    footer.replaceChildren(el('div', { class: 'container' },
      el('p', { style: 'margin:0' }, '© 2026 Campus Lost & Found Portal · Sai University · Web Technology and Internet Programming project')));
  }
}
