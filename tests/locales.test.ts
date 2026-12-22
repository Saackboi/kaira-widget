import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BASE, type LangPack } from '../src/lang/en';
import { ES } from '../src/lang/es';
import { PT } from '../src/lang/pt';
import { FR } from '../src/lang/fr';
import { LANG_OPTIONS, detectBrowserLang, resolveLang } from '../src/lang';

function cleanupWidget(): void {
  document.getElementById('kaira-host')?.remove();
  document.getElementById('kaira-backdrop')?.remove();
  document.getElementById('kaira-styles-global')?.remove();
  document.getElementById('kaira-focus-overlay')?.remove();
  document.getElementById('kaira-filter-overlay')?.remove();
  document.getElementById('kaira-reading-guide')?.remove();
  document.getElementById('kaira-img-tooltip')?.remove();
  document.getElementById('kaira-dyslexia-font')?.remove();
  document.documentElement.className = '';
  document.body.className = '';
}

function getRoot(): ShadowRoot {
  const host = document.getElementById('kaira-host');
  if (!host?.shadowRoot) throw new Error('Widget shadowRoot missing');
  return host.shadowRoot;
}

function mockBrowserLanguages(language: string, languages: string[]): void {
  Object.defineProperty(navigator, 'language', { value: language, configurable: true });
  Object.defineProperty(navigator, 'languages', { value: languages, configurable: true });
}

async function bootWidget(): Promise<void> {
  vi.resetModules();
  await import('../src/index.ts');
}

describe('Locale pack completeness & fallback', () => {
  it('defines every LangPack key, control label, saturation level, and profile label/description in PT and FR', () => {
    const topKeys = Object.keys(BASE) as (keyof LangPack)[];
    const controlKeys = Object.keys(BASE.controls);
    const profileKeys = Object.keys(BASE.profileData);
    const saturationKeys = Object.keys(BASE.saturationLevels) as Array<keyof LangPack['saturationLevels']>;

    for (const pack of [PT, FR]) {
      for (const key of topKeys) {
        const val = pack[key];
        if (typeof val === 'string') {
          expect(val.trim().length, `Missing string for ${String(key)}`).toBeGreaterThan(0);
        } else {
          expect(val, `Missing object for ${String(key)}`).toBeTruthy();
        }
      }

      for (const ctrlId of controlKeys) {
        expect(pack.controls[ctrlId]?.trim().length, `Missing control ${ctrlId}`).toBeGreaterThan(0);
      }

      for (const profId of profileKeys) {
        expect(pack.profileData[profId]?.label.trim().length, `Missing profile label ${profId}`).toBeGreaterThan(0);
        expect(pack.profileData[profId]?.description.trim().length, `Missing profile description ${profId}`).toBeGreaterThan(0);
      }

      for (const satKey of saturationKeys) {
        expect(pack.saturationLevels[satKey]?.trim().length, `Missing saturation level ${satKey}`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps English reference strings and Spanish partial fallback behavior intact', async () => {
    vi.resetModules();
    const langMod = await import('../src/lang');

    langMod.setLang('en');
    expect(langMod.LANG).toEqual(BASE);

    langMod.setLang('es');
    expect(langMod.LANG.panelTitle).toBe(ES.panelTitle);
    expect(langMod.LANG.tileOff).toBe('Off');
    expect(langMod.LANG.tileOn).toBe('On');
    expect(langMod.LANG.tileLevel).toBe('Nv');
    expect(langMod.LANG.controls.superFocus).toBe('Super Focus');
    expect(langMod.LANG.saturationLevels).toEqual({ off: 'Off', low: 'Low', high: 'High' });

    langMod.setLang('xx');
    expect(langMod.LANG).toEqual(BASE);
  });
});

describe('Language selector, browser detection, and localized UI rendering', () => {
  const originalLanguage = Object.getOwnPropertyDescriptor(Navigator.prototype, 'language');
  const originalLanguages = Object.getOwnPropertyDescriptor(Navigator.prototype, 'languages');
  const originalPlatform = Object.getOwnPropertyDescriptor(Navigator.prototype, 'platform');

  beforeEach(() => {
    cleanupWidget();
    localStorage.clear();
    sessionStorage.clear();
    document.body.innerHTML = '';
    mockBrowserLanguages('en-US', ['en-US', 'en']);
    Object.defineProperty(navigator, 'platform', { value: 'Win32', configurable: true });
  });

  afterEach(() => {
    cleanupWidget();
    vi.restoreAllMocks();
    if (originalLanguage) Object.defineProperty(Navigator.prototype, 'language', originalLanguage);
    if (originalLanguages) Object.defineProperty(Navigator.prototype, 'languages', originalLanguages);
    if (originalPlatform) Object.defineProperty(Navigator.prototype, 'platform', originalPlatform);
  });

  it('renders EN, ES, PT, and FR options in the language selector', async () => {
    await bootWidget();
    const root = getRoot();
    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;
    const options = Array.from(langSelect.options).map((opt) => ({
      value: opt.value,
      text: opt.textContent,
    }));

    expect(LANG_OPTIONS.map((o) => o.code)).toEqual(['en', 'es', 'pt', 'fr']);
    expect(options).toEqual([
      { value: 'en', text: 'EN' },
      { value: 'es', text: 'ES' },
      { value: 'pt', text: 'PT' },
      { value: 'fr', text: 'FR' },
    ]);
    expect(langSelect.value).toBe('en');
  });

  it.each([
    { browserLang: 'pt-BR', browserList: ['pt-BR', 'en-US'], expected: 'pt', expectedTitle: PT.panelTitle },
    { browserLang: 'pt-PT', browserList: ['pt-PT'], expected: 'pt', expectedTitle: PT.panelTitle },
    { browserLang: 'fr-FR', browserList: ['fr-FR', 'en-US'], expected: 'fr', expectedTitle: FR.panelTitle },
    { browserLang: 'fr-CA', browserList: ['fr-CA'], expected: 'fr', expectedTitle: FR.panelTitle },
    { browserLang: 'es-MX', browserList: ['es-MX', 'en-US'], expected: 'es', expectedTitle: ES.panelTitle! },
    { browserLang: 'en-GB', browserList: ['en-GB'], expected: 'en', expectedTitle: BASE.panelTitle },
    { browserLang: 'de-DE', browserList: ['de-DE', 'fr-CH'], expected: 'fr', expectedTitle: FR.panelTitle },
    { browserLang: 'de-DE', browserList: ['de-DE', 'ja-JP'], expected: 'en', expectedTitle: BASE.panelTitle },
  ])('detects $browserLang ($browserList) -> $expected on initial load', async ({ browserLang, browserList, expected, expectedTitle }) => {
    mockBrowserLanguages(browserLang, browserList);
    expect(detectBrowserLang()).toBe(expected);

    await bootWidget();
    const root = getRoot();
    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;
    const title = root.getElementById('kaira-panel-title')!;

    expect(langSelect.value).toBe(expected);
    expect(title.textContent).toBe(expectedTitle);
  });

  it('prefers saved pref.lang over browser detection and falls back when saved lang is unsupported', async () => {
    mockBrowserLanguages('pt-BR', ['pt-BR']);
    localStorage.setItem('kaira-prefs', JSON.stringify({ lang: 'en' }));
    expect(resolveLang('en')).toBe('en');

    await bootWidget();
    let root = getRoot();
    expect((root.querySelector('.kw-lang') as HTMLSelectElement).value).toBe('en');
    expect(root.getElementById('kaira-panel-title')?.textContent).toBe(BASE.panelTitle);

    // Unsupported saved lang falls back to browser detection (pt-BR -> pt)
    cleanupWidget();
    localStorage.setItem('kaira-prefs', JSON.stringify({ lang: 'de' }));
    await bootWidget();
    root = getRoot();
    expect((root.querySelector('.kw-lang') as HTMLSelectElement).value).toBe('pt');
    expect(root.getElementById('kaira-panel-title')?.textContent).toBe(PT.panelTitle);
  });

  it.each([
    { code: 'pt', pack: PT },
    { code: 'fr', pack: FR },
  ])('updates all visible strings, profile labels/descriptions, controls, badges, and tooltips for $code', async ({ code, pack }) => {
    await bootWidget();
    const root = getRoot();
    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;

    langSelect.value = code;
    langSelect.dispatchEvent(new Event('change', { bubbles: true }));

    // Header, launcher, and panel ARIA labels
    const btn = root.getElementById('kaira-btn') as HTMLButtonElement;
    const panel = root.getElementById('kaira-panel') as HTMLDivElement;
    const closeBtn = root.querySelector('.kw-close') as HTMLButtonElement;
    const title = root.getElementById('kaira-panel-title')!;

    expect(btn.getAttribute('aria-label')).toBe(`${pack.btnAriaLabel} (Alt+Shift+A)`);
    expect(panel.getAttribute('aria-label')).toBe(pack.panelAriaLabel);
    expect(title.textContent).toBe(pack.panelTitle);
    expect(langSelect.getAttribute('aria-label')).toBe(pack.langSelectAriaLabel);
    expect(closeBtn.getAttribute('aria-label')).toBe(pack.closeBtnAriaLabel);

    // Profiles header, all profile labels/descriptions/status badges, and Reset button
    expect(root.querySelector('.kw-prof-hdr-title')?.textContent).toBe(pack.profilesSubtitle);
    for (const [profileId, profileCopy] of Object.entries(pack.profileData)) {
      const tile = root.querySelector(`[data-profile="${profileId}"]`) as HTMLButtonElement;
      expect(tile).not.toBeNull();
      expect(tile.querySelector('.kw-prof-lbl')?.textContent).toBe(profileCopy.label);
      expect(tile.querySelector('.kw-prof-desc')?.textContent).toBe(profileCopy.description);
      expect(tile.querySelector('.kw-prof-status span')?.textContent).toBe(pack.profileActive);
    }
    expect(root.querySelector('.kw-reset')?.textContent).toBe(pack.resetAll);

    // Section titles
    const sectionTitles = Array.from(root.querySelectorAll('.kw-section-title')).map((el) => el.textContent);
    expect(sectionTitles).toEqual([pack.sectionVision, pack.sectionReading, pack.sectionNavigation]);

    // Text size row strings and ARIA labels
    expect(root.querySelector('.kw-tsize-lbl span:last-child')?.textContent).toBe(pack.controls.textSize);
    expect(root.querySelector('.kw-tsize-btn:first-child')?.getAttribute('aria-label')).toBe(pack.textSizeDecrease);
    expect(root.querySelector('.kw-tsize-btn:last-child')?.getAttribute('aria-label')).toBe(pack.textSizeIncrease);
    expect(root.querySelector('.kw-tsize-disp')?.textContent).toBe(pack.tileOff);

    // All control tile labels and off/on badges
    for (const [ctrlId, label] of Object.entries(pack.controls)) {
      if (ctrlId === 'textSize') continue;
      const tile = root.querySelector(`[data-control="${ctrlId}"]`) as HTMLButtonElement;
      expect(tile, `Missing tile for ${ctrlId}`).not.toBeNull();
      expect(tile.querySelector('.kw-tile-lbl')?.textContent).toBe(label);

      if (ctrlId === 'saturation') {
        expect(tile.querySelector('.kw-tile-badge-txt')?.textContent).toBe(pack.saturationLevels.off);
        expect(tile.getAttribute('aria-label')).toBe(`${label}: ${pack.saturationLevels.off}`);
      } else {
        expect(tile.querySelector('.kw-tile-badge-txt')?.textContent).toBe(pack.tileOff);
      }
    }

    // Toggle contrast -> On badge localized; cycle saturation -> Low/High localized
    const contrastTile = root.querySelector('[data-control="contrast"]') as HTMLButtonElement;
    contrastTile.click();
    expect(contrastTile.querySelector('.kw-tile-badge-txt')?.textContent).toBe(pack.tileOn);

    const satTile = root.querySelector('[data-control="saturation"]') as HTMLButtonElement;
    satTile.click();
    expect(satTile.querySelector('.kw-tile-badge-txt')?.textContent).toBe(pack.saturationLevels.low);
    expect(satTile.getAttribute('aria-label')).toBe(`${pack.controls.saturation}: ${pack.saturationLevels.low}`);
    satTile.click();
    expect(satTile.querySelector('.kw-tile-badge-txt')?.textContent).toBe(pack.saturationLevels.high);
    expect(satTile.getAttribute('aria-label')).toBe(`${pack.controls.saturation}: ${pack.saturationLevels.high}`);
    satTile.click();

    // Describe Images tooltip strings for decorative & missing-alt images
    const hideImagesTile = root.querySelector('[data-control="hideImages"]') as HTMLButtonElement;
    const imgDecorative = document.createElement('img');
    imgDecorative.alt = '';
    const imgMissing = document.createElement('img');
    document.body.append(imgDecorative, imgMissing);

    try {
      hideImagesTile.click();
      const tooltip = document.getElementById('kaira-img-tooltip')!;
      expect(tooltip).not.toBeNull();

      imgDecorative.dispatchEvent(new MouseEvent('mousemove', { clientX: 20, clientY: 20, bubbles: true }));
      expect(tooltip.textContent).toBe(pack.decorativeImage);

      imgMissing.dispatchEvent(new MouseEvent('mousemove', { clientX: 40, clientY: 40, bubbles: true }));
      expect(tooltip.textContent).toBe(pack.noImageAlt);

      // Switching to the other locale updates tooltip text even for the same hovered image
      const otherCode = code === 'pt' ? 'fr' : 'pt';
      const otherPack = code === 'pt' ? FR : PT;
      langSelect.value = otherCode;
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));

      imgMissing.dispatchEvent(new MouseEvent('mousemove', { clientX: 45, clientY: 45, bubbles: true }));
      expect(tooltip.textContent).toBe(otherPack.noImageAlt);
    } finally {
      imgDecorative.remove();
      imgMissing.remove();
      (root.querySelector('.kw-reset') as HTMLButtonElement).click();
    }

    // Verify saved preference persists across reload
    cleanupWidget();
    await bootWidget();
    const reloadedRoot = getRoot();
    const reloadedSelect = reloadedRoot.querySelector('.kw-lang') as HTMLSelectElement;
    const expectedAfterSwitch = code === 'pt' ? 'fr' : 'pt';
    const expectedPackAfterSwitch = code === 'pt' ? FR : PT;
    expect(reloadedSelect.value).toBe(expectedAfterSwitch);
    expect(reloadedRoot.getElementById('kaira-panel-title')?.textContent).toBe(expectedPackAfterSwitch.panelTitle);
  });

  it('preserves English and Spanish image tooltips and saturation labels', async () => {
    await bootWidget();
    const root = getRoot();
    const langSelect = root.querySelector('.kw-lang') as HTMLSelectElement;
    const hideImagesTile = root.querySelector('[data-control="hideImages"]') as HTMLButtonElement;
    const satTile = root.querySelector('[data-control="saturation"]') as HTMLButtonElement;

    const imgDecorative = document.createElement('img');
    imgDecorative.alt = '';
    const imgMissing = document.createElement('img');
    document.body.append(imgDecorative, imgMissing);

    try {
      hideImagesTile.click();
      const tooltip = document.getElementById('kaira-img-tooltip')!;

      // English
      imgDecorative.dispatchEvent(new MouseEvent('mousemove', { clientX: 20, clientY: 20, bubbles: true }));
      expect(tooltip.textContent).toBe('[Decorative image]');
      imgMissing.dispatchEvent(new MouseEvent('mousemove', { clientX: 30, clientY: 30, bubbles: true }));
      expect(tooltip.textContent).toBe('[Image without description]');
      expect(satTile.getAttribute('aria-label')).toBe('Saturation: Off');

      // Spanish
      langSelect.value = 'es';
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
      imgDecorative.dispatchEvent(new MouseEvent('mousemove', { clientX: 20, clientY: 20, bubbles: true }));
      expect(tooltip.textContent).toBe('[Imagen decorativa]');
      imgMissing.dispatchEvent(new MouseEvent('mousemove', { clientX: 30, clientY: 30, bubbles: true }));
      expect(tooltip.textContent).toBe('[Imagen sin descripción]');
      expect(root.querySelector('[data-control="saturation"]')?.getAttribute('aria-label')).toBe('Saturación: Off');
    } finally {
      imgDecorative.remove();
      imgMissing.remove();
      (root.querySelector('.kw-reset') as HTMLButtonElement).click();
    }
  });
});
