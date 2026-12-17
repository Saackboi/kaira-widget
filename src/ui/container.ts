// Panel open/close, focus/keyboard management, click-outside logic, and DOM builders.
// All visual styles are in ui/styles.css.

import { PREFIX, el } from '../state';
import { LANG } from '../lang';

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'select:not([disabled])',
  'input:not([disabled])',
  'a[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

let lastFocusedTrigger: HTMLElement | null = null;

export function isPanelOpen(): boolean {
  return !!el.panel?.classList.contains(`${PREFIX}-panel--open`);
}

function getPanelFocusable(): HTMLElement[] {
  if (!el.panel) return [];
  return Array.from(el.panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (node) => !node.hasAttribute('hidden') && !node.closest('[inert]'),
  );
}

export function openPanel(): void {
  if (!el.panel || !el.btn || isPanelOpen()) return;

  const shadowRoot = el.panel.getRootNode() as ShadowRoot | Document;
  const shadowActive = 'activeElement' in shadowRoot ? (shadowRoot.activeElement as HTMLElement | null) : null;
  const docActive = document.activeElement as HTMLElement | null;
  const host = document.getElementById('kaira-host');
  const active = shadowActive || (docActive && docActive !== host ? docActive : null);
  lastFocusedTrigger = active && active !== document.body ? active : el.btn;

  el.panel.removeAttribute('inert');
  el.panel.removeAttribute('aria-hidden');
  el.panel.classList.add(`${PREFIX}-panel--open`);

  el.btn.setAttribute('aria-expanded', 'true');
  el.btn.setAttribute('aria-hidden', 'true');
  el.btn.setAttribute('inert', '');
  el.btn.classList.add('is-hidden');

  if (el.backdrop) {
    el.backdrop.classList.add('is-open');
  }

  // Move focus into the panel immediately with the open transition.
  el.panel.focus({ preventScroll: true });
}

export function closePanel(restoreFocus = true): void {
  if (!el.panel || !el.btn || !isPanelOpen()) return;

  const shadowRoot = el.panel.getRootNode() as ShadowRoot | Document;
  const focusWasInside =
    el.panel.contains(document.activeElement) ||
    ('activeElement' in shadowRoot && shadowRoot.activeElement !== null && el.panel.contains(shadowRoot.activeElement));

  el.panel.classList.remove(`${PREFIX}-panel--open`);
  el.panel.setAttribute('inert', '');
  el.panel.setAttribute('aria-hidden', 'true');

  el.btn.removeAttribute('inert');
  el.btn.removeAttribute('aria-hidden');
  el.btn.setAttribute('aria-expanded', 'false');
  el.btn.classList.remove('is-hidden');

  if (el.backdrop) {
    el.backdrop.classList.remove('is-open');
  }

  if (restoreFocus && focusWasInside) {
    const target = lastFocusedTrigger && lastFocusedTrigger.isConnected ? lastFocusedTrigger : el.btn;
    target.focus({ preventScroll: true });
  }
  lastFocusedTrigger = null;
}

export function togglePanel(): void {
  if (isPanelOpen()) {
    closePanel(true);
  } else {
    openPanel();
  }
}

export function handleOutsideClick(e: MouseEvent): void {
  if (!el.container || !el.panel || !isPanelOpen()) return;
  const host = document.getElementById('kaira-host');
  if (host && host.contains(e.target as Node)) return;
  closePanel(false);
}

export function handleKeyDown(e: KeyboardEvent): void {
  if (!isPanelOpen() || !el.panel) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closePanel(true);
    return;
  }

  if (e.key === 'Tab') {
    const focusables = getPanelFocusable();
    if (focusables.length === 0) {
      e.preventDefault();
      el.panel.focus({ preventScroll: true });
      return;
    }

    const shadowRoot = el.panel.getRootNode() as ShadowRoot | Document;
    const active = ('activeElement' in shadowRoot && shadowRoot.activeElement) || document.activeElement;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (e.shiftKey) {
      if (active === first || active === el.panel || !el.panel.contains(active as Node)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !el.panel.contains(active as Node)) {
      e.preventDefault();
      first.focus();
    }
  }
}

const logoMarkup = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160" class="kw-logo" aria-hidden="true">',
  '  <defs><linearGradient id="kg" x1="0%" y1="0%" x2="0%" y2="100%">',
  '    <stop offset="30%" stop-color="#1a1a1a"/>',
  '    <stop offset="100%" stop-color="var(--kw-accent, #306299)"/>',
  '  </linearGradient></defs>',
  '  <text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" font-family="Cinzel,serif" font-weight="900" font-size="90" letter-spacing="18" fill="url(#kg)">K A I R A</text>',
  '</svg>',
].join('\n');

export function buildContainer(siteKey: string): HTMLDivElement {
  const c = document.createElement('div');
  c.id = `${PREFIX}-container`;
  if (siteKey) c.dataset.siteKey = siteKey;
  return c;
}

export function buildButton(): HTMLButtonElement {
  const b = document.createElement('button');
  b.id = `${PREFIX}-btn`;
  b.type = 'button';
  b.setAttribute('aria-label', LANG.btnAriaLabel);
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', `${PREFIX}-panel`);
  b.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4" r="2"/><path d="M10 22l2-8 2 8"/><path d="M6 12h12"/><path d="M8 7l4 3 4-3"/></svg>';
  b.addEventListener('click', togglePanel);
  return b;
}

export function buildPanel(currentLang: string, onLangChange: (code: string) => void, logoUrl?: string): HTMLDivElement {
  const p = document.createElement('div');
  p.id = `${PREFIX}-panel`;
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-modal', 'true');
  p.setAttribute('aria-labelledby', `${PREFIX}-panel-title`);
  p.setAttribute('aria-label', LANG.panelAriaLabel);
  p.setAttribute('tabindex', '-1');
  p.setAttribute('inert', '');
  p.setAttribute('aria-hidden', 'true');

  // Header.
  const hdr = document.createElement('div');
  hdr.className = 'kw-hdr';

  const logo = logoUrl
    ? (() => { const img = document.createElement('img'); img.className = 'kw-logo'; img.src = logoUrl; img.alt = ''; img.setAttribute('aria-hidden', 'true'); return img; })()
    : new DOMParser().parseFromString(logoMarkup, 'image/svg+xml').documentElement as unknown as SVGElement;

  const tw = document.createElement('div');
  tw.className = 'kw-hdr-wrap';

  const title = document.createElement('h2');
  title.id = `${PREFIX}-panel-title`;
  title.className = 'kw-title';
  title.textContent = LANG.panelTitle;
  el.panelTitle = title;

  tw.appendChild(logo);
  tw.appendChild(title);

  // Language selector.
  const sel = document.createElement('select');
  sel.className = 'kw-lang';
  sel.setAttribute('aria-label', LANG.langSelectAriaLabel);
  for (const o of [{ v: 'en', t: 'EN' }, { v: 'es', t: 'ES' }]) {
    const opt = document.createElement('option');
    opt.value = o.v; opt.textContent = o.t;
    if (o.v === currentLang) opt.selected = true;
    sel.appendChild(opt);
  }
  sel.addEventListener('change', () => onLangChange(sel.value));
  el.langSelect = sel;

  const cb = document.createElement('button');
  cb.type = 'button';
  cb.className = 'kw-close';
  cb.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  cb.setAttribute('aria-label', LANG.closeBtnAriaLabel);
  cb.addEventListener('click', () => closePanel(true));
  el.closeBtn = cb;

  hdr.appendChild(tw);
  hdr.appendChild(sel);
  hdr.appendChild(cb);
  p.appendChild(hdr);

  // Body.
  const body = document.createElement('div');
  body.className = 'kw-body';
  p.appendChild(body);
  el.panelBody = body;

  return p;
}
