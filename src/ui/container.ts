// Panel open/close, focus/keyboard management, click-outside logic, and DOM builders.
// All visual styles are in ui/styles.css.

import { PREFIX, HINT_STORAGE_KEY, el, pref } from '../state';
import { LANG } from '../lang';
import { sanitizeLogoUrl } from '../theme';
import {
  clearSelectPopup,
  getInitialPanelFocus,
  handlePanelArrowNavigation,
  handlePanelTab,
  isInsideEditableTarget,
  isSelectPopupOpen,
} from './keyboard';

const HINT_START_DELAY_MS = 350;
const HINT_VISIBLE_MS = 3200;
const PANEL_OPEN_TRANSITION_MS = 280;
const PANEL_CLOSE_TRANSITION_MS = 200;
const PANEL_PRIME_IDLE_MS = 600;

let lastFocusedTrigger: HTMLElement | null = null;
let hintScheduledOrShown = false;
let hintStartTimer: number | null = null;
let hintCollapseTimer: number | null = null;
let transitionCleanupTimer: number | null = null;
let transitionToken = 0;

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform || navigator.platform || '';
  if (/mac/i.test(platform)) return true;
  return /macintosh|mac os x/i.test(navigator.userAgent || '');
}

export function getShortcutKeys(): string[] {
  return isMacPlatform() ? ['Option', 'Shift', 'A'] : ['Alt', 'Shift', 'A'];
}

export function getShortcutLabel(): string {
  return getShortcutKeys().join('+');
}

function renderShortcutHint(hint: HTMLElement): void {
  hint.textContent = '';
  const keys = getShortcutKeys();
  keys.forEach((key, index) => {
    if (index > 0) {
      const sep = document.createElement('span');
      sep.className = 'kw-btn-key-sep';
      sep.textContent = '+';
      hint.appendChild(sep);
    }
    const cap = document.createElement('kbd');
    cap.className = 'kw-btn-key';
    cap.textContent = key;
    hint.appendChild(cap);
  });
}

export function getLauncherAriaLabel(): string {
  return `${LANG.btnAriaLabel} (${getShortcutLabel()})`;
}

export function syncLauncherLabel(): void {
  if (!el.btn) return;
  el.btn.setAttribute('aria-label', getLauncherAriaLabel());
  const hint = el.btn.querySelector<HTMLElement>('.kw-btn-hint');
  if (hint) renderShortcutHint(hint);
}

function hasSeenShortcutHint(): boolean {
  if (hintScheduledOrShown) return true;
  try {
    if (localStorage.getItem(HINT_STORAGE_KEY) === '1') return true;
  } catch {
    // localStorage may throw in private or restricted environments
  }
  try {
    if (sessionStorage.getItem(HINT_STORAGE_KEY) === '1') return true;
  } catch {
    // sessionStorage may throw in private or restricted environments
  }
  return false;
}

function markShortcutHintSeen(): void {
  hintScheduledOrShown = true;
  try {
    localStorage.setItem(HINT_STORAGE_KEY, '1');
    return;
  } catch {
    // Fall back to sessionStorage when localStorage is unavailable
  }
  try {
    sessionStorage.setItem(HINT_STORAGE_KEY, '1');
  } catch {
    // Storage unavailable; in-memory flag still prevents duplicate init replay
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function dismissShortcutHint(): void {
  if (hintStartTimer !== null) {
    clearTimeout(hintStartTimer);
    hintStartTimer = null;
  }
  if (hintCollapseTimer !== null) {
    clearTimeout(hintCollapseTimer);
    hintCollapseTimer = null;
  }
  el.btn?.classList.remove('kw-btn--hint');
}

export function scheduleShortcutHint(): void {
  if (!el.btn || !el.container || isPanelOpen()) return;
  if (prefersReducedMotion() || pref.animations) return;
  if (hasSeenShortcutHint()) return;

  hintScheduledOrShown = true;
  hintStartTimer = window.setTimeout(() => {
    hintStartTimer = null;
    if (!el.btn || !el.btn.isConnected || isPanelOpen() || pref.animations || prefersReducedMotion()) return;
    markShortcutHintSeen();
    el.btn.classList.add('kw-btn--hint');
    hintCollapseTimer = window.setTimeout(() => {
      hintCollapseTimer = null;
      el.btn?.classList.remove('kw-btn--hint');
    }, HINT_VISIBLE_MS);
  }, HINT_START_DELAY_MS);
}

function setAnimatingClasses(active: boolean): void {
  el.panel?.classList.toggle(`${PREFIX}-panel--animating`, active);
  el.btn?.classList.toggle('is-animating', active);
  el.backdrop?.classList.toggle('is-animating', active);
}

export function clearPanelTransition(): void {
  transitionToken += 1;
  if (transitionCleanupTimer !== null) {
    clearTimeout(transitionCleanupTimer);
    transitionCleanupTimer = null;
  }
  setAnimatingClasses(false);
}

function scheduleTransitionCleanup(token: number, delayMs: number): void {
  if (transitionCleanupTimer !== null) {
    clearTimeout(transitionCleanupTimer);
  }
  transitionCleanupTimer = window.setTimeout(() => {
    if (token !== transitionToken) return;
    transitionCleanupTimer = null;
    setAnimatingClasses(false);
  }, delayMs);
}

function startPanelTransition(delayMs: number): void {
  if (prefersReducedMotion() || pref.animations) {
    clearPanelTransition();
    return;
  }
  transitionToken += 1;
  const token = transitionToken;
  setAnimatingClasses(true);
  scheduleTransitionCleanup(token, delayMs);
}

function primePanelMotion(): void {
  if (isPanelOpen()) return;
  startPanelTransition(PANEL_PRIME_IDLE_MS);
}

export function isPanelOpen(): boolean {
  return !!el.panel?.classList.contains(`${PREFIX}-panel--open`);
}

export function openPanel(): void {
  if (!el.panel || !el.btn || isPanelOpen()) return;

  dismissShortcutHint();
  startPanelTransition(PANEL_OPEN_TRANSITION_MS);

  const shadowRoot = el.panel.getRootNode() as ShadowRoot | Document;
  const shadowActive = 'activeElement' in shadowRoot ? (shadowRoot.activeElement as HTMLElement | null) : null;
  const docActive = document.activeElement as HTMLElement | null;
  const host = document.getElementById('kaira-host');
  const active = shadowActive || (docActive && docActive !== host ? docActive : null);
  lastFocusedTrigger = active && active !== document.body ? active : el.btn;

  el.panel.removeAttribute('inert');
  el.panel.removeAttribute('aria-hidden');
  if (el.panel.scrollTop !== 0) {
    el.panel.scrollTop = 0;
  }
  el.panel.classList.add(`${PREFIX}-panel--open`);

  el.btn.setAttribute('aria-expanded', 'true');
  el.btn.setAttribute('aria-hidden', 'true');
  el.btn.setAttribute('inert', '');
  el.btn.classList.add('is-hidden');

  if (el.backdrop) {
    el.backdrop.classList.add('is-open');
  }

  // Move focus directly to the first body control so Tab and arrow navigation work immediately.
  getInitialPanelFocus(el.panel).focus({ preventScroll: true });
}

export function closePanel(restoreFocus = true): void {
  if (!el.panel || !el.btn || !isPanelOpen()) return;
  clearSelectPopup();
  startPanelTransition(PANEL_CLOSE_TRANSITION_MS);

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

function isOpenShortcut(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.repeat) return false;
  if (e.isComposing || e.keyCode === 229) return false;
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return false;
  if (typeof e.getModifierState === 'function' && e.getModifierState('AltGraph')) return false;

  // Match physical KeyA as well so macOS Option+Shift+A (which produces e.key = "Å") works.
  if (e.code !== 'KeyA' && e.key.toLowerCase() !== 'a') return false;

  return !isInsideEditableTarget(e);
}

export function handleKeyDown(e: KeyboardEvent): void {
  if (!el.panel || !el.btn || !el.panel.isConnected || !el.btn.isConnected || el.btn.disabled) return;

  if (!isPanelOpen()) {
    if (isOpenShortcut(e)) {
      e.preventDefault();
      openPanel();
    }
    return;
  }

  if (e.key === 'Escape') {
    if (el.langSelect && isSelectPopupOpen(el.langSelect)) {
      clearSelectPopup(el.langSelect);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    closePanel(true);
    return;
  }

  if (e.key === 'Tab') {
    handlePanelTab(e, el.panel);
    return;
  }

  handlePanelArrowNavigation(e, el.panel);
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
  b.setAttribute('aria-label', getLauncherAriaLabel());
  b.setAttribute('aria-keyshortcuts', 'Alt+Shift+A');
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', `${PREFIX}-panel`);

  const iconWrap = document.createElement('span');
  iconWrap.className = 'kw-btn-icon';
  iconWrap.setAttribute('aria-hidden', 'true');
  iconWrap.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4" r="2"/><path d="M10 22l2-8 2 8"/><path d="M6 12h12"/><path d="M8 7l4 3 4-3"/></svg>';

  const hintWrap = document.createElement('span');
  hintWrap.className = 'kw-btn-hint-wrap';
  hintWrap.setAttribute('aria-hidden', 'true');

  const hintInner = document.createElement('span');
  hintInner.className = 'kw-btn-hint-inner';

  const hint = document.createElement('kbd');
  hint.className = 'kw-btn-hint';
  renderShortcutHint(hint);
  hintInner.appendChild(hint);
  hintWrap.appendChild(hintInner);

  b.appendChild(iconWrap);
  b.appendChild(hintWrap);
  b.addEventListener('pointerdown', primePanelMotion, { passive: true });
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

  const handlePanelTransitionEnd = (e: TransitionEvent) => {
    if (e.target !== p) return;
    if (e.propertyName !== 'transform' && e.propertyName !== 'opacity') return;
    if (typeof p.getAnimations === 'function') {
      if (p.getAnimations().some((anim) => anim.playState === 'running')) return;
      clearPanelTransition();
      return;
    }
    if (e.propertyName === 'transform') {
      clearPanelTransition();
    }
  };
  p.addEventListener('transitionend', handlePanelTransitionEnd);
  p.addEventListener('transitioncancel', (e) => {
    if (e.target !== p) return;
    if (typeof p.getAnimations === 'function' && p.getAnimations().some((anim) => anim.playState === 'running')) {
      return;
    }
    clearPanelTransition();
  });

  // Header.
  const hdr = document.createElement('div');
  hdr.className = 'kw-hdr';

  const safeLogoUrl = logoUrl ? sanitizeLogoUrl(logoUrl) : null;
  const logo = safeLogoUrl
    ? (() => { const img = document.createElement('img'); img.className = 'kw-logo'; img.src = safeLogoUrl; img.alt = ''; img.setAttribute('aria-hidden', 'true'); return img; })()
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
  sel.addEventListener('change', () => {
    clearSelectPopup(sel);
    onLangChange(sel.value);
  });
  sel.addEventListener('blur', () => clearSelectPopup(sel));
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
