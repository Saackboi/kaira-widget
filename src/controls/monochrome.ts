// Applies grayscale filter via the shared filter overlay. Mutually exclusive with saturation.

import { PREFIX, pref } from '../state';
import { register } from './base';
import { syncFilterOverlay } from './filters';
import { syncTileStates } from '../ui/section';
import { LANG } from '../lang';

register({
  id: 'monochrome',
  label: LANG.controls.monochrome,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 0 0 20z"/></svg>',
  section: 'vision',
  type: 'toggle',
  apply(on: boolean | string) {
    const active = !!on;
    pref.monochrome = active;
    document.documentElement.classList.toggle(`${PREFIX}-monochrome`, active);
    if (active && pref.saturation !== 'off') {
      pref.saturation = 'off';
      document.documentElement.classList.remove(`${PREFIX}-saturation-low`, `${PREFIX}-saturation-high`);
      syncTileStates();
    }
    syncFilterOverlay();
  },
});
