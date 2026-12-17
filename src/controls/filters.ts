// Shared compositor for page-wide visual filters (contrast, darkContrast, monochrome, saturation).
// Uses a non-interactive backdrop-filter overlay so host fixed/sticky geometry and the widget itself stay isolated.

import { PREFIX, el, pref } from '../state';

export const FILTER_OVERLAY_ID = `${PREFIX}-filter-overlay`;

type BackdropStyle = CSSStyleDeclaration & { webkitBackdropFilter: string };

// Build deterministic filter chain; monochrome takes precedence over saturation if both are set.
export function buildFilterValue(): string {
  const parts: string[] = [];
  if (pref.darkContrast) parts.push('invert(1) hue-rotate(180deg)');
  if (pref.contrast) parts.push('contrast(1.5)');
  if (pref.monochrome) parts.push('grayscale(1)');
  else if (pref.saturation === 'low') parts.push('saturate(0.3)');
  else if (pref.saturation === 'high') parts.push('saturate(2)');
  return parts.join(' ');
}

function getOrCreateOverlay(): HTMLDivElement {
  if (el.filterOverlay && el.filterOverlay.isConnected) return el.filterOverlay;
  const existing = document.getElementById(FILTER_OVERLAY_ID) as HTMLDivElement | null;
  if (existing) {
    el.filterOverlay = existing;
    return existing;
  }
  const overlay = document.createElement('div');
  overlay.id = FILTER_OVERLAY_ID;
  overlay.setAttribute('aria-hidden', 'true');
  document.body.appendChild(overlay);
  el.filterOverlay = overlay;
  return overlay;
}

export function syncFilterOverlay(): void {
  const filterValue = buildFilterValue();
  if (!filterValue) {
    if (el.filterOverlay) {
      el.filterOverlay.style.display = 'none';
      const s = el.filterOverlay.style as BackdropStyle;
      s.backdropFilter = '';
      s.webkitBackdropFilter = '';
    }
    return;
  }

  const overlay = getOrCreateOverlay();
  const s = overlay.style as BackdropStyle;
  s.backdropFilter = filterValue;
  s.webkitBackdropFilter = filterValue;
  overlay.style.display = 'block';
}
