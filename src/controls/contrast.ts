// Increases page contrast via the shared filter overlay.

import { PREFIX, pref } from '../state';
import { register } from './base';
import { syncFilterOverlay } from './filters';
import { LANG } from '../lang';

register({
  id: 'contrast',
  label: LANG.controls.contrast,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 0 20z"/></svg>',
  section: 'vision',
  type: 'toggle',
  apply(on: boolean | string) {
    const active = !!on;
    pref.contrast = active;
    document.documentElement.classList.toggle(`${PREFIX}-contrast`, active);
    syncFilterOverlay();
  },
});
