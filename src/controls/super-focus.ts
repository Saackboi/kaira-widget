// Dims the page with a spotlight on the focused element for keyboard navigation.

import { PREFIX, el } from '../state';
import { register } from './base';
import { LANG } from '../lang';

const OVERLAY_ID = `${PREFIX}-focus-overlay`;
const CLIPPING_OVERFLOW = new Set(['hidden', 'scroll', 'auto', 'clip']);

type MaskableStyle = CSSStyleDeclaration & { webkitMaskImage: string; maskImage: string };

let rafId = 0;
let scrollHandler: (() => void) | null = null;
let resizeHandler: (() => void) | null = null;
let windowBlurHandler: (() => void) | null = null;
let windowFocusHandler: (() => void) | null = null;

function setMask(target: HTMLElement, value: string): void {
  const s = target.style as MaskableStyle;
  s.webkitMaskImage = value;
  s.maskImage = value;
}

function isWidgetElement(node: Element): boolean {
  if (node.id === `${PREFIX}-host`) return true;
  const host = document.getElementById(`${PREFIX}-host`);
  return !!(host && (host.contains(node) || host.shadowRoot?.contains(node)));
}

function cancelScheduledUpdate(): void {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function updateSpotlight(overlay: HTMLElement): void {
  cancelScheduledUpdate();
  const active = document.activeElement;
  if (
    !active ||
    !active.isConnected ||
    active === document.body ||
    active === document.documentElement ||
    isWidgetElement(active)
  ) {
    setMask(overlay, 'none');
    return;
  }

  const rect = active.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    setMask(overlay, 'none');
    return;
  }

  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  if (vw <= 0 || vh <= 0 || rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) {
    setMask(overlay, 'none');
    return;
  }

  let visLeft = Math.max(0, rect.left);
  let visTop = Math.max(0, rect.top);
  let visRight = Math.min(vw, rect.right);
  let visBottom = Math.min(vh, rect.bottom);

  // Intersect with any clipping/scrollable ancestors so offscreen nested targets don't leave a stale spotlight.
  let parent = active.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = getComputedStyle(parent);
    const clipX = CLIPPING_OVERFLOW.has(style.overflowX);
    const clipY = CLIPPING_OVERFLOW.has(style.overflowY);
    if (clipX || clipY) {
      const pRect = parent.getBoundingClientRect();
      if (clipX) {
        visLeft = Math.max(visLeft, pRect.left);
        visRight = Math.min(visRight, pRect.right);
      }
      if (clipY) {
        visTop = Math.max(visTop, pRect.top);
        visBottom = Math.min(visBottom, pRect.bottom);
      }
      if (visRight <= visLeft || visBottom <= visTop) {
        setMask(overlay, 'none');
        return;
      }
    }
    parent = parent.parentElement;
  }

  const visWidth = visRight - visLeft;
  const visHeight = visBottom - visTop;
  const cx = visLeft + visWidth / 2;
  const cy = visTop + visHeight / 2;
  const radius = Math.max(visWidth, visHeight) * 1.5 + 60;
  const edge = radius * 0.7;
  setMask(
    overlay,
    `radial-gradient(circle ${radius}px at ${cx}px ${cy}px, transparent 0px, transparent ${edge}px, rgba(0,0,0,1) ${radius}px)`,
  );
}

function detachListeners(): void {
  cancelScheduledUpdate();
  if (el.focusHandler) {
    document.removeEventListener('focusin', el.focusHandler);
    el.focusHandler = null;
  }
  if (el.blurHandler) {
    document.removeEventListener('focusout', el.blurHandler);
    el.blurHandler = null;
  }
  if (scrollHandler) {
    document.removeEventListener('scroll', scrollHandler, true);
    scrollHandler = null;
  }
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
  if (windowBlurHandler) {
    window.removeEventListener('blur', windowBlurHandler);
    windowBlurHandler = null;
  }
  if (windowFocusHandler) {
    window.removeEventListener('focus', windowFocusHandler);
    windowFocusHandler = null;
  }
}

register({
  id: 'superFocus',
  label: LANG.controls.superFocus,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4"/><path d="M12 18v4"/><path d="M2 12h4"/><path d="M18 12h4"/></svg>',
  section: 'navigation',
  type: 'toggle',
  css: [
    `#${OVERLAY_ID} {`,
    '  position: fixed; inset: 0; z-index: 999997;',
    '  background: rgba(0, 0, 0, 0.5);',
    '  pointer-events: none;',
    '  -webkit-mask-image: none;',
    '  mask-image: none;',
    '}',
    `html.${PREFIX}-super-focus *:focus {`,
    '  outline: 3px solid #fbbf24 !important;',
    '  outline-offset: 3px !important;',
    '  box-shadow: 0 0 0 6px rgba(251, 191, 36, 0.3) !important;',
    '}',
  ].join('\n'),
  apply(on: boolean | string) {
    const active = !!on;
    document.documentElement.classList.toggle(`${PREFIX}-super-focus`, active);

    if (active) {
      let overlay = (el.focusOverlay || document.getElementById(OVERLAY_ID)) as HTMLDivElement | null;
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = OVERLAY_ID;
        document.body.appendChild(overlay);
      }
      el.focusOverlay = overlay;
      overlay.style.display = 'block';

      updateSpotlight(overlay);

      if (!el.focusHandler) {
        el.focusHandler = () => {
          if (el.focusOverlay) updateSpotlight(el.focusOverlay);
        };
        document.addEventListener('focusin', el.focusHandler);
      }

      if (!el.blurHandler) {
        el.blurHandler = (e: FocusEvent) => {
          if (!el.focusOverlay) return;
          const next = e.relatedTarget;
          if (
            !next ||
            next === document.body ||
            next === document.documentElement ||
            (next instanceof Element && isWidgetElement(next))
          ) {
            cancelScheduledUpdate();
            setMask(el.focusOverlay, 'none');
          }
        };
        document.addEventListener('focusout', el.blurHandler);
      }

      if (!scrollHandler && !resizeHandler) {
        const scheduleUpdate = () => {
          if (rafId || !el.focusOverlay) return;
          rafId = requestAnimationFrame(() => {
            rafId = 0;
            if (el.focusOverlay) updateSpotlight(el.focusOverlay);
          });
        };
        scrollHandler = scheduleUpdate;
        resizeHandler = scheduleUpdate;
        document.addEventListener('scroll', scrollHandler, { capture: true, passive: true });
        window.addEventListener('resize', resizeHandler, { passive: true });
      }

      if (!windowBlurHandler) {
        windowBlurHandler = () => {
          cancelScheduledUpdate();
          if (el.focusOverlay) setMask(el.focusOverlay, 'none');
        };
        window.addEventListener('blur', windowBlurHandler);
      }

      if (!windowFocusHandler) {
        windowFocusHandler = () => {
          if (el.focusOverlay) updateSpotlight(el.focusOverlay);
        };
        window.addEventListener('focus', windowFocusHandler);
      }
    } else {
      detachListeners();
      if (el.focusOverlay) {
        el.focusOverlay.remove();
        el.focusOverlay = null;
      }
    }
  },
});
