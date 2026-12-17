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
    expect(btn.getAttribute('aria-label')).toBe('Accessibility options');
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
    expect(root.activeElement).toBe(panel);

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
  it('renders profile tiles', () => {
    const root = getWidgetRoot()!;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    expect(panel.textContent).toContain('Profiles');
    expect(panel.textContent).toContain('Seizure');
    expect(panel.textContent).toContain('Low Vision');
    expect(panel.textContent).toContain('ADHD');
    expect(panel.textContent).toContain('Dyslexia');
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
