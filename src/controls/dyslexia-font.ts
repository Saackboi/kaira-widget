// Loads and applies self-hosted OpenDyslexic (v0.91.12), excluding icon/symbol font families.
// Font files are co-hosted with kaira.js or bundled as extension web-accessible resources.

import { PREFIX, resolveAssetUrl } from '../state';
import { SCRIPT_NONCE } from '../styles';
import { register } from './base';
import { LANG } from '../lang';

const STYLE_ID = `${PREFIX}-dyslexia-font`;
const HTML_CLASS = `${PREFIX}-dyslexia-font`;

let fontsRegistered = false;

function loadFontsViaApi(): boolean {
  if (typeof FontFace === 'undefined' || !document.fonts?.add) return false;
  if (fontsRegistered) return true;

  const regularUrl = resolveAssetUrl('OpenDyslexic-Regular.woff2');
  const boldUrl = resolveAssetUrl('OpenDyslexic-Bold.woff2');
  const regular = new FontFace('OpenDyslexic', `url('${regularUrl}') format('woff2')`, {
    weight: 'normal',
    style: 'normal',
    display: 'swap',
  });
  const bold = new FontFace('OpenDyslexic', `url('${boldUrl}') format('woff2')`, {
    weight: 'bold',
    style: 'normal',
    display: 'swap',
  });

  document.fonts.add(regular);
  document.fonts.add(bold);
  regular.load().catch(() => { /* font-src or network failure falls back to sans-serif */ });
  bold.load().catch(() => { /* font-src or network failure falls back to sans-serif */ });
  fontsRegistered = true;
  return true;
}

// Known icon / symbol font families to exclude from the override
const ICON_FONT_SELECTORS = [
  '.material-symbols-outlined',
  '.material-icons',
  '.fa',
  '.fab',
  '.fas',
  '.far',
  '.fal',
  '.fad',
  '.bi',
  '[class*=" icon-"]',
  '[class^="icon-"]',
];

register({
  id: 'dyslexiaFont',
  label: LANG.controls.dyslexiaFont,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>',
  section: 'reading',
  type: 'toggle',
  css: [
    `html.${HTML_CLASS},`,
    `html.${HTML_CLASS} *:not(${ICON_FONT_SELECTORS.join('):not(')}) {`,
    '  font-family: "OpenDyslexic", sans-serif !important;',
    '  line-height: 1.6 !important;',
    '}',
  ].join('\n'),
  apply(on: boolean | string) {
    document.documentElement.classList.toggle(HTML_CLASS, !!on);
    const existing = document.getElementById(STYLE_ID) as HTMLStyleElement | null;

    if (on) {
      if (loadFontsViaApi()) return;

      if (!existing) {
        const regularUrl = resolveAssetUrl('OpenDyslexic-Regular.woff2');
        const boldUrl = resolveAssetUrl('OpenDyslexic-Bold.woff2');
        const style = document.createElement('style');
        style.id = STYLE_ID;
        if (SCRIPT_NONCE) style.nonce = SCRIPT_NONCE;
        style.textContent = [
          `@font-face {`,
          `  font-family: 'OpenDyslexic';`,
          `  src: url('${regularUrl}') format('woff2');`,
          `  font-weight: normal;`,
          `  font-style: normal;`,
          `  font-display: swap;`,
          `}`,
          `@font-face {`,
          `  font-family: 'OpenDyslexic';`,
          `  src: url('${boldUrl}') format('woff2');`,
          `  font-weight: bold;`,
          `  font-style: normal;`,
          `  font-display: swap;`,
          `}`,
          `html.${HTML_CLASS},`,
          `html.${HTML_CLASS} *:not(${ICON_FONT_SELECTORS.join('):not(')}) {`,
          '  font-family: "OpenDyslexic", sans-serif !important;',
          '  line-height: 1.6 !important;',
          '}',
        ].join('\n');
        document.head.appendChild(style);
      }
    } else {
      if (existing) existing.remove();
    }
  },
});