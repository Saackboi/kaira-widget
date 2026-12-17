// Dims the page with a spotlight following the mouse/fine pointer, with keyboard focus tracking as fallback.

import { PREFIX, el } from '../state';
import { register } from './base';
import { LANG } from '../lang';

const OVERLAY_ID = `${PREFIX}-focus-overlay`;
const CLIPPING_OVERFLOW = new Set(['hidden', 'scroll', 'auto', 'clip']);
const POINTER_RADIUS = 180;
const POINTER_DOWN_SUPPRESS_MS = 300;
const KEYBOARD_NAV_KEYS = new Set([
  'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown',
]);

type MaskableStyle = CSSStyleDeclaration & { webkitMaskImage: string; maskImage: string };
type FocusMode = 'none' | 'pointer' | 'keyboard';

let rafId = 0;
let mode: FocusMode = 'none';
let pointerX = 0;
let pointerY = 0;
let hasPointerPos = false;
let lastPointerDownTime = 0;

let pointerMoveHandler: ((e: PointerEvent | MouseEvent) => void) | null = null;
let pointerDownHandler: ((e: PointerEvent | MouseEvent) => void) | null = null;
let pointerLeaveHandler: (() => void) | null = null;
let keyDownHandler: ((e: KeyboardEvent) => void) | null = null;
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

function applyRadialMask(overlay: HTMLElement, cx: number, cy: number, radius: number): void {
  const edge = radius * 0.7;
  setMask(
    overlay,
    `radial-gradient(circle ${radius}px at ${cx}px ${cy}px, transparent 0px, transparent ${edge}px, rgba(0,0,0,1) ${radius}px)`,
  );
}

function clearSpotlight(overlay: HTMLElement | null): void {
  cancelScheduledUpdate();
  hasPointerPos = false;
  if (overlay) setMask(overlay, 'none');
}

function isFinePointerEvent(e: PointerEvent | MouseEvent): boolean {
  return !('pointerType' in e) || e.pointerType !== 'touch';
}

function isPointerInsideViewport(x: number, y: number): boolean {
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  return vw > 0 && vh > 0 && x >= 0 && y >= 0 && x <= vw && y <= vh;
}

function updatePointerSpotlight(overlay: HTMLElement): void {
  if (!hasPointerPos || !isPointerInsideViewport(pointerX, pointerY)) {
    setMask(overlay, 'none');
    return;
  }
  applyRadialMask(overlay, pointerX, pointerY, POINTER_RADIUS);
}

function updateSpotlight(overlay: HTMLElement): void {
  cancelScheduledUpdate();
  if (mode === 'pointer') {
    updatePointerSpotlight(overlay);
    return;
  }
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
  applyRadialMask(overlay, cx, cy, radius);
}

function scheduleSpotlightUpdate(): void {
  if (rafId || !el.focusOverlay) return;
  rafId = requestAnimationFrame(() => {
    rafId = 0;
    if (el.focusOverlay) updateSpotlight(el.focusOverlay);
  });
}

function detachListeners(): void {
  cancelScheduledUpdate();
  mode = 'none';
  hasPointerPos = false;
  lastPointerDownTime = 0;
  if (pointerMoveHandler) {
    document.removeEventListener('pointermove', pointerMoveHandler as EventListener, true);
    document.removeEventListener('mousemove', pointerMoveHandler as EventListener, true);
    pointerMoveHandler = null;
  }
  if (pointerDownHandler) {
    document.removeEventListener('pointerdown', pointerDownHandler as EventListener, true);
    document.removeEventListener('mousedown', pointerDownHandler as EventListener, true);
    pointerDownHandler = null;
  }
  if (pointerLeaveHandler) {
    document.documentElement.removeEventListener('pointerleave', pointerLeaveHandler);
    document.documentElement.removeEventListener('mouseleave', pointerLeaveHandler);
    pointerLeaveHandler = null;
  }
  if (keyDownHandler) {
    document.removeEventListener('keydown', keyDownHandler, true);
    keyDownHandler = null;
  }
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
      mode = 'keyboard';
      hasPointerPos = false;

      updateSpotlight(overlay);

      if (!pointerMoveHandler) {
        pointerMoveHandler = (e: PointerEvent | MouseEvent) => {
          if (!el.focusOverlay || !isFinePointerEvent(e)) return;
          const target = e.target;
          if (target instanceof Element && isWidgetElement(target)) {
            mode = 'pointer';
            clearSpotlight(el.focusOverlay);
            return;
          }
          if (!isPointerInsideViewport(e.clientX, e.clientY)) {
            mode = 'pointer';
            clearSpotlight(el.focusOverlay);
            return;
          }
          mode = 'pointer';
          pointerX = e.clientX;
          pointerY = e.clientY;
          hasPointerPos = true;
          scheduleSpotlightUpdate();
        };
        const moveEvent = typeof PointerEvent !== 'undefined' ? 'pointermove' : 'mousemove';
        document.addEventListener(moveEvent, pointerMoveHandler as EventListener, { capture: true, passive: true });
      }

      if (!pointerDownHandler) {
        pointerDownHandler = (e: PointerEvent | MouseEvent) => {
          if (!isFinePointerEvent(e)) return;
          lastPointerDownTime = Date.now();
        };
        const downEvent = typeof PointerEvent !== 'undefined' ? 'pointerdown' : 'mousedown';
        document.addEventListener(downEvent, pointerDownHandler as EventListener, { capture: true, passive: true });
      }

      if (!pointerLeaveHandler) {
        pointerLeaveHandler = () => {
          if (mode === 'pointer') {
            clearSpotlight(el.focusOverlay);
          }
        };
        const leaveEvent = typeof PointerEvent !== 'undefined' ? 'pointerleave' : 'mouseleave';
        document.documentElement.addEventListener(leaveEvent, pointerLeaveHandler);
      }

      if (!keyDownHandler) {
        keyDownHandler = (e: KeyboardEvent) => {
          if (!KEYBOARD_NAV_KEYS.has(e.key)) return;
          lastPointerDownTime = 0;
          if (mode !== 'keyboard') {
            mode = 'keyboard';
            hasPointerPos = false;
            if (el.focusOverlay) updateSpotlight(el.focusOverlay);
          }
        };
        document.addEventListener('keydown', keyDownHandler, { capture: true, passive: true });
      }

      if (!el.focusHandler) {
        el.focusHandler = (e: FocusEvent) => {
          if (!el.focusOverlay) return;
          // Ignore focusin caused by a recent mouse/pen pointerdown so pointer spotlight does not jump.
          if (mode === 'pointer' && Date.now() - lastPointerDownTime < POINTER_DOWN_SUPPRESS_MS) {
            return;
          }
          if (e.target instanceof Element && isWidgetElement(e.target)) {
            if (mode === 'keyboard') setMask(el.focusOverlay, 'none');
            return;
          }
          mode = 'keyboard';
          hasPointerPos = false;
          updateSpotlight(el.focusOverlay);
        };
        document.addEventListener('focusin', el.focusHandler);
      }

      if (!el.blurHandler) {
        el.blurHandler = (e: FocusEvent) => {
          if (!el.focusOverlay || mode !== 'keyboard') return;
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
          if (mode !== 'keyboard') return;
          scheduleSpotlightUpdate();
        };
        scrollHandler = scheduleUpdate;
        resizeHandler = scheduleUpdate;
        document.addEventListener('scroll', scrollHandler, { capture: true, passive: true });
        window.addEventListener('resize', resizeHandler, { passive: true });
      }

      if (!windowBlurHandler) {
        windowBlurHandler = () => {
          clearSpotlight(el.focusOverlay);
        };
        window.addEventListener('blur', windowBlurHandler);
      }

      if (!windowFocusHandler) {
        windowFocusHandler = () => {
          if (el.focusOverlay && mode === 'keyboard') updateSpotlight(el.focusOverlay);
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
