// Adds non-layout-shifting tint and dashed outline to all headings.

import { PREFIX } from '../state';
import { register } from './base';
import { LANG } from '../lang';

const HEADING_SELECTOR = `html.${PREFIX}-highlight-titles :is(h1, h2, h3, h4, h5, h6, [role="heading"])`;

register({
  id: 'highlightTitles',
  label: LANG.controls.highlightTitles,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4v16"/><path d="M18 4v16"/><path d="M4 20h16"/><path d="M4 4h16"/></svg>',
  section: 'navigation',
  type: 'toggle',
  css: [
    `${HEADING_SELECTOR} {`,
    '  background-color: rgba(245, 158, 11, 0.14) !important;',
    '  outline: 2px dashed #f59e0b !important;',
    '  outline-offset: 3px !important;',
    '  border-radius: 4px !important;',
    '}',
    `${HEADING_SELECTOR}:focus-visible {`,
    '  outline-style: solid !important;',
    '}',
  ].join('\n'),
  apply(on: boolean | string) {
    document.documentElement.classList.toggle(`${PREFIX}-highlight-titles`, !!on);
  },
});
