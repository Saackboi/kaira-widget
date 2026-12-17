import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

function cleanupWidget(): void {
  document.getElementById('kaira-host')?.remove();
  document.getElementById('kaira-backdrop')?.remove();
  document.getElementById('kaira-styles-global')?.remove();
  document.getElementById('kaira-focus-overlay')?.remove();
  document.getElementById('kaira-filter-overlay')?.remove();
  document.documentElement.className = '';
}

function getRoot(): ShadowRoot {
  const host = document.getElementById('kaira-host');
  if (!host?.shadowRoot) throw new Error('Widget shadowRoot missing');
  return host.shadowRoot;
}

async function bootWidget(): Promise<void> {
  vi.resetModules();
  await import('../src/index.ts');
}

describe('Keyboard shortcut & discoverability', () => {
  const originalPlatform = Object.getOwnPropertyDescriptor(Navigator.prototype, 'platform');
  const originalUserAgentData = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgentData');
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    cleanupWidget();
    localStorage.clear();
    sessionStorage.clear();
    document.body.innerHTML = '';
    vi.useFakeTimers();
    Object.defineProperty(navigator, 'platform', { value: 'Win32', configurable: true });
    Object.defineProperty(navigator, 'userAgentData', { value: undefined, configurable: true });
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    cleanupWidget();
    if (originalPlatform) Object.defineProperty(Navigator.prototype, 'platform', originalPlatform);
    if (originalUserAgentData) Object.defineProperty(Navigator.prototype, 'userAgentData', originalUserAgentData);
    window.matchMedia = originalMatchMedia;
  });

  it('opens panel with Alt+Shift+A, focuses panel, navigates with Tab, and restores focus on Escape', async () => {
    await bootWidget();
    const trigger = document.createElement('button');
    trigger.textContent = 'Page button';
    document.body.appendChild(trigger);
    trigger.focus();

    const root = getRoot();
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;

    const event = new KeyboardEvent('keydown', {
      key: 'A',
      code: 'KeyA',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    const stopSpy = vi.spyOn(event, 'stopPropagation');
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(stopSpy).not.toHaveBeenCalled();
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(root.activeElement).toBe(panel);

    // Tab moves into panel focusables
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(panel.contains(root.activeElement)).toBe(true);

    // Escape closes and restores focus to the page trigger
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('supports macOS Option+Shift+A event mapping (e.code KeyA with composed e.key)', async () => {
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
    await bootWidget();

    const root = getRoot();
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    const event = new KeyboardEvent('keydown', {
      key: 'Å',
      code: 'KeyA',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
  });

  it('guards against modifier collisions, defaultPrevented, repeat, composition, and panel-already-open', async () => {
    await bootWidget();
    const root = getRoot();
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    const ignoredEvents: KeyboardEvent[] = [
      new KeyboardEvent('keydown', { key: 'a', code: 'KeyA', altKey: true, shiftKey: false, bubbles: true, cancelable: true }),
      new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: false, shiftKey: true, bubbles: true, cancelable: true }),
      new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, ctrlKey: true, bubbles: true, cancelable: true }),
      new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, metaKey: true, bubbles: true, cancelable: true }),
      new KeyboardEvent('keydown', { key: 'B', code: 'KeyB', altKey: true, shiftKey: true, bubbles: true, cancelable: true }),
      new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, repeat: true, bubbles: true, cancelable: true }),
      new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, isComposing: true, bubbles: true, cancelable: true }),
    ];

    // Legacy IME keyCode 229
    const imeEvent = new KeyboardEvent('keydown', { key: 'Process', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true });
    Object.defineProperty(imeEvent, 'keyCode', { value: 229 });
    ignoredEvents.push(imeEvent);

    // Already defaultPrevented
    const prePrevented = new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true });
    prePrevented.preventDefault();

    for (const ev of ignoredEvents) {
      const stopSpy = vi.spyOn(ev, 'stopPropagation');
      document.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(false);
      expect(stopSpy).not.toHaveBeenCalled();
      expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    }

    document.dispatchEvent(prePrevented);
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);

    // Open once, then pressing shortcut again does nothing
    const openEv = new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(openEv);
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);

    const whileOpenEv = new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(whileOpenEv);
    expect(whileOpenEv.defaultPrevented).toBe(false);
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
  });

  it('guards against input, textarea, select, contenteditable, and editable ARIA roles (including shadow DOM)', async () => {
    await bootWidget();
    const root = getRoot();
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    const editableTargets: HTMLElement[] = [];

    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const ceDiv = document.createElement('div');
    ceDiv.setAttribute('contenteditable', 'true');
    const ceInner = document.createElement('span');
    ceDiv.appendChild(ceInner);

    const roleTextbox = document.createElement('div');
    roleTextbox.setAttribute('role', 'textbox');
    const roleCombobox = document.createElement('div');
    roleCombobox.setAttribute('role', 'combobox');

    editableTargets.push(input, textarea, select, ceDiv, roleTextbox, roleCombobox);

    for (const target of editableTargets) {
      document.body.appendChild(target);
    }
    editableTargets.push(ceInner);

    for (const target of editableTargets) {
      const ev = new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true });
      target.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(false);
      expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    }

    // Shadow DOM input
    const shadowHost = document.createElement('div');
    const shadow = shadowHost.attachShadow({ mode: 'open' });
    const shadowInput = document.createElement('input');
    shadow.appendChild(shadowInput);
    document.body.appendChild(shadowHost);

    const shadowEv = new KeyboardEvent('keydown', {
      key: 'A',
      code: 'KeyA',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    shadowInput.dispatchEvent(shadowEv);
    expect(shadowEv.defaultPrevented).toBe(false);
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);

    // contenteditable="false" inside contenteditable="true" IS allowed
    const ceFalse = document.createElement('div');
    ceFalse.setAttribute('contenteditable', 'false');
    ceDiv.appendChild(ceFalse);
    const allowedEv = new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true });
    ceFalse.dispatchEvent(allowedEv);
    expect(allowedEv.defaultPrevented).toBe(true);
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
  });

  it('does nothing when widget is unavailable (detached or disabled launcher)', async () => {
    await bootWidget();
    const root = getRoot();
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    btn.disabled = true;
    const ev1 = new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(ev1);
    expect(ev1.defaultPrevented).toBe(false);
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);

    btn.disabled = false;
    document.getElementById('kaira-host')?.remove();
    const ev2 = new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(ev2);
    expect(ev2.defaultPrevented).toBe(false);
  });

  it('renders OS-appropriate shortcut hints and localized EN/ES accessible names', async () => {
    // Windows/Linux
    await bootWidget();
    let root = getRoot();
    let btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    expect(btn.getAttribute('aria-label')).toBe('Accessibility options (Alt+Shift+A)');
    expect(btn.getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+A');
    const hintEl = btn.querySelector('.kw-btn-hint');
    expect(hintEl?.tagName).toBe('KBD');
    expect(hintEl?.getAttribute('tabindex')).toBeNull();
    expect(hintEl?.textContent).toBe('Alt+Shift+A');
    expect(btn.querySelector('.kw-btn-hint-wrap')?.getAttribute('aria-hidden')).toBe('true');

    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;
    langSelect.value = 'es';
    langSelect.dispatchEvent(new Event('change'));
    expect(btn.getAttribute('aria-label')).toBe('Opciones de accesibilidad (Alt+Shift+A)');

    // macOS
    cleanupWidget();
    localStorage.clear();
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
    await bootWidget();
    root = getRoot();
    btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    expect(btn.getAttribute('aria-label')).toBe('Accessibility options (Option+Shift+A)');
    expect(btn.querySelector('.kw-btn-hint')?.textContent).toBe('Option+Shift+A');

    const macLang = root.querySelector('.kw-lang') as HTMLSelectElement;
    macLang.value = 'es';
    macLang.dispatchEvent(new Event('change'));
    expect(btn.getAttribute('aria-label')).toBe('Opciones de accesibilidad (Option+Shift+A)');
  });

  it('plays one-time hint animation on initial load without opening panel or stealing focus, and skips on reload or duplicate init', async () => {
    await bootWidget();
    const root = getRoot();
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    expect(btn.classList.contains('kw-btn--hint')).toBe(false);
    vi.advanceTimersByTime(400);

    expect(btn.classList.contains('kw-btn--hint')).toBe(true);
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    expect(document.activeElement).toBe(document.body);
    expect(localStorage.getItem('kaira-shortcut-hint-seen')).toBe('1');
    expect(localStorage.getItem('kaira-prefs')).toBeNull();

    vi.advanceTimersByTime(3300);
    expect(btn.classList.contains('kw-btn--hint')).toBe(false);

    // Simulated page reload -> should NOT replay hint
    cleanupWidget();
    await bootWidget();
    const reloadedBtn = getRoot().getElementById('kaira-btn') as HTMLButtonElement;
    vi.advanceTimersByTime(4000);
    expect(reloadedBtn.classList.contains('kw-btn--hint')).toBe(false);

    // Simulated SPA duplicate init -> still 1 host and no replay
    const url = new URL('../src/index.ts', import.meta.url);
    url.searchParams.set('spa', String(Date.now()));
    await import(/* @vite-ignore */ url.pathname + url.search);
    vi.advanceTimersByTime(4000);
    expect(document.querySelectorAll('#kaira-host').length).toBe(1);
    expect(reloadedBtn.classList.contains('kw-btn--hint')).toBe(false);
  });

  it('honors prefers-reduced-motion and KAIRA Pause Animations toggled mid-hint', async () => {
    // prefers-reduced-motion: reduce
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    await bootWidget();
    let btn = getRoot().getElementById('kaira-btn') as HTMLButtonElement;
    vi.advanceTimersByTime(1000);
    expect(btn.classList.contains('kw-btn--hint')).toBe(false);

    // Normal motion, then Pause Animations toggled mid-hint
    cleanupWidget();
    localStorage.clear();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    await bootWidget();
    const root = getRoot();
    btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    vi.advanceTimersByTime(400);
    expect(btn.classList.contains('kw-btn--hint')).toBe(true);

    const animTile = root.querySelector('[data-control="animations"]') as HTMLButtonElement;
    animTile.click();
    expect(btn.classList.contains('kw-btn--hint')).toBe(false);
  });

  it('includes hint and forced-colors styles via adoptedStyleSheets without inline style fallback', async () => {
    const sheets: Array<{ cssText: string; replaceSync: (t: string) => void }> = [];
    class MockCSSStyleSheet {
      cssText = '';
      replaceSync(text: string): void {
        this.cssText = text;
        sheets.push(this);
      }
    }
    const origShadowDesc = Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'adoptedStyleSheets');
    const origDocDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'adoptedStyleSheets');
    vi.stubGlobal('CSSStyleSheet', MockCSSStyleSheet);
    Object.defineProperty(ShadowRoot.prototype, 'adoptedStyleSheets', {
      configurable: true,
      get() { return []; },
      set() {},
    });
    Object.defineProperty(Document.prototype, 'adoptedStyleSheets', {
      configurable: true,
      get() { return []; },
      set() {},
    });

    try {
      await bootWidget();
      const root = getRoot();
      expect(root.querySelector('style')).toBeNull();
      expect(document.getElementById('kaira-styles-global')).toBeNull();
      expect(sheets.length).toBeGreaterThanOrEqual(2);

      const cssSource = readFileSync(resolve(process.cwd(), 'src/ui/styles.css'), 'utf8');
      expect(cssSource).toContain('.kw-btn-hint');
      expect(cssSource).toContain('.kw-btn-hint-inner');
      expect(cssSource).toContain('grid-template-columns: 0fr');
      expect(cssSource).toContain('grid-template-columns: 1fr');
      expect(cssSource).toContain('#kaira-btn.kw-btn--hint');
      expect(cssSource).toContain('forced-colors: active');
      expect(cssSource).toContain('prefers-reduced-motion: reduce');
    } finally {
      if (origShadowDesc) Object.defineProperty(ShadowRoot.prototype, 'adoptedStyleSheets', origShadowDesc);
      else delete (ShadowRoot.prototype as unknown as Record<string, unknown>).adoptedStyleSheets;
      if (origDocDesc) Object.defineProperty(Document.prototype, 'adoptedStyleSheets', origDocDesc);
      else delete (Document.prototype as unknown as Record<string, unknown>).adoptedStyleSheets;
    }
  });

  it('remains usable when localStorage and sessionStorage throw', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });

    await bootWidget();
    const root = getRoot();
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    vi.advanceTimersByTime(400);
    expect(root.getElementById('kaira-btn')?.classList.contains('kw-btn--hint')).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);

    // Next fresh page load is NOT silently suppressed forever when storage fails
    cleanupWidget();
    await bootWidget();
    vi.advanceTimersByTime(400);
    expect(getRoot().getElementById('kaira-btn')?.classList.contains('kw-btn--hint')).toBe(true);
  });
});
