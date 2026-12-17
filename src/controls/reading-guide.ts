// Displays a horizontal reading guide bar that follows pointer, touch, and keyboard focus.

import { PREFIX, el } from '../state';
import { register } from './base';
import { LANG } from '../lang';

const GUIDE_ID = `${PREFIX}-reading-guide`;
const GUIDE_HEIGHT = 28;
const GUIDE_HALF = GUIDE_HEIGHT / 2;

let cleanupGuide: (() => void) | null = null;

function setGuideTop(clientY: number): void {
  if (!el.guide) return;
  const maxTop = Math.max(0, window.innerHeight - GUIDE_HEIGHT);
  const top = Math.min(Math.max(0, clientY - GUIDE_HALF), maxTop);
  el.guide.style.top = `${Math.round(top)}px`;
}

function isInsideWidget(target: EventTarget | null): boolean {
  const host = document.getElementById(`${PREFIX}-host`);
  return !!(host && target instanceof Node && (target === host || host.contains(target)));
}

register({
  id: 'readingGuide',
  label: LANG.controls.readingGuide,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  section: 'reading',
  type: 'toggle',
  css: [
    `#${GUIDE_ID} {`,
    `  position: fixed; left: 0; width: 100%; height: ${GUIDE_HEIGHT}px;`,
    '  background: rgba(255, 255, 0, 0.35);',
    '  pointer-events: none; z-index: 999997;',
    '  display: none;',
    '}',
  ].join('\n'),
  apply(on: boolean | string) {
    if (on) {
      if (!el.guide) {
        const guide = document.createElement('div');
        guide.id = GUIDE_ID;
        guide.setAttribute('aria-hidden', 'true');
        document.body.appendChild(guide);
        el.guide = guide;
      }
      el.guide.style.display = 'block';
      if (!el.guide.style.top) {
        setGuideTop(window.innerHeight / 2);
      }
      if (!cleanupGuide) {
        const onMouseMove = (e: MouseEvent) => {
          if (!isInsideWidget(e.target)) setGuideTop(e.clientY);
        };
        const onTouch = (e: TouchEvent) => {
          if (e.touches.length > 0 && !isInsideWidget(e.target)) {
            setGuideTop(e.touches[0].clientY);
          }
        };
        const onFocusIn = (e: FocusEvent) => {
          if (isInsideWidget(e.target) || !(e.target instanceof HTMLElement)) return;
          const rect = e.target.getBoundingClientRect();
          if (rect.height > 0) setGuideTop(rect.top + rect.height / 2);
        };

        document.addEventListener('mousemove', onMouseMove, { passive: true });
        document.addEventListener('touchstart', onTouch, { passive: true });
        document.addEventListener('touchmove', onTouch, { passive: true });
        document.addEventListener('focusin', onFocusIn);

        cleanupGuide = () => {
          document.removeEventListener('mousemove', onMouseMove);
          document.removeEventListener('touchstart', onTouch);
          document.removeEventListener('touchmove', onTouch);
          document.removeEventListener('focusin', onFocusIn);
        };
      }
    } else {
      if (el.guide) el.guide.style.display = 'none';
      if (cleanupGuide) {
        cleanupGuide();
        cleanupGuide = null;
      }
    }
  },
});
