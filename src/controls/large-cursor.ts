import { PREFIX, resolveAssetUrl } from '../state';
import { register } from './base';
import { LANG } from '../lang';

register({
  id: 'largeCursor',
  label: LANG.controls.largeCursor,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l14 9-7 2-3 7z"/></svg>',
  section: 'vision',
  type: 'toggle',
  get css() {
    const cursorUrl = resolveAssetUrl('kaira-cursor.svg');
    return [
      `html.${PREFIX}-large-cursor,`,
      `html.${PREFIX}-large-cursor *,`,
      `html.${PREFIX}-large-cursor *::before,`,
      `html.${PREFIX}-large-cursor *::after {`,
      `  cursor: url("${cursorUrl}") 4 3, auto !important;`,
      '}',
    ].join('\n');
  },
  apply(on: boolean | string) {
    document.documentElement.classList.toggle(`${PREFIX}-large-cursor`, !!on);
  },
});
