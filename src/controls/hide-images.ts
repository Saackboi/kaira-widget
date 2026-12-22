// Surfaces existing image descriptions on pointer, touch, and keyboard focus.

import { PREFIX } from '../state';
import { register } from './base';
import { LANG, type LangPack } from '../lang';

const TOOLTIP_ID = `${PREFIX}-img-tooltip`;
const VIEWPORT_PAD = 8;

let cleanupTooltip: (() => void) | null = null;

function isInsideWidget(target: EventTarget | null): boolean {
  const host = document.getElementById(`${PREFIX}-host`);
  return !!(host && target instanceof Node && (target === host || host.contains(target)));
}

function resolveAriaLabelledBy(img: HTMLImageElement): string {
  const ids = img.getAttribute('aria-labelledby');
  if (!ids) return '';
  return ids
    .trim()
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent?.trim() || '')
    .filter(Boolean)
    .join(' ');
}

function getImageDescription(img: HTMLImageElement): string {
  const altAttr = img.getAttribute('alt');
  if (altAttr !== null) {
    const trimmed = altAttr.trim();
    if (trimmed) return trimmed;
    const aria = img.getAttribute('aria-label')?.trim() || resolveAriaLabelledBy(img);
    return aria || LANG.decorativeImage;
  }

  const aria = img.getAttribute('aria-label')?.trim() || resolveAriaLabelledBy(img);
  if (aria) return aria;

  const caption = img.closest('figure')?.querySelector('figcaption')?.textContent?.trim();
  if (caption) return caption;

  return LANG.noImageAlt;
}

function positionTooltip(
  tooltip: HTMLDivElement,
  clientX: number,
  clientY: number,
  anchorRect?: DOMRect,
): void {
  tooltip.style.visibility = 'hidden';
  tooltip.style.display = 'block';

  const rect = tooltip.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxX = Math.max(VIEWPORT_PAD, vw - rect.width - VIEWPORT_PAD);
  const maxY = Math.max(VIEWPORT_PAD, vh - rect.height - VIEWPORT_PAD);

  let x: number;
  let y: number;

  if (anchorRect) {
    x = Math.min(Math.max(VIEWPORT_PAD, anchorRect.left), maxX);
    y = anchorRect.bottom + 8;
    if (y + rect.height + VIEWPORT_PAD > vh) {
      y = anchorRect.top - rect.height - 8;
    }
    y = Math.min(Math.max(VIEWPORT_PAD, y), maxY);
  } else {
    x = clientX + 12;
    if (x + rect.width + VIEWPORT_PAD > vw) x = clientX - rect.width - 12;
    x = Math.min(Math.max(VIEWPORT_PAD, x), maxX);

    y = clientY + 12;
    if (y + rect.height + VIEWPORT_PAD > vh) y = clientY - rect.height - 12;
    y = Math.min(Math.max(VIEWPORT_PAD, y), maxY);
  }

  tooltip.style.left = `${Math.round(x)}px`;
  tooltip.style.top = `${Math.round(y)}px`;
  tooltip.style.visibility = 'visible';
}

function findFocusedImage(target: EventTarget | null): HTMLImageElement | null {
  if (!(target instanceof Element)) return null;
  if (target instanceof HTMLImageElement) return target;
  return target.querySelector('img');
}

register({
  id: 'hideImages',
  label: LANG.controls.hideImages,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',
  section: 'navigation',
  type: 'toggle',
  css: [
    `#${TOOLTIP_ID} {`,
    '  position: fixed; z-index: 999997;',
    '  background: #1f2937; color: #fff;',
    '  padding: 6px 10px; border-radius: 6px;',
    '  font-size: 13px; line-height: 1.4;',
    '  max-width: min(300px, calc(100vw - 16px)); pointer-events: none;',
    '  box-shadow: 0 2px 10px rgba(0,0,0,0.3);',
    '  display: none; white-space: pre-wrap; word-break: break-word;',
    '}',
  ].join('\n'),
  apply(on: boolean | string) {
    const active = !!on;
    let tooltip = document.getElementById(TOOLTIP_ID) as HTMLDivElement | null;
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.id = TOOLTIP_ID;
      tooltip.setAttribute('role', 'tooltip');
      document.body.appendChild(tooltip);
    }

    if (active) {
      if (cleanupTooltip) return;
      let activeImg: HTMLImageElement | null = null;
      let lastLang: LangPack | null = null;
      let anchorMode = false;

      const hide = () => {
        activeImg = null;
        lastLang = null;
        anchorMode = false;
        tooltip!.style.display = 'none';
      };

      const showForImage = (img: HTMLImageElement, clientX: number, clientY: number, anchored: boolean) => {
        if (img !== activeImg || lastLang !== LANG) {
          activeImg = img;
          lastLang = LANG;
          tooltip!.textContent = getImageDescription(img);
        }
        anchorMode = anchored;
        positionTooltip(tooltip!, clientX, clientY, anchored ? img.getBoundingClientRect() : undefined);
      };

      const onMouseMove = (e: MouseEvent) => {
        if (isInsideWidget(e.target)) {
          if (!anchorMode) hide();
          return;
        }
        const img = (e.target instanceof Element ? e.target.closest('img') : null) as HTMLImageElement | null;
        if (img) {
          showForImage(img, e.clientX, e.clientY, false);
        } else if (activeImg && !anchorMode) {
          hide();
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType !== 'touch' || isInsideWidget(e.target)) return;
        const img = (e.target instanceof Element ? e.target.closest('img') : null) as HTMLImageElement | null;
        if (img) {
          showForImage(img, 0, 0, true);
        } else if (activeImg) {
          hide();
        }
      };

      const onFocusIn = (e: FocusEvent) => {
        if (isInsideWidget(e.target)) {
          hide();
          return;
        }
        const img = findFocusedImage(e.target);
        if (img) {
          showForImage(img, 0, 0, true);
        } else if (activeImg) {
          hide();
        }
      };

      const onFocusOut = () => {
        if (anchorMode) hide();
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && activeImg) {
          hide();
        }
      };

      const onScrollOrResize = () => {
        if (!activeImg) return;
        if (!anchorMode || !activeImg.isConnected) {
          hide();
          return;
        }
        const rect = activeImg.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight) {
          hide();
        } else {
          positionTooltip(tooltip!, 0, 0, rect);
        }
      };

      document.addEventListener('mousemove', onMouseMove, { passive: true });
      document.addEventListener('pointerdown', onPointerDown, { passive: true });
      document.addEventListener('focusin', onFocusIn);
      document.addEventListener('focusout', onFocusOut);
      document.addEventListener('keydown', onKeyDown);
      window.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
      window.addEventListener('resize', onScrollOrResize, { passive: true });

      cleanupTooltip = () => {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('pointerdown', onPointerDown);
        document.removeEventListener('focusin', onFocusIn);
        document.removeEventListener('focusout', onFocusOut);
        document.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('scroll', onScrollOrResize, { capture: true });
        window.removeEventListener('resize', onScrollOrResize);
      };
    } else {
      if (cleanupTooltip) {
        cleanupTooltip();
        cleanupTooltip = null;
      }
      tooltip.style.display = 'none';
    }
  },
});
