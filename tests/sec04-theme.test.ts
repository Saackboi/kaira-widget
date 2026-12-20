import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  sanitizeColorValue,
  sanitizeLogoUrl,
  sanitizeRgbTriplet,
  sanitizeThemePayload,
} from '../src/theme';
import { buildPanel } from '../src/ui/container';

function getWidgetRoot(): ShadowRoot | null {
  return document.getElementById('kaira-host')?.shadowRoot ?? null;
}

async function bootKeyedWidget(themeResponse: unknown): Promise<void> {
  const fakeScript = document.createElement('script');
  fakeScript.setAttribute('data-site-key', 'sec04-test-site');
  const origDesc = Object.getOwnPropertyDescriptor(document, 'currentScript');
  Object.defineProperty(document, 'currentScript', {
    configurable: true,
    get: () => fakeScript,
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => themeResponse,
  }) as unknown as typeof fetch;

  try {
    vi.resetModules();
    await import('../src/index');
    await new Promise((r) => setTimeout(r, 20));
  } finally {
    globalThis.fetch = origFetch;
    if (origDesc) {
      Object.defineProperty(document, 'currentScript', origDesc);
    } else {
      delete (document as unknown as Record<string, unknown>).currentScript;
    }
  }
}

describe('SEC-04: Theme schema, CSS value, and logo URL validation', () => {
  beforeEach(() => {
    document.getElementById('kaira-host')?.remove();
    document.getElementById('kaira-backdrop')?.remove();
    localStorage.clear();
  });

  afterEach(() => {
    document.getElementById('kaira-host')?.remove();
    document.getElementById('kaira-backdrop')?.remove();
    delete (window as unknown as Record<string, unknown>).__sec04CanaryExecuted;
  });

  it('rejects non-plain-object theme payloads at the schema level', () => {
    expect(sanitizeThemePayload(null)).toBeNull();
    expect(sanitizeThemePayload(undefined)).toBeNull();
    expect(sanitizeThemePayload('{"accent":"#000"}')).toBeNull();
    expect(sanitizeThemePayload(123)).toBeNull();
    expect(sanitizeThemePayload(true)).toBeNull();
    expect(sanitizeThemePayload(['#000'])).toBeNull();
    expect(sanitizeThemePayload(new Date())).toBeNull();
  });

  it('allows valid CSS color formats and rejects hostile CSS values', () => {
    expect(sanitizeColorValue('#306299')).toBe('#306299');
    expect(sanitizeColorValue('  #0f766e  ')).toBe('#0f766e');
    expect(sanitizeColorValue('#fff')).toBe('#fff');
    expect(sanitizeColorValue('#fff8')).toBe('#fff8');
    expect(sanitizeColorValue('#306299cc')).toBe('#306299cc');
    expect(sanitizeColorValue('rgb(48, 98, 153)')).toBe('rgb(48, 98, 153)');
    expect(sanitizeColorValue('rgba(48, 98, 153, 0.5)')).toBe('rgba(48, 98, 153, 0.5)');
    expect(sanitizeColorValue('rgb(48 98 153 / 80%)')).toBe('rgb(48 98 153 / 80%)');
    expect(sanitizeColorValue('hsl(210, 50%, 40%)')).toBe('hsl(210, 50%, 40%)');
    expect(sanitizeColorValue('hsla(210deg 50% 40% / 0.75)')).toBe('hsla(210deg 50% 40% / 0.75)');
    expect(sanitizeColorValue('rebeccapurple')).toBe('rebeccapurple');
    expect(sanitizeColorValue('transparent')).toBe('transparent');

    const hostileColors: unknown[] = [
      'url(http://127.0.0.1:59999/canary)',
      'URL("https://evil.example/canary.png")',
      'image-set(url(http://127.0.0.1:59999/canary) 1x)',
      '-webkit-image-set(url(http://127.0.0.1:59999/canary) 1x)',
      '#fff; background-image: url(http://127.0.0.1:59999/canary)',
      '#fff } body { background: url(http://127.0.0.1:59999/canary) }',
      'rgb(0, 0, 0) url(http://127.0.0.1:59999/canary)',
      'rgb(0, 0, 0); url(http://127.0.0.1:59999/canary)',
      'var(--kw-evil)',
      'color-mix(in srgb, red, url(http://127.0.0.1:59999/canary))',
      'expression(alert(1))',
      '/* comment */ #fff',
      '\\75\\72\\6c(http://127.0.0.1:59999/canary)',
      'not-a-color',
      'inherit',
      123,
      null,
      ['#fff'],
      `#${'a'.repeat(200)}`,
    ];

    for (const hostile of hostileColors) {
      expect(sanitizeColorValue(hostile)).toBeNull();
    }
  });

  it('validates accent-rgb strictly as an integer RGB triplet', () => {
    expect(sanitizeRgbTriplet('48, 98, 153')).toBe('48, 98, 153');
    expect(sanitizeRgbTriplet(' 0,255 , 128 ')).toBe('0, 255, 128');

    expect(sanitizeRgbTriplet('256, 0, 0')).toBeNull();
    expect(sanitizeRgbTriplet('-1, 0, 0')).toBeNull();
    expect(sanitizeRgbTriplet('15, 118')).toBeNull();
    expect(sanitizeRgbTriplet('15, 118, 110, 0.5')).toBeNull();
    expect(sanitizeRgbTriplet('15, 118, 110); background: url(http://127.0.0.1:59999/x')).toBeNull();
    expect(sanitizeRgbTriplet(123)).toBeNull();
  });

  it('enforces a strict same-origin HTTP(S) allowlist for logo URLs', () => {
    const base = 'https://site.example/app/page.html';

    expect(sanitizeLogoUrl('/assets/logo.png', base)).toBe('https://site.example/assets/logo.png');
    expect(sanitizeLogoUrl('./brand.svg?v=2', base)).toBe('https://site.example/app/brand.svg?v=2');
    expect(sanitizeLogoUrl('https://site.example/logo.webp', base)).toBe('https://site.example/logo.webp');

    const hostileUrls: unknown[] = [
      '',
      '   ',
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'java\tscript:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'data:image/svg+xml,<svg onload="alert(1)"></svg>',
      'blob:https://site.example/1234',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://site.example/logo.png',
      'http://site.example/logo.png',
      'https://evil.example/canary.png',
      'http://127.0.0.1:59999/canary.png',
      '//evil.example/canary.png',
      'https://user:pass@site.example/logo.png',
      'https://site.example\\@evil.example/logo.png',
      null,
      42,
      `/${'a'.repeat(2050)}`,
    ];

    for (const hostile of hostileUrls) {
      expect(sanitizeLogoUrl(hostile, base)).toBeNull();
    }

    expect(sanitizeLogoUrl('/logo.png', 'about:blank')).toBeNull();
  });

  it('ignores non-allowlisted keys including internal motion tokens and prototype keys', () => {
    const parsed = JSON.parse(
      JSON.stringify({
        accent: '#0f766e',
        'panel-blur': 'url(http://127.0.0.1:59999/canary)',
        'panel-from': 'translateX(999px)',
        'spring-pop': '1ms linear(0, 1)',
        'arbitrary-key': 'red',
      }),
    );
    const result = sanitizeThemePayload(parsed, 'https://site.example/');
    expect(result).toEqual({
      properties: { '--kw-accent': '#0f766e' },
      logoUrl: null,
    });
  });

  it('applies valid remote colors and same-origin logo end-to-end', async () => {
    await bootKeyedWidget({
      accent: '#0f766e',
      'accent-dark': 'rgb(17, 94, 89)',
      bg: 'hsl(180 20% 99%)',
      'accent-rgb': '15, 118, 110',
      logo: '/assets/custom-logo.png',
    });

    const host = document.getElementById('kaira-host') as HTMLElement;
    expect(host.style.getPropertyValue('--kw-accent').trim()).toBe('#0f766e');
    expect(host.style.getPropertyValue('--kw-accent-dark').trim()).toBe('rgb(17, 94, 89)');
    expect(host.style.getPropertyValue('--kw-bg').trim()).toBe('hsl(180 20% 99%)');
    expect(host.style.getPropertyValue('--kw-accent-rgb').trim()).toBe('15, 118, 110');

    const root = getWidgetRoot()!;
    const logoImg = root.querySelector('.kw-logo') as HTMLImageElement | null;
    expect(logoImg).not.toBeNull();
    expect(logoImg!.tagName.toLowerCase()).toBe('img');
    expect(logoImg!.src).toBe(`${window.location.origin}/assets/custom-logo.png`);
  });

  it('blocks hostile CSS values and unsafe logo URLs without setting CSS url() or creating img requests', async () => {
    const imgSrcSetterSpy = vi.spyOn(HTMLImageElement.prototype, 'src', 'set');

    try {
      for (const hostileLogo of [
        'http://127.0.0.1:59999/canary-logo',
        'https://evil.example/tracker.png',
        '//evil.example/tracker.png',
        'javascript:window.__sec04CanaryExecuted=true',
        'data:image/svg+xml,<svg onload="window.__sec04CanaryExecuted=true"></svg>',
      ]) {
        document.getElementById('kaira-host')?.remove();
        document.getElementById('kaira-backdrop')?.remove();

        await bootKeyedWidget({
          bg: 'url(http://127.0.0.1:59999/canary-css-bg)',
          'hover-bg': 'url("https://evil.example/canary-hover")',
          accent: '#fff; background-image: url(http://127.0.0.1:59999/canary-semi)',
          'accent-rgb': '15, 118, 110); background: url(http://127.0.0.1:59999/canary-rgb)',
          'panel-blur': 'url(http://127.0.0.1:59999/canary-blur)',
          logo: hostileLogo,
        });

        const host = document.getElementById('kaira-host') as HTMLElement;
        expect(host.style.getPropertyValue('--kw-bg').trim()).toBe('#ffffff');
        expect(host.style.getPropertyValue('--kw-hover-bg').trim()).toBe('#f4f7fb');
        expect(host.style.getPropertyValue('--kw-accent').trim()).toBe('#306299');
        expect(host.style.getPropertyValue('--kw-accent-rgb').trim()).toBe('48, 98, 153');
        expect(host.style.getPropertyValue('--kw-panel-blur').trim()).toBe('');
        expect(host.style.cssText.toLowerCase()).not.toContain('url(');
        expect(host.style.getPropertyValue('--kw-logo')).toBe('');

        const root = getWidgetRoot()!;
        const logoEl = root.querySelector('.kw-logo');
        expect(logoEl).not.toBeNull();
        expect(logoEl!.tagName.toLowerCase()).toBe('svg');
        expect(root.querySelector('img.kw-logo')).toBeNull();
        expect((window as unknown as Record<string, unknown>).__sec04CanaryExecuted).toBeUndefined();
      }

      expect(imgSrcSetterSpy).not.toHaveBeenCalled();
    } finally {
      imgSrcSetterSpy.mockRestore();
    }
  });

  it('sanitizes logoUrl passed directly to buildPanel()', () => {
    const hostilePanel = buildPanel('en', () => {}, 'javascript:alert(1)');
    expect(hostilePanel.querySelector('.kw-logo')?.tagName.toLowerCase()).toBe('svg');

    const crossOriginPanel = buildPanel('en', () => {}, 'https://evil.example/logo.png');
    expect(crossOriginPanel.querySelector('.kw-logo')?.tagName.toLowerCase()).toBe('svg');

    const sameOriginPanel = buildPanel('en', () => {}, '/brand/logo.png');
    const img = sameOriginPanel.querySelector('.kw-logo') as HTMLImageElement | null;
    expect(img?.tagName.toLowerCase()).toBe('img');
    expect(img?.src).toBe(`${window.location.origin}/brand/logo.png`);
  });
});
