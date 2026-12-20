// Inverts page colors (with un-inverted images/video/canvas) for dark mode via the shared filter overlay.

import { PREFIX, pref } from '../state';
import { register } from './base';
import { syncFilterOverlay } from './filters';
import { LANG } from '../lang';

register({
  id: 'darkContrast',
  label: LANG.controls.darkContrast,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  section: 'vision',
  type: 'toggle',
  css: [
    // Un-invert images, videos, and canvas so double-inversion with the overlay keeps media natural.
    `html.${PREFIX}-dark-contrast img,`,
    `html.${PREFIX}-dark-contrast video,`,
    `html.${PREFIX}-dark-contrast canvas {`,
    '  filter: invert(1) hue-rotate(180deg) !important;',
    '}',
  ].join('\n'),
  apply(on: boolean | string) {
    const active = !!on;
    pref.darkContrast = active;
    document.documentElement.classList.toggle(`${PREFIX}-dark-contrast`, active);
    syncFilterOverlay();
  },
});
