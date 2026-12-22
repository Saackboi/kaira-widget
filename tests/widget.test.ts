import { describe, it, expect, beforeAll, vi } from 'vitest';

function getWidgetRoot(): ShadowRoot | null {
  const host = document.getElementById('kaira-host');
  return host?.shadowRoot ?? null;
}

beforeAll(async () => {
  const existing = document.getElementById('kaira-host');
  if (existing) existing.remove();
  document.documentElement.classList.remove(
    'kaira-contrast', 'kaira-paused', 'kaira-spacing',
    'kaira-monochrome', 'kaira-dark-contrast', 'kaira-saturation-low',
    'kaira-saturation-high', 'kaira-highlight-links', 'kaira-highlight-titles',
  );
  localStorage.clear();

  await import('../src/index.ts');
  await new Promise((r) => setImmediate(r));
});

describe('KAIRA Widget', () => {
  it('injects the container into the shadow DOM', () => {
    const root = getWidgetRoot();
    expect(root).not.toBeNull();
    const container = root!.getElementById('kaira-container');
    expect(container).not.toBeNull();
  });

  it('creates the floating button with correct label', () => {
    const root = getWidgetRoot()!;
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.getAttribute('aria-label')).toBe('Accessibility options (Alt+Shift+A)');
    expect(btn.getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+A');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });

  it('creates the panel with controls', () => {
    const root = getWidgetRoot()!;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    expect(panel).not.toBeNull();
    expect(panel.getAttribute('role')).toBe('dialog');
  });

  it('does not create a duplicate widget on re-init', async () => {
    const url = new URL('../src/index.ts', import.meta.url);
    url.searchParams.set('reinit', String(Date.now()));
    await import(/* @vite-ignore */ url.pathname + url.search);
    await new Promise((r) => setImmediate(r));

    const hosts = document.querySelectorAll('#kaira-host');
    expect(hosts.length).toBe(1);
  });

  it('toggles the panel open/close on button click', () => {
    const root = getWidgetRoot()!;
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(true);
    expect(panel.getAttribute('aria-hidden')).toBe('true');

    btn.click();
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(panel.hasAttribute('aria-hidden')).toBe(false);
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(btn.hasAttribute('inert')).toBe(true);

    const closeBtn = root.querySelector('.kw-close') as HTMLButtonElement;
    closeBtn.click();
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(true);
    expect(btn.hasAttribute('inert')).toBe(false);
  });

  it('closes on Escape and restores focus to launcher', () => {
    const root = getWidgetRoot()!;
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    btn.focus();
    btn.click();
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
    expect(root.activeElement).toBe(root.querySelector('.kw-prof-tile'));

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    expect(root.activeElement).toBe(btn);
  });

  it('exposes accessible names and toggle states on controls and language select', () => {
    const root = getWidgetRoot()!;
    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;
    expect(langSelect.getAttribute('aria-label')).toBe('Language');

    const contrastTile = root.querySelector('[data-control="contrast"]') as HTMLButtonElement;
    expect(contrastTile.getAttribute('aria-pressed')).toBe('false');
    contrastTile.click();
    expect(contrastTile.getAttribute('aria-pressed')).toBe('true');
    contrastTile.click();
    expect(contrastTile.getAttribute('aria-pressed')).toBe('false');

    const satTile = root.querySelector('[data-control="saturation"]') as HTMLButtonElement;
    expect(satTile.getAttribute('aria-label')).toBe('Saturation: Off');
    satTile.click();
    expect(satTile.getAttribute('aria-label')).toBe('Saturation: Low');
    satTile.click();
    satTile.click();
    expect(satTile.getAttribute('aria-label')).toBe('Saturation: Off');
  });

  it('syncs kaira-paused class onto widget container when Pause Animations toggles', () => {
    const root = getWidgetRoot()!;
    const container = root.getElementById('kaira-container')!;
    const animTile = root.querySelector('[data-control="animations"]') as HTMLButtonElement;

    expect(container.classList.contains('kaira-paused')).toBe(false);
    animTile.click();
    expect(container.classList.contains('kaira-paused')).toBe(true);
    animTile.click();
    expect(container.classList.contains('kaira-paused')).toBe(false);
  });
});

describe('Profiles', () => {
  it('renders experimental profile tiles in EN and ES', () => {
    const root = getWidgetRoot()!;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    expect(panel.textContent).toContain('Profiles (Experimental)');
    expect(panel.textContent).toContain('Seizure (Experimental)');
    expect(panel.textContent).toContain('Low Vision (Experimental)');
    expect(panel.textContent).toContain('ADHD (Experimental)');
    expect(panel.textContent).toContain('Dyslexia (Experimental)');

    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;
    langSelect.value = 'es';
    langSelect.dispatchEvent(new Event('change'));
    expect(panel.textContent).toContain('Perfiles (Experimental)');
    expect(panel.textContent).toContain('Convulsiones (Experimental)');
    expect(panel.textContent).toContain('Baja Visión (Experimental)');
    expect(panel.textContent).toContain('TDAH (Experimental)');
    expect(panel.textContent).toContain('Dislexia (Experimental)');

    langSelect.value = 'en';
    langSelect.dispatchEvent(new Event('change'));
  });

  it('renders reset all button', () => {
    const root = getWidgetRoot()!;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    expect(panel.textContent).toContain('Reset All');
  });

  it('restores prior text size baseline when switching from Low Vision to ADHD', () => {
    const root = getWidgetRoot()!;
    document.documentElement.style.fontSize = '15px';

    const lowVision = root.querySelector('[data-profile="lowVision"]') as HTMLButtonElement;
    const adhd = root.querySelector('[data-profile="adhd"]') as HTMLButtonElement;
    const reset = root.querySelector('.kw-reset') as HTMLButtonElement;

    lowVision.click();
    expect(document.documentElement.style.fontSize).toBe('18.75px');
    expect(root.querySelector('.kw-tsize-disp')?.textContent).toBe('2/3');
    expect(document.documentElement.classList.contains('kaira-contrast')).toBe(true);
    expect(document.documentElement.classList.contains('kaira-large-cursor')).toBe(false);

    adhd.click();
    expect(document.documentElement.style.fontSize).toBe('15px');
    expect(root.querySelector('.kw-tsize-disp')?.textContent).toBe('Off');
    expect(document.documentElement.classList.contains('kaira-contrast')).toBe(false);
    expect(document.documentElement.classList.contains('kaira-paused')).toBe(true);
    expect(lowVision.getAttribute('aria-pressed')).toBe('false');
    expect(adhd.getAttribute('aria-pressed')).toBe('true');

    reset.click();
    expect(document.documentElement.style.fontSize).toBe('15px');
    expect(document.documentElement.classList.contains('kaira-paused')).toBe(false);
    document.documentElement.style.fontSize = '';
  });

  it('enables simplified Super Focus and Pause Animations for ADHD profile without Highlight Titles', () => {
    const root = getWidgetRoot()!;
    const adhd = root.querySelector('[data-profile="adhd"]') as HTMLButtonElement;
    const superFocusTile = root.querySelector('[data-control="superFocus"]') as HTMLButtonElement;
    const reset = root.querySelector('.kw-reset') as HTMLButtonElement;

    adhd.click();
    expect(document.documentElement.classList.contains('kaira-super-focus')).toBe(true);
    expect(document.documentElement.classList.contains('kaira-paused')).toBe(true);
    expect(document.documentElement.classList.contains('kaira-highlight-titles')).toBe(false);
    expect(document.documentElement.classList.contains('kaira-highlight-links')).toBe(false);
    expect(superFocusTile.getAttribute('aria-pressed')).toBe('true');
    expect(document.getElementById('kaira-focus-overlay')).not.toBeNull();

    const saved = JSON.parse(localStorage.getItem('kaira-prefs') || '{}');
    expect(saved.activeProfile).toBe('adhd');
    expect(saved.superFocus).toBe(true);

    reset.click();
    expect(document.documentElement.classList.contains('kaira-super-focus')).toBe(false);
    expect(document.getElementById('kaira-focus-overlay')).toBeNull();
  });

  it('enables simplified Dyslexia Font and Spacing for Dyslexia profile without Reading Guide', () => {
    const root = getWidgetRoot()!;
    const dyslexia = root.querySelector('[data-profile="dyslexia"]') as HTMLButtonElement;
    const reset = root.querySelector('.kw-reset') as HTMLButtonElement;

    dyslexia.click();
    expect(document.documentElement.classList.contains('kaira-dyslexia-font')).toBe(true);
    expect(document.body.classList.contains('kaira-spacing')).toBe(true);
    expect(document.getElementById('kaira-reading-guide')).toBeNull();

    const saved = JSON.parse(localStorage.getItem('kaira-prefs') || '{}');
    expect(saved.activeProfile).toBe('dyslexia');
    expect(saved.dyslexiaFont).toBe(true);
    expect(saved.spacing).toBe(true);
    expect(saved.readingGuide).toBe(false);

    reset.click();
    expect(document.documentElement.classList.contains('kaira-dyslexia-font')).toBe(false);
    expect(document.body.classList.contains('kaira-spacing')).toBe(false);
  });

  it('clears activeProfile on manual control or text-size changes, but not on panel open or language switch', () => {
    const root = getWidgetRoot()!;
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const closeBtn = root.querySelector('.kw-close') as HTMLButtonElement;
    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;

    // Select Seizure profile
    const seizure = root.querySelector('[data-profile="seizure"]') as HTMLButtonElement;
    seizure.click();
    expect(seizure.getAttribute('aria-pressed')).toBe('true');

    // Open and close panel -> keeps activeProfile
    btn.click();
    closeBtn.click();
    expect(JSON.parse(localStorage.getItem('kaira-prefs') || '{}').activeProfile).toBe('seizure');

    // No-op language change -> keeps activeProfile
    langSelect.value = 'en';
    langSelect.dispatchEvent(new Event('change'));
    expect(JSON.parse(localStorage.getItem('kaira-prefs') || '{}').activeProfile).toBe('seizure');

    // Real language change -> keeps activeProfile and preserves active profile tile state after rebuild
    langSelect.value = 'es';
    langSelect.dispatchEvent(new Event('change'));
    const seizureEs = root.querySelector('[data-profile="seizure"]') as HTMLButtonElement;
    expect(seizureEs.getAttribute('aria-pressed')).toBe('true');
    expect(JSON.parse(localStorage.getItem('kaira-prefs') || '{}').activeProfile).toBe('seizure');

    // Switch back to EN
    langSelect.value = 'en';
    langSelect.dispatchEvent(new Event('change'));

    // Manual toggle -> clears activeProfile
    const contrastTile = root.querySelector('[data-control="contrast"]') as HTMLButtonElement;
    contrastTile.click();
    expect(JSON.parse(localStorage.getItem('kaira-prefs') || '{}').activeProfile).toBe('');
    expect((root.querySelector('[data-profile="seizure"]') as HTMLButtonElement).getAttribute('aria-pressed')).toBe('false');

    // Re-select Seizure, then manual cycle (saturation) -> clears activeProfile
    (root.querySelector('[data-profile="seizure"]') as HTMLButtonElement).click();
    const satTile = root.querySelector('[data-control="saturation"]') as HTMLButtonElement;
    satTile.click();
    expect(JSON.parse(localStorage.getItem('kaira-prefs') || '{}').activeProfile).toBe('');

    // Re-select Low Vision, then manual text-size + -> clears activeProfile
    (root.querySelector('[data-profile="lowVision"]') as HTMLButtonElement).click();
    expect(JSON.parse(localStorage.getItem('kaira-prefs') || '{}').activeProfile).toBe('lowVision');
    const plusBtn = root.querySelector('.kw-tsize-btn:last-child') as HTMLButtonElement;
    plusBtn.click();
    expect(JSON.parse(localStorage.getItem('kaira-prefs') || '{}').activeProfile).toBe('');

    (root.querySelector('.kw-reset') as HTMLButtonElement).click();
  });
});

describe('Super Focus', () => {
  it('tracks focus, scroll, resize, blur, offscreen/widget targets, and cleans up overlay/listeners', async () => {
    const root = getWidgetRoot()!;
    const sfTile = root.querySelector('[data-control="superFocus"]') as HTMLButtonElement;
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;

    const { registry } = await import('../src/controls/base');
    const sfControl = registry.find((c) => c.id === 'superFocus');
    expect(sfControl?.css).not.toContain('transition:');

    // Host elements: a nested scroller + focusable button
    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    scroller.getBoundingClientRect = () =>
      ({ left: 0, top: 100, right: 400, bottom: 300, width: 400, height: 200, x: 0, y: 100, toJSON: () => ({}) } as DOMRect);

    let targetTop = 150;
    const target = document.createElement('button');
    target.textContent = 'Host Button';
    target.getBoundingClientRect = () =>
      ({ left: 40, top: targetTop, right: 140, bottom: targetTop + 40, width: 100, height: 40, x: 40, y: targetTop, toJSON: () => ({}) } as DOMRect);

    scroller.appendChild(target);
    document.body.appendChild(scroller);

    // Enable Super Focus
    sfTile.click();
    const overlay = document.getElementById('kaira-focus-overlay') as HTMLDivElement;
    expect(overlay).not.toBeNull();

    // Focus host target -> spotlight centers at (90, 170)
    target.focus();
    target.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(overlay.style.maskImage).toContain('90px 170px');

    // Simulate nested scroll -> updates within 1 animation frame
    targetTop = 210;
    scroller.dispatchEvent(new Event('scroll'));
    await new Promise((r) => requestAnimationFrame(r));
    expect(overlay.style.maskImage).toContain('90px 230px');

    // Simulate scrolling offscreen inside nested scroller -> clears mask
    targetTop = 350;
    scroller.dispatchEvent(new Event('scroll'));
    await new Promise((r) => requestAnimationFrame(r));
    expect(overlay.style.maskImage).toBe('none');

    // Bring back into view via resize
    targetTop = 160;
    window.dispatchEvent(new Event('resize'));
    await new Promise((r) => requestAnimationFrame(r));
    expect(overlay.style.maskImage).toContain('90px 180px');

    // Blur -> clears mask
    target.blur();
    target.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(overlay.style.maskImage).toBe('none');

    // Focusing widget host/panel does not spotlight widget; Escape still closes panel
    btn.focus();
    btn.click();
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
    expect(overlay.style.maskImage).toBe('none');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);

    // Disable Super Focus -> removes overlay cleanly
    sfTile.click();
    expect(document.getElementById('kaira-focus-overlay')).toBeNull();
    scroller.remove();
  });

  it('follows fine pointer over noninteractive content, ignores touch, clears on widget/leave, and switches cleanly with Tab', async () => {
    const root = getWidgetRoot()!;
    const sfTile = root.querySelector('[data-control="superFocus"]') as HTMLButtonElement;
    const host = document.getElementById('kaira-host')!;

    const paragraph = document.createElement('p');
    paragraph.textContent = 'Noninteractive text';
    const input = document.createElement('input');
    input.getBoundingClientRect = () =>
      ({ left: 20, top: 300, right: 180, bottom: 340, width: 160, height: 40, x: 20, y: 300, toJSON: () => ({}) } as DOMRect);
    document.body.append(paragraph, input);

    const moveEventName = typeof PointerEvent !== 'undefined' ? 'pointermove' : 'mousemove';
    const downEventName = typeof PointerEvent !== 'undefined' ? 'pointerdown' : 'mousedown';
    const leaveEventName = typeof PointerEvent !== 'undefined' ? 'pointerleave' : 'mouseleave';

    try {
      sfTile.click();
      const overlay = document.getElementById('kaira-focus-overlay') as HTMLDivElement;
      expect(overlay).not.toBeNull();

      // Pointer moves over noninteractive <p> without clicking -> spotlight follows cursor
      paragraph.dispatchEvent(new MouseEvent(moveEventName, { clientX: 220, clientY: 140, bubbles: true }));
      await new Promise((r) => requestAnimationFrame(r));
      expect(overlay.style.maskImage).toContain('220px 140px');

      // Touch pointermove is ignored
      const touchEvt = new MouseEvent(moveEventName, { clientX: 400, clientY: 400, bubbles: true });
      Object.defineProperty(touchEvt, 'pointerType', { value: 'touch' });
      paragraph.dispatchEvent(touchEvt);
      await new Promise((r) => requestAnimationFrame(r));
      expect(overlay.style.maskImage).toContain('220px 140px');

      // Pointer click-focus on host input stays in pointer mode without jumping to input center
      input.dispatchEvent(new MouseEvent(downEventName, { clientX: 220, clientY: 140, bubbles: true }));
      input.focus();
      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(overlay.style.maskImage).toContain('220px 140px');

      // Tab key switches to keyboard mode and spotlights focused element
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(overlay.style.maskImage).toContain('100px 320px');

      // Moving pointer again switches back to pointer mode
      paragraph.dispatchEvent(new MouseEvent(moveEventName, { clientX: 310, clientY: 210, bubbles: true }));
      await new Promise((r) => requestAnimationFrame(r));
      expect(overlay.style.maskImage).toContain('310px 210px');

      // Hovering over widget host clears spotlight
      host.dispatchEvent(new MouseEvent(moveEventName, { clientX: 10, clientY: 10, bubbles: true }));
      await new Promise((r) => requestAnimationFrame(r));
      expect(overlay.style.maskImage).toBe('none');

      // Moving back to host content restores spotlight, leaving viewport clears it
      paragraph.dispatchEvent(new MouseEvent(moveEventName, { clientX: 150, clientY: 180, bubbles: true }));
      await new Promise((r) => requestAnimationFrame(r));
      expect(overlay.style.maskImage).toContain('150px 180px');

      document.documentElement.dispatchEvent(new Event(leaveEventName));
      expect(overlay.style.maskImage).toBe('none');

      // Disabling removes overlay and listeners cleanly
      sfTile.click();
      expect(document.getElementById('kaira-focus-overlay')).toBeNull();
    } finally {
      paragraph.remove();
      input.remove();
    }
  });
});

describe('Sections', () => {
  it('renders all three section headers', () => {
    const root = getWidgetRoot()!;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    expect(panel.textContent).toContain('Vision');
    expect(panel.textContent).toContain('Reading');
    expect(panel.textContent).toContain('Navigation');
  });

  it('renders all control tiles', () => {
    const root = getWidgetRoot()!;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    const labels = [
      'High Contrast', 'Enlarge Text', 'Spacing', 'Reading Guide',
      'Pause Animations', 'Large Cursor', 'Monochrome',
      'Dark Contrast', 'Saturation', 'Dyslexia Font',
       'Highlight Links', 'Highlight Titles', 'Super Focus', 'Describe Images',
    ];
    for (const label of labels) {
      expect(panel.textContent).toContain(label);
    }
  });
});

describe('Dyslexia Font control', () => {
  it('injects self-hosted @font-face rules on enable and restores on disable', () => {
    const root = getWidgetRoot()!;
    const tile = root.querySelector('[data-control="dyslexiaFont"]') as HTMLButtonElement;
    expect(tile).not.toBeNull();

    // Initially disabled: no class, no injected style tag
    expect(document.documentElement.classList.contains('kaira-dyslexia-font')).toBe(false);
    expect(document.getElementById('kaira-dyslexia-font')).toBeNull();

    // Enable
    tile.click();
    expect(document.documentElement.classList.contains('kaira-dyslexia-font')).toBe(true);
    const styleEl = document.getElementById('kaira-dyslexia-font') as HTMLStyleElement | null;
    expect(styleEl).not.toBeNull();
    expect(styleEl!.textContent).toContain("url('OpenDyslexic-Regular.woff2')");
    expect(styleEl!.textContent).toContain("url('OpenDyslexic-Bold.woff2')");
    expect(styleEl!.textContent).not.toContain('cdn.kaira.io');

    // Disable: restores class and removes style tag
    tile.click();
    expect(document.documentElement.classList.contains('kaira-dyslexia-font')).toBe(false);
    expect(document.getElementById('kaira-dyslexia-font')).toBeNull();
  });

  it('resolves asset URLs for extension runtime and script-relative installs', async () => {
    const { resolveAssetUrl } = await import('../src/state');
    expect(resolveAssetUrl('OpenDyslexic-Regular.woff2')).toBe('OpenDyslexic-Regular.woff2');

    (globalThis as Record<string, unknown>).chrome = {
      runtime: {
        getURL: (file: string) => `chrome-extension://test-ext-id/${file}`,
      },
    };
    try {
      expect(resolveAssetUrl('OpenDyslexic-Regular.woff2')).toBe(
        'chrome-extension://test-ext-id/OpenDyslexic-Regular.woff2',
      );
    } finally {
      delete (globalThis as Record<string, unknown>).chrome;
    }
  });

  it('uses FontFace API without injecting <style> when FontFace is supported', async () => {
    const addedFaces: Array<{ family: string; source: string; descriptors?: FontFaceDescriptors }> = [];
    const origFontFace = (globalThis as Record<string, unknown>).FontFace;
    const origFonts = Object.getOwnPropertyDescriptor(document, 'fonts');

    class MockFontFace {
      family: string;
      source: string;
      descriptors?: FontFaceDescriptors;
      constructor(family: string, source: string, descriptors?: FontFaceDescriptors) {
        this.family = family;
        this.source = source;
        this.descriptors = descriptors;
      }
      load() {
        return Promise.resolve(this);
      }
    }

    (globalThis as Record<string, unknown>).FontFace = MockFontFace;
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        add: (face: MockFontFace) => addedFaces.push(face),
      },
    });

    try {
      const root = getWidgetRoot()!;
      const tile = root.querySelector('[data-control="dyslexiaFont"]') as HTMLButtonElement;
      tile.click();
      expect(document.documentElement.classList.contains('kaira-dyslexia-font')).toBe(true);
      expect(document.getElementById('kaira-dyslexia-font')).toBeNull();
      expect(addedFaces.length).toBe(2);
      expect(addedFaces[0].source).toContain('OpenDyslexic-Regular.woff2');
      expect(addedFaces[1].source).toContain('OpenDyslexic-Bold.woff2');

      tile.click();
      expect(document.documentElement.classList.contains('kaira-dyslexia-font')).toBe(false);
    } finally {
      if (origFontFace === undefined) {
        delete (globalThis as Record<string, unknown>).FontFace;
      } else {
        (globalThis as Record<string, unknown>).FontFace = origFontFace;
      }
      if (origFonts) {
        Object.defineProperty(document, 'fonts', origFonts);
      } else {
        delete (document as unknown as Record<string, unknown>).fonts;
      }
    }
  });
});

describe('Strict CSP compatibility', () => {
  it('does not inject external Google Fonts stylesheets', () => {
    const links = Array.from(document.head.querySelectorAll('link[rel="stylesheet"]'));
    expect(links.some((l) => l.getAttribute('href')?.includes('fonts.googleapis.com'))).toBe(false);
  });

  it('uses co-hosted kaira-cursor.svg instead of data: URI for largeCursor', async () => {
    const { registry } = await import('../src/controls/base');
    const largeCursor = registry.find((c) => c.id === 'largeCursor');
    expect(largeCursor).toBeDefined();
    expect(largeCursor!.css).toContain('kaira-cursor.svg');
    expect(largeCursor!.css).not.toContain('data:image/');
  });

  it('uses constructable CSSStyleSheet via adoptedStyleSheets when supported', async () => {
    const { applyStyleSheet } = await import('../src/styles');
    const origCSSStyleSheet = (globalThis as Record<string, unknown>).CSSStyleSheet;
    const replacedTexts: string[] = [];

    class MockCSSStyleSheet {
      replaceSync(text: string) {
        replacedTexts.push(text);
      }
    }

    (globalThis as Record<string, unknown>).CSSStyleSheet = MockCSSStyleSheet;
    const fakeTarget = { adoptedStyleSheets: [] as unknown[] } as unknown as ShadowRoot;

    try {
      applyStyleSheet(fakeTarget, '.test { color: red; }', 'fallback-id');
      expect(replacedTexts).toEqual(['.test { color: red; }']);
      expect(fakeTarget.adoptedStyleSheets.length).toBe(1);
    } finally {
      if (origCSSStyleSheet === undefined) {
        delete (globalThis as Record<string, unknown>).CSSStyleSheet;
      } else {
        (globalThis as Record<string, unknown>).CSSStyleSheet = origCSSStyleSheet;
      }
    }
  });

  it('propagates script nonce to fallback <style> when adoptedStyleSheets is unavailable', async () => {
    const fakeScript = document.createElement('script');
    fakeScript.setAttribute('nonce', 'test-nonce-123');
    const origDesc = Object.getOwnPropertyDescriptor(document, 'currentScript');
    Object.defineProperty(document, 'currentScript', {
      configurable: true,
      get: () => fakeScript,
    });

    const origCSSStyleSheet = (globalThis as Record<string, unknown>).CSSStyleSheet;
    delete (globalThis as Record<string, unknown>).CSSStyleSheet;

    try {
      vi.resetModules();
      const { applyStyleSheet, SCRIPT_NONCE } = await import('../src/styles');
      expect(SCRIPT_NONCE).toBe('test-nonce-123');

      applyStyleSheet(document, '.nonce-test { color: blue; }', 'kaira-nonce-fallback-test');
      const styleEl = document.getElementById('kaira-nonce-fallback-test') as HTMLStyleElement | null;
      expect(styleEl).not.toBeNull();
      expect(styleEl!.nonce).toBe('test-nonce-123');
      styleEl!.remove();
    } finally {
      if (origDesc) {
        Object.defineProperty(document, 'currentScript', origDesc);
      } else {
        delete (document as unknown as Record<string, unknown>).currentScript;
      }
      if (origCSSStyleSheet !== undefined) {
        (globalThis as Record<string, unknown>).CSSStyleSheet = origCSSStyleSheet;
      }
    }
  });
});

describe('Vision filter composition and isolation', () => {
  it('composes darkContrast, contrast, and monochrome deterministically on #kaira-filter-overlay without filtering html', () => {
    const root = getWidgetRoot()!;
    const contrastTile = root.querySelector('[data-control="contrast"]') as HTMLButtonElement;
    const darkTile = root.querySelector('[data-control="darkContrast"]') as HTMLButtonElement;
    const monoTile = root.querySelector('[data-control="monochrome"]') as HTMLButtonElement;
    const resetBtn = root.querySelector('.kw-reset') as HTMLButtonElement;

    resetBtn.click();

    // Enable in one order: contrast -> darkContrast -> monochrome
    contrastTile.click();
    darkTile.click();
    monoTile.click();

    const overlay = document.getElementById('kaira-filter-overlay') as HTMLDivElement | null;
    expect(overlay).not.toBeNull();
    expect(overlay!.style.display).toBe('block');
    expect(overlay!.style.backdropFilter).toBe('invert(1) hue-rotate(180deg) contrast(1.5) grayscale(1)');
    expect(document.documentElement.style.filter).toBe('');
    expect(document.documentElement.classList.contains('kaira-dark-contrast')).toBe(true);

    // Toggle off and re-enable in reverse order: monochrome -> darkContrast -> contrast
    resetBtn.click();
    expect(overlay!.style.display).toBe('none');
    expect(overlay!.style.backdropFilter).toBe('');

    monoTile.click();
    darkTile.click();
    contrastTile.click();
    expect(overlay!.style.backdropFilter).toBe('invert(1) hue-rotate(180deg) contrast(1.5) grayscale(1)');

    resetBtn.click();
  });

  it('enforces mutual exclusivity between monochrome and saturation with synced tile UI', () => {
    const root = getWidgetRoot()!;
    const monoTile = root.querySelector('[data-control="monochrome"]') as HTMLButtonElement;
    const satTile = root.querySelector('[data-control="saturation"]') as HTMLButtonElement;
    const resetBtn = root.querySelector('.kw-reset') as HTMLButtonElement;

    resetBtn.click();

    // Enable saturation Low, then turn on monochrome -> saturation must turn Off
    satTile.click();
    expect(satTile.getAttribute('aria-label')).toBe('Saturation: Low');
    monoTile.click();
    expect(monoTile.getAttribute('aria-pressed')).toBe('true');
    expect(satTile.getAttribute('aria-label')).toBe('Saturation: Off');
    expect(document.documentElement.classList.contains('kaira-saturation-low')).toBe(false);
    expect(document.getElementById('kaira-filter-overlay')!.style.backdropFilter).toBe('grayscale(1)');

    // Cycle saturation to Low -> monochrome must turn Off
    satTile.click();
    expect(satTile.getAttribute('aria-label')).toBe('Saturation: Low');
    expect(monoTile.getAttribute('aria-pressed')).toBe('false');
    expect(document.documentElement.classList.contains('kaira-monochrome')).toBe(false);
    expect(document.getElementById('kaira-filter-overlay')!.style.backdropFilter).toBe('saturate(0.3)');

    resetBtn.click();
  });
});

describe('Typography controls (textSize, spacing, dyslexiaFont)', () => {
  it('clamps textSize steps at 0 and 3 and syncs aria-disabled and counter', () => {
    const root = getWidgetRoot()!;
    const minus = root.querySelector('.kw-tsize-btn:first-child') as HTMLButtonElement;
    const plus = root.querySelector('.kw-tsize-btn:last-child') as HTMLButtonElement;
    const disp = root.querySelector('.kw-tsize-disp') as HTMLSpanElement;
    const reset = root.querySelector('.kw-reset') as HTMLButtonElement;

    reset.click();
    expect(disp.textContent).toBe('Off');
    expect(minus.getAttribute('aria-disabled')).toBe('true');
    expect(plus.getAttribute('aria-disabled')).toBe('false');

    // Minus at 0 stays clamped at Off (does not wrap to 3/3)
    minus.click();
    expect(disp.textContent).toBe('Off');
    expect(minus.getAttribute('aria-disabled')).toBe('true');

    // Step up to 3/3 and clamp
    plus.click();
    expect(disp.textContent).toBe('1/3');
    expect(minus.getAttribute('aria-disabled')).toBe('false');
    plus.click();
    expect(disp.textContent).toBe('2/3');
    plus.click();
    expect(disp.textContent).toBe('3/3');
    expect(plus.getAttribute('aria-disabled')).toBe('true');

    // Plus at 3/3 stays clamped
    plus.click();
    expect(disp.textContent).toBe('3/3');

    reset.click();
    expect(disp.textContent).toBe('Off');
  });

  it('scales mixed units without accumulation and restores !important and host updates', async () => {
    const root = getWidgetRoot()!;
    const plus = root.querySelector('.kw-tsize-btn:last-child') as HTMLButtonElement;
    const reset = root.querySelector('.kw-reset') as HTMLButtonElement;

    const pxEl = document.createElement('p');
    pxEl.style.setProperty('font-size', '14px', 'important');
    const remEl = document.createElement('p');
    remEl.style.setProperty('font-size', '1.25rem');
    const iconEl = document.createElement('span');
    iconEl.className = 'material-symbols-outlined';
    iconEl.style.fontSize = '24px';
    document.body.append(pxEl, remEl, iconEl);

    try {
      // Step to 1 (1.125x), then 2 (1.25x), then 3 (1.375x)
      plus.click();
      expect(pxEl.style.getPropertyValue('font-size')).toBe('15.75px');
      expect(pxEl.style.getPropertyPriority('font-size')).toBe('important');
      expect(iconEl.style.fontSize).toBe('24px');

      plus.click();
      expect(pxEl.style.getPropertyValue('font-size')).toBe('17.5px');

      plus.click();
      expect(pxEl.style.getPropertyValue('font-size')).toBe('19.25px');

      // Host updates inline font-size while active -> re-scales from new baseline and restores new value
      remEl.style.setProperty('font-size', '20px');
      await Promise.resolve();
      await Promise.resolve();
      expect(remEl.style.getPropertyValue('font-size')).toBe('27.5px');

      // Dynamic element added while active
      const dynamicP = document.createElement('p');
      dynamicP.style.fontSize = '12px';
      document.body.appendChild(dynamicP);
      await Promise.resolve();
      await Promise.resolve();
      expect(dynamicP.style.getPropertyValue('font-size')).toBe('16.5px');

      // Reset restores exact prior !important and host-updated values
      reset.click();
      expect(pxEl.style.getPropertyValue('font-size')).toBe('14px');
      expect(pxEl.style.getPropertyPriority('font-size')).toBe('important');
      expect(remEl.style.getPropertyValue('font-size')).toBe('20px');
      expect(dynamicP.style.getPropertyValue('font-size')).toBe('12px');
      expect(iconEl.style.fontSize).toBe('24px');
    } finally {
      reset.click();
      pxEl.remove();
      remEl.remove();
      iconEl.remove();
    }
  });

  it('keeps spacing targeted to readable text and dyslexiaFont free of line-height overrides', async () => {
    await import('../src/controls/spacing');
    await import('../src/controls/dyslexia-font');
    const { registry } = await import('../src/controls/base');
    const spacing = registry.find((c) => c.id === 'spacing');
    const dyslexia = registry.find((c) => c.id === 'dyslexiaFont');
    expect(spacing).toBeDefined();
    expect(dyslexia).toBeDefined();

    expect(spacing!.css).toContain('line-height: 1.8 !important');
    expect(spacing!.css).toContain('letter-spacing: normal !important');
    expect(spacing!.css).toContain('[class*="lucide"]');

    expect(dyslexia!.css).not.toContain('line-height');
    expect(dyslexia!.css).toContain('[class*="lucide"]');
    expect(dyslexia!.css).toContain('svg');
    expect(dyslexia!.css).toContain('#kaira-host');
  });
});

describe('Reading & Navigation Refinements', () => {
  it('updates reading guide on mousemove, touchmove, and focusin without leaking listeners', () => {
    const root = getWidgetRoot()!;
    const tile = root.querySelector('[data-control="readingGuide"]') as HTMLButtonElement;
    const focusTarget = document.createElement('button');
    focusTarget.textContent = 'Focus target';
    focusTarget.getBoundingClientRect = () => ({
      top: 200, bottom: 240, left: 10, right: 110, width: 100, height: 40, x: 10, y: 200, toJSON: () => ({}),
    });
    document.body.appendChild(focusTarget);

    try {
      tile.click();
      const guide = document.getElementById('kaira-reading-guide')!;
      expect(guide).not.toBeNull();
      expect(guide.style.display).toBe('block');

      document.dispatchEvent(new MouseEvent('mousemove', { clientY: 120, bubbles: true }));
      expect(guide.style.top).toBe('106px');

      const touchEvt = new Event('touchmove', { bubbles: true }) as unknown as TouchEvent;
      Object.defineProperty(touchEvt, 'touches', { value: [{ clientY: 300 }] });
      document.dispatchEvent(touchEvt);
      expect(guide.style.top).toBe('286px');

      focusTarget.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(guide.style.top).toBe('206px');

      // Disable and verify listeners are cleaned up
      tile.click();
      expect(guide.style.display).toBe('none');
      document.dispatchEvent(new MouseEvent('mousemove', { clientY: 50, bubbles: true }));
      expect(guide.style.top).toBe('206px');
    } finally {
      focusTarget.remove();
    }
  });

  it('describes images accurately without inventing filenames or treating empty alt as missing', () => {
    const root = getWidgetRoot()!;
    const tile = root.querySelector('[data-control="hideImages"]') as HTMLButtonElement;

    const imgAlt = document.createElement('img');
    imgAlt.src = 'https://example.com/photo.jpg';
    imgAlt.alt = 'Mountain sunrise';

    const imgDecorative = document.createElement('img');
    imgDecorative.src = 'https://example.com/spacer.png';
    imgDecorative.alt = '';

    const imgMissing = document.createElement('img');
    imgMissing.src = 'https://example.com/secret-file-name.png';

    const linkWithImg = document.createElement('a');
    linkWithImg.href = '#';
    linkWithImg.appendChild(imgAlt);

    document.body.append(linkWithImg, imgDecorative, imgMissing);

    try {
      tile.click();
      const tooltip = document.getElementById('kaira-img-tooltip')!;
      expect(tooltip).not.toBeNull();

      // Keyboard focus on link containing image
      linkWithImg.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(tooltip.style.display).toBe('block');
      expect(tooltip.textContent).toBe('Mountain sunrise');

      // Escape dismisses tooltip
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(tooltip.style.display).toBe('none');

      // Decorative alt="" is not treated as missing alt
      imgDecorative.dispatchEvent(new MouseEvent('mousemove', { clientX: 40, clientY: 40, bubbles: true }));
      expect(tooltip.style.display).toBe('block');
      expect(tooltip.textContent).toBe('[Decorative image]');

      // Missing alt does not invent filename
      imgMissing.dispatchEvent(new MouseEvent('mousemove', { clientX: 60, clientY: 60, bubbles: true }));
      expect(tooltip.style.display).toBe('block');
      expect(tooltip.textContent).toBe('[Image without description]');
      expect(tooltip.textContent).not.toContain('secret-file-name.png');

      // Disable cleans up
      tile.click();
      expect(tooltip.style.display).toBe('none');
      imgAlt.dispatchEvent(new MouseEvent('mousemove', { clientX: 20, clientY: 20, bubbles: true }));
      expect(tooltip.style.display).toBe('none');
    } finally {
      linkWithImg.remove();
      imgDecorative.remove();
      imgMissing.remove();
    }
  });

  it('uses non-layout-shifting CSS for highlightLinks and highlightTitles and restores on disable', async () => {
    await import('../src/controls/highlight-links');
    await import('../src/controls/highlight-titles');
    const { registry } = await import('../src/controls/base');
    const linksCtrl = registry.find((c) => c.id === 'highlightLinks')!;
    const titlesCtrl = registry.find((c) => c.id === 'highlightTitles')!;

    expect(linksCtrl.css).not.toContain('padding');
    expect(titlesCtrl.css).not.toContain('padding');

    const root = getWidgetRoot()!;
    const linksTile = root.querySelector('[data-control="highlightLinks"]') as HTMLButtonElement;
    const titlesTile = root.querySelector('[data-control="highlightTitles"]') as HTMLButtonElement;

    linksTile.click();
    titlesTile.click();
    expect(document.documentElement.classList.contains('kaira-highlight-links')).toBe(true);
    expect(document.documentElement.classList.contains('kaira-highlight-titles')).toBe(true);

    linksTile.click();
    titlesTile.click();
    expect(document.documentElement.classList.contains('kaira-highlight-links')).toBe(false);
    expect(document.documentElement.classList.contains('kaira-highlight-titles')).toBe(false);
  });

  it('updates section headers dynamically when switching language', () => {
    const root = getWidgetRoot()!;
    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;

    langSelect.value = 'es';
    langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    const esHeaders = Array.from(root.querySelectorAll('.kw-section-title')).map((el) => el.textContent);
    expect(esHeaders).toEqual(['Visión', 'Lectura', 'Navegación']);

    langSelect.value = 'en';
    langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    const enHeaders = Array.from(root.querySelectorAll('.kw-section-title')).map((el) => el.textContent);
    expect(enHeaders).toEqual(['Vision', 'Reading', 'Navigation']);
  });
});

describe('Blue rebrand theme tokens and remote overrides', () => {
  it('applies the KAIRA hero blue palette by default with no brown accent defaults', () => {
    const host = document.getElementById('kaira-host') as HTMLElement;
    expect(host).not.toBeNull();
    expect(host.style.getPropertyValue('--kw-accent').trim()).toBe('#306299');
    expect(host.style.getPropertyValue('--kw-accent-dark').trim()).toBe('#1f4c7c');
    expect(host.style.getPropertyValue('--kw-accent-rgb').trim()).toBe('48, 98, 153');
    expect(host.style.getPropertyValue('--kw-on-bg').trim()).toBe('#eef4fa');

    const root = getWidgetRoot()!;
    const logoSvg = root.querySelector('.kw-logo');
    expect(logoSvg).not.toBeNull();
    expect(logoSvg!.innerHTML).toContain('var(--kw-accent, #306299)');
    expect(logoSvg!.innerHTML).not.toContain('#8b7355');
  });

  it('allows dynamic remote custom theme overrides via data-site-key to win over defaults', async () => {
    const host = document.getElementById('kaira-host')!;
    const backdrop = document.getElementById('kaira-backdrop')!;
    host.remove();
    backdrop.remove();

    const fakeScript = document.createElement('script');
    fakeScript.setAttribute('data-site-key', 'custom-site-123');
    const origDesc = Object.getOwnPropertyDescriptor(document, 'currentScript');
    Object.defineProperty(document, 'currentScript', {
      configurable: true,
      get: () => fakeScript,
    });

    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        accent: '#0f766e',
        'accent-dark': '#115e59',
        'accent-rgb': '15, 118, 110',
      }),
    }) as unknown as typeof fetch;

    try {
      vi.resetModules();
      await import('../src/index');
      await new Promise((r) => setTimeout(r, 20));

      const updatedHost = document.getElementById('kaira-host') as HTMLElement;
      expect(updatedHost.style.getPropertyValue('--kw-accent').trim()).toBe('#0f766e');
      expect(updatedHost.style.getPropertyValue('--kw-accent-dark').trim()).toBe('#115e59');
      expect(updatedHost.style.getPropertyValue('--kw-accent-rgb').trim()).toBe('15, 118, 110');
    } finally {
      globalThis.fetch = origFetch;
      if (origDesc) {
        Object.defineProperty(document, 'currentScript', origDesc);
      } else {
        delete (document as unknown as Record<string, unknown>).currentScript;
      }
    }
  });
});

describe('Responsive #kaira-panel sizing', () => {
  it('scales panel moderately on large viewports while preserving mobile and short-landscape rules', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const cssText = readFileSync(resolve(process.cwd(), 'src/ui/styles.css'), 'utf8');

    expect(cssText).toContain('width: clamp(300px, 94vw, 480px);');
    expect(cssText).toContain('max-height: min(calc(100dvh - 64px), 620px);');

    const largeMatch = cssText.match(/@media\s*\(min-width:\s*1200px\)\s*and\s*\(min-height:\s*541px\)\s*\{[\s\S]*?\n\}/);
    expect(largeMatch).not.toBeNull();
    expect(largeMatch![0]).toContain('width: clamp(480px, 40vw, 560px);');
    expect(largeMatch![0]).toContain('max-height: min(calc(100dvh - 64px), 780px);');

    const mobileMatch = cssText.match(/@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*?\n\}/);
    expect(mobileMatch).not.toBeNull();
    expect(mobileMatch![0]).toContain('width: min(calc(100vw - 24px), 480px);');
    expect(mobileMatch![0]).toContain('max-height: calc(100dvh - 32px);');

    const shortMatch = cssText.match(/@media\s*\(max-height:\s*540px\)\s*\{[\s\S]*?\n\}/);
    expect(shortMatch).not.toBeNull();
    expect(shortMatch![0]).toContain('max-height: calc(100dvh - 24px);');

    // Short-landscape rule must remain after large-viewport rule
    expect(cssText.indexOf(shortMatch![0])).toBeGreaterThan(cssText.indexOf(largeMatch![0]));
  });
});

describe('Open/close motion, interruption, and CSP safety', () => {
  it('uses compositor-only properties for panel and backdrop without blur filters', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const cssText = readFileSync(resolve(process.cwd(), 'src/ui/styles.css'), 'utf8');
    const stylesTs = readFileSync(resolve(process.cwd(), 'src/styles.ts'), 'utf8');

    // Panel open/close must not animate expensive blur filters
    expect(cssText).not.toContain('--kw-panel-blur');
    expect(cssText).not.toMatch(/#kaira-panel[\s\S]*?filter\s*:/);
    expect(cssText).toContain('contain: layout style;');

    // Reduced-motion block must cover both panel and launcher hide/reveal
    const rmMatch = cssText.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/);
    expect(rmMatch).not.toBeNull();
    expect(rmMatch![0]).toContain('#kaira-panel');
    expect(rmMatch![0]).toContain('#kaira-btn');
    expect(rmMatch![0]).toContain('#kaira-btn.is-hidden');

    // Backdrop animates opacity instead of background-color and honors reduced motion & pause
    expect(stylesTs).toContain('transition:opacity');
    expect(stylesTs).not.toContain('transition:background-color');
    expect(stylesTs).toContain('contain:strict');
    expect(stylesTs).toContain('prefers-reduced-motion:reduce');
    expect(stylesTs).toContain('kaira-paused{transition:none !important;will-change:auto !important;}');
    expect(stylesTs).toContain('is-animating{will-change:opacity;}');
  });

  it('reduces shadow blur and avoids scale resampling on mobile while preserving desktop entrance and reduced motion', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const cssText = readFileSync(resolve(process.cwd(), 'src/ui/styles.css'), 'utf8');

    // Desktop keeps corner scale entrance
    expect(cssText).toContain('--kw-panel-from: translateY(8px) scale(0.96);');

    // Mobile eliminates scale() resampling blur and tightens heavy 48px box-shadow blur
    const mobileMatch = cssText.match(/@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*?\n\}/);
    expect(mobileMatch).not.toBeNull();
    expect(mobileMatch![0]).toContain('--kw-panel-from: translate3d(0, 12px, 0);');
    expect(mobileMatch![0]).toContain('transform: translate3d(0, 0, 0);');
    expect(mobileMatch![0]).not.toContain('scale(');
    expect(mobileMatch![0]).toContain('0 8px 16px -4px');
    expect(mobileMatch![0]).not.toContain('48px');

    // Transient compositor promotion is scoped to animating state and reset on reduced motion / pause
    expect(cssText).toContain('#kaira-panel.kaira-panel--animating');
    expect(cssText).toContain('#kaira-btn.is-animating');
    const rmMatch = cssText.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/);
    expect(rmMatch).not.toBeNull();
    expect(rmMatch![0]).toContain('#kaira-panel.kaira-panel--animating');
    expect(rmMatch![0]).toContain('will-change: auto;');
    expect(cssText.indexOf(rmMatch![0])).toBeGreaterThan(cssText.indexOf(mobileMatch![0]));
    expect(cssText).toContain('will-change: auto !important;');
  });

  it('primes first open transiently, clears animating state on settle, and handles rapid interrupt/reopen and reduced motion', () => {
    const root = getWidgetRoot()!;
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    const closeBtn = root.querySelector('.kw-close') as HTMLButtonElement;
    const animTile = root.querySelector('[data-control="animations"]') as HTMLButtonElement;
    const backdrop = document.getElementById('kaira-backdrop') as HTMLDivElement;

    vi.useFakeTimers();
    const origMatchMedia = window.matchMedia;
    try {
      // Ensure closed starting state
      if (panel.classList.contains('kaira-panel--open')) closeBtn.click();
      vi.advanceTimersByTime(500);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);

      // Pointerdown primes layers before click, and cleans up if tap is aborted without click
      btn.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(panel.classList.contains('kaira-panel--animating')).toBe(true);
      expect(btn.classList.contains('is-animating')).toBe(true);
      expect(backdrop.classList.contains('is-animating')).toBe(true);
      vi.advanceTimersByTime(600);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);

      // Open -> animating classes are active during transition, then clear once settled
      btn.click();
      expect(panel.classList.contains('kaira-panel--open')).toBe(true);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(true);
      vi.advanceTimersByTime(280);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);
      expect(btn.classList.contains('is-animating')).toBe(false);
      expect(backdrop.classList.contains('is-animating')).toBe(false);

      // Rapid interrupt/reopen: close -> partial tick -> reopen -> partial tick -> settle
      closeBtn.click();
      expect(panel.classList.contains('kaira-panel--open')).toBe(false);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(true);
      vi.advanceTimersByTime(100);
      btn.click();
      expect(panel.classList.contains('kaira-panel--open')).toBe(true);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(true);
      // Old close timer at +100ms (200ms total) must NOT clear the active reopen transition
      vi.advanceTimersByTime(120);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(true);
      // Reopen settles cleanly at >= 280ms
      vi.advanceTimersByTime(180);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);

      // Toggling Pause Animations mid-transition clears animating state immediately
      closeBtn.click();
      expect(panel.classList.contains('kaira-panel--animating')).toBe(true);
      animTile.click();
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);
      btn.click();
      expect(panel.classList.contains('kaira-panel--open')).toBe(true);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);
      animTile.click();
      closeBtn.click();
      vi.advanceTimersByTime(300);

      // prefers-reduced-motion: reduce skips transient animating classes on open/close
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })) as unknown as typeof window.matchMedia;

      btn.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);
      btn.click();
      expect(panel.classList.contains('kaira-panel--open')).toBe(true);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);
      closeBtn.click();
      expect(panel.classList.contains('kaira-panel--open')).toBe(false);
      expect(panel.classList.contains('kaira-panel--animating')).toBe(false);
    } finally {
      window.matchMedia = origMatchMedia;
      vi.useRealTimers();
    }
  });

  it('maintains DOM, ARIA, backdrop, and focus state across rapid open/close interruptions', () => {
    const root = getWidgetRoot()!;
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    const closeBtn = root.querySelector('.kw-close') as HTMLButtonElement;
    const backdrop = document.getElementById('kaira-backdrop') as HTMLDivElement;

    // Rapid open -> close -> reopen -> close
    btn.focus();
    btn.click();
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
    expect(backdrop.classList.contains('is-open')).toBe(true);
    expect(btn.classList.contains('is-hidden')).toBe(true);

    closeBtn.click();
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(true);
    expect(backdrop.classList.contains('is-open')).toBe(false);
    expect(btn.classList.contains('is-hidden')).toBe(false);
    expect(root.activeElement).toBe(btn);

    btn.click();
    expect(panel.classList.contains('kaira-panel--open')).toBe(true);
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(panel.hasAttribute('aria-hidden')).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(btn.hasAttribute('inert')).toBe(true);
    expect(backdrop.classList.contains('is-open')).toBe(true);
    expect(root.activeElement).toBe(root.querySelector('.kw-prof-tile'));

    // Outside click (backdrop click) closes cleanly without stealing focus back
    backdrop.click();
    expect(panel.classList.contains('kaira-panel--open')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(true);
    expect(panel.getAttribute('aria-hidden')).toBe('true');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(btn.hasAttribute('inert')).toBe(false);
    expect(btn.classList.contains('is-hidden')).toBe(false);
    expect(backdrop.classList.contains('is-open')).toBe(false);
  });
});
