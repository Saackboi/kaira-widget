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
    const firstProfile = root.querySelector('.kw-prof-tile') as HTMLButtonElement;
    expect(root.activeElement).toBe(firstProfile);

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
    expect(Array.from(btn.querySelectorAll('.kw-btn-key')).map((k) => k.textContent)).toEqual(['Alt', 'Shift', 'A']);
    expect(Array.from(btn.querySelectorAll('.kw-btn-key-sep')).map((s) => s.textContent)).toEqual(['+', '+']);
    expect(btn.querySelectorAll('.kw-btn-key[tabindex], .kw-btn-key-sep[tabindex]').length).toBe(0);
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
    expect(Array.from(btn.querySelectorAll('.kw-btn-key')).map((k) => k.textContent)).toEqual(['Option', 'Shift', 'A']);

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
      expect(cssSource).toContain('.kw-btn-key');
      expect(cssSource).toContain('.kw-btn-key-sep');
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

  it('supports spatial arrow-key navigation across grids, Home/End, boundaries, and responsive columns', async () => {
    await bootWidget();
    const root = getRoot();
    const profiles = Array.from(root.querySelectorAll('.kw-prof-tile')) as HTMLButtonElement[];
    const resetBtn = root.querySelector('.kw-reset') as HTMLButtonElement;
    const sectionGrids = Array.from(root.querySelectorAll('.kw-section-grid')) as HTMLElement[];
    const visionTiles = Array.from(sectionGrids[0].querySelectorAll('.kw-tile')) as HTMLButtonElement[];

    // Open via shortcut -> focuses first profile tile
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(profiles[0]);

    // Left at start boundary stays on profiles[0]
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(profiles[0]);

    // Right moves across 2x2 profiles grid
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(profiles[1]);

    // Down moves to second row (profiles[3])
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(profiles[3]);

    // Home / End within grid
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(profiles[0]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(profiles[3]);

    // Down from bottom row of profiles moves to Reset All, then into Vision grid
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(resetBtn);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(visionTiles[0]);

    // Desktop 4-column fallback: ArrowDown from index 0 moves to index 4 (if present)
    if (visionTiles.length > 4) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      expect(root.activeElement).toBe(visionTiles[4]);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
      expect(root.activeElement).toBe(visionTiles[0]);
    }

    // Mobile 3-column fallback (<= 420px): ArrowDown from index 0 moves to index 3
    const origInnerWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    try {
      visionTiles[0].focus();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      expect(root.activeElement).toBe(visionTiles[3]);
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: origInnerWidth, configurable: true });
    }
  });

  it('does not intercept arrow keys on select/inputs or outside the widget, and wraps Tab/Shift+Tab', async () => {
    await bootWidget();
    const root = getRoot();
    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;
    const allButtons = Array.from(root.querySelectorAll('#kaira-panel button')) as HTMLButtonElement[];
    const lastBtn = allButtons[allButtons.length - 1];

    // Outside widget while closed: arrow keys not intercepted
    const outsideInput = document.createElement('input');
    document.body.appendChild(outsideInput);
    outsideInput.focus();
    const outsideArrow = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    outsideInput.dispatchEvent(outsideArrow);
    expect(outsideArrow.defaultPrevented).toBe(false);

    // Open widget
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', code: 'KeyA', altKey: true, shiftKey: true, bubbles: true, cancelable: true }));

    // Closed <select class="kw-lang">: arrow keys navigate out without mutating selection
    langSelect.focus();
    const closedDown = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    document.dispatchEvent(closedDown);
    expect(closedDown.defaultPrevented).toBe(true);
    expect(root.activeElement).not.toBe(langSelect);

    langSelect.focus();
    const closedRight = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    document.dispatchEvent(closedRight);
    expect(closedRight.defaultPrevented).toBe(true);
    expect(root.activeElement).toBe(root.querySelector('.kw-close'));

    // Open <select class="kw-lang"> via Space: native ArrowDown/ArrowUp are NOT intercepted, and Escape closes popup only
    langSelect.focus();
    langSelect.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, composed: true, cancelable: true }));
    const openDown = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true, cancelable: true });
    langSelect.dispatchEvent(openDown);
    expect(openDown.defaultPrevented).toBe(false);
    const openUp = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, composed: true, cancelable: true });
    langSelect.dispatchEvent(openUp);
    expect(openUp.defaultPrevented).toBe(false);

    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);

    // ArrowUp from top row of profiles reaches header controls (.kw-lang and .kw-close)
    const profiles = Array.from(root.querySelectorAll('.kw-prof-tile')) as HTMLButtonElement[];
    const closeBtn = root.querySelector('.kw-close') as HTMLButtonElement;
    profiles[0].focus();
    const upToLang = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
    document.dispatchEvent(upToLang);
    expect(upToLang.defaultPrevented).toBe(true);
    expect(root.activeElement).toBe(langSelect);

    profiles[1].focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(closeBtn);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(langSelect);

    closeBtn.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(root.activeElement).toBe(profiles[1]);

    // Shift+Tab from first focusable (langSelect) wraps to last focusable
    langSelect.focus();
    const shiftTab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(shiftTab);
    expect(shiftTab.defaultPrevented).toBe(true);
    expect(root.activeElement).toBe(lastBtn);

    // Tab from last focusable wraps to first focusable (langSelect)
    const forwardTab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(forwardTab);
    expect(forwardTab.defaultPrevented).toBe(true);
    expect(root.activeElement).toBe(langSelect);
  });
});
