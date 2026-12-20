// Shared icon/widget exclusion selectors for typography and spacing controls.

import { PREFIX } from '../state';

export const ICON_EXCLUDE_SELECTORS = [
  '.material-symbols-outlined',
  '.material-symbols-rounded',
  '.material-symbols-sharp',
  '.material-icons',
  '.material-icons-outlined',
  '.material-icons-round',
  '.material-icons-sharp',
  '.fa',
  '.fab',
  '.fas',
  '.far',
  '.fal',
  '.fad',
  '.fass',
  '.fasr',
  '[class*="fa-"]',
  '.bi',
  '[class*="bi-"]',
  '[class*="lucide"]',
  '[class*=" icon-"]',
  '[class^="icon-"]',
  '[data-icon]',
  'svg',
  'svg *',
];

export const WIDGET_EXCLUDE_SELECTORS = [
  `#${PREFIX}-host`,
  `#${PREFIX}-host *`,
  `#${PREFIX}-backdrop`,
  `#${PREFIX}-reading-guide`,
  `#${PREFIX}-focus-overlay`,
  `#${PREFIX}-img-tooltip`,
];

export const TYPOGRAPHY_EXCLUDE_SELECTOR = [
  ...WIDGET_EXCLUDE_SELECTORS,
  ...ICON_EXCLUDE_SELECTORS,
].join(', ');
