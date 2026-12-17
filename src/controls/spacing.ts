// Text spacing control targeting readable text elements while protecting widget UI and icon glyphs.

import { PREFIX } from '../state';
import { register } from './base';
import { ICON_EXCLUDE_SELECTORS, WIDGET_EXCLUDE_SELECTORS } from './exclusions';
import { LANG } from '../lang';

const SPACING_CLASS = `${PREFIX}-spacing`;
const TEXT_TAGS = [
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'li', 'td', 'th', 'dt', 'dd', 'blockquote', 'figcaption',
  'label', 'input', 'textarea', 'a', 'span', 'strong', 'em', 'small',
];
const EXCLUDE_NOT = [...WIDGET_EXCLUDE_SELECTORS, ...ICON_EXCLUDE_SELECTORS]
  .map((sel) => `:not(${sel})`)
  .join('');

register({
  id: 'spacing',
  label: LANG.controls.spacing,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/><polyline points="7 3 9 6 7 9"/><polyline points="17 21 15 18 17 15"/></svg>',
  section: 'reading',
  type: 'toggle',
  css: [
    `body.${SPACING_CLASS},`,
    `body.${SPACING_CLASS} :is(${TEXT_TAGS.join(', ')})${EXCLUDE_NOT} {`,
    '  letter-spacing: 0.12em !important;',
    '  line-height: 1.8 !important;',
    '  word-spacing: 0.16em !important;',
    '}',
    `body.${SPACING_CLASS} :is(${ICON_EXCLUDE_SELECTORS.join(', ')}) {`,
    '  letter-spacing: normal !important;',
    '  word-spacing: normal !important;',
    '}',
  ].join('\n'),
  apply(on: boolean | string) {
    document.body.classList.toggle(SPACING_CLASS, !!on);
  },
});
