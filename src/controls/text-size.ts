// Text sizing control with clamped + / - steps, baseline-relative scaling, and exact restoration.
// Limits: tracks up to MAX_TRACKED_ELEMENTS (5000) non-widget, non-icon HTML elements when active;
// stylesheet rule edits made dynamically by the host after activation are not re-measured unless
// an element's inline style or DOM subtree mutates.

import { TEXT_SIZE_LEVELS, pref, el, savePrefs } from '../state';
import { register } from './base';
import { TYPOGRAPHY_EXCLUDE_SELECTOR } from './exclusions';
import { LANG } from '../lang';
import { textSizeHTML } from '../ui/templates';
import { clearActiveProfile } from '../ui/section';

const MAX_TRACKED_ELEMENTS = 5000;

const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'META', 'LINK', 'TITLE',
  'BR', 'HR', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED',
  'MAP', 'AREA', 'SVG',
]);

const TYPOGRAPHY_TAGS = new Set([
  'HTML', 'BODY', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'TD', 'TH',
  'DT', 'DD', 'BLOCKQUOTE', 'FIGCAPTION', 'LABEL', 'INPUT', 'TEXTAREA',
  'SELECT', 'BUTTON', 'LEGEND', 'CAPTION',
]);

interface SavedFontState {
  inlineValue: string;
  inlinePriority: string;
  baselinePx: number;
  appliedValue: string;
}

const scaledElements = new Map<HTMLElement, SavedFontState>();
let observer: MutationObserver | null = null;
let isApplying = false;
let hasPendingRemovals = false;

function getScale(level: number): number {
  const target = TEXT_SIZE_LEVELS[level] ?? TEXT_SIZE_LEVELS[0];
  return target / TEXT_SIZE_LEVELS[0];
}

function formatPx(px: number): string {
  return `${Math.round(px * 100) / 100}px`;
}

function readComputedPx(node: HTMLElement): number {
  const val = parseFloat(getComputedStyle(node).fontSize);
  return Number.isFinite(val) && val > 0 ? val : 16;
}

function isExcluded(node: Element): boolean {
  if (!(node instanceof HTMLElement)) return true;
  if (SKIP_TAGS.has(node.tagName)) return true;
  if (node.closest('[id^="kaira-"]')) return true;
  if (node.closest('svg')) return true;
  if (node.matches(TYPOGRAPHY_EXCLUDE_SELECTOR)) return true;
  return false;
}

function shouldScaleElement(node: HTMLElement, elPx: number, parentPx: number | null): boolean {
  if (node === document.documentElement || node === document.body) return true;
  if (node.style.getPropertyValue('font-size')) return true;
  if (parentPx !== null && Math.abs(elPx - parentPx) > 0.05) return true;
  return TYPOGRAPHY_TAGS.has(node.tagName);
}

function restoreInlineFontSize(node: HTMLElement, state: SavedFontState): void {
  if (!node.isConnected) return;
  if (state.inlineValue) {
    node.style.setProperty('font-size', state.inlineValue, state.inlinePriority);
  } else {
    node.style.removeProperty('font-size');
  }
}

function applyScaledFontSize(node: HTMLElement, state: SavedFontState, scale: number): void {
  if (!node.isConnected) return;
  const val = formatPx(state.baselinePx * scale);
  // Use !important only when needed (prior host !important or non-root element) or uniformly
  // so host !important inline/CSS rules are reliably overridden and exact restoration works.
  const priority = state.inlinePriority || (node === document.documentElement ? '' : 'important');
  node.style.setProperty('font-size', val, priority);
  state.appliedValue = val;
}

function collectScaledAncestors(roots: HTMLElement[]): Array<[HTMLElement, SavedFontState]> {
  const ancestors = new Map<HTMLElement, SavedFontState>();
  for (const root of roots) {
    let cur: HTMLElement | null = root.parentElement;
    while (cur) {
      const state = scaledElements.get(cur);
      if (state) ancestors.set(cur, state);
      cur = cur.parentElement;
    }
  }
  const htmlState = scaledElements.get(document.documentElement);
  if (htmlState) ancestors.set(document.documentElement, htmlState);
  return Array.from(ancestors.entries());
}

function scaleRoots(roots: HTMLElement[], scale: number): void {
  if (roots.length === 0) return;

  if (hasPendingRemovals || scaledElements.size >= MAX_TRACKED_ELEMENTS) {
    for (const [node] of scaledElements) {
      if (!node.isConnected) scaledElements.delete(node);
    }
    hasPendingRemovals = false;
  }
  if (scaledElements.size >= MAX_TRACKED_ELEMENTS) return;

  isApplying = true;
  try {
    // Temporarily restore scaled ancestors so new elements measure against the true unscaled baseline.
    const ancestors = collectScaledAncestors(roots);
    for (const [anc, state] of ancestors) {
      restoreInlineFontSize(anc, state);
    }

    const pending: Array<[HTMLElement, SavedFontState]> = [];
    const queue: HTMLElement[] = [...roots];

    while (queue.length > 0 && scaledElements.size + pending.length < MAX_TRACKED_ELEMENTS) {
      const node = queue.shift()!;
      if (isExcluded(node)) continue;

      if (!scaledElements.has(node)) {
        const elPx = readComputedPx(node);
        const parentPx = node.parentElement instanceof HTMLElement ? readComputedPx(node.parentElement) : null;
        if (shouldScaleElement(node, elPx, parentPx)) {
          pending.push([
            node,
            {
              inlineValue: node.style.getPropertyValue('font-size'),
              inlinePriority: node.style.getPropertyPriority('font-size'),
              baselinePx: elPx,
              appliedValue: '',
            },
          ]);
        }
      }

      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        if (child instanceof HTMLElement) queue.push(child);
      }
    }

    for (const [anc, state] of ancestors) {
      applyScaledFontSize(anc, state, scale);
    }
    for (const [node, state] of pending) {
      scaledElements.set(node, state);
      applyScaledFontSize(node, state, scale);
    }
  } finally {
    observer?.takeRecords();
    isApplying = false;
  }
}

function refreshHostUpdatedElements(targets: HTMLElement[], scale: number): void {
  if (targets.length === 0) return;

  isApplying = true;
  try {
    const ancestors = collectScaledAncestors(targets);
    for (const [anc, state] of ancestors) {
      restoreInlineFontSize(anc, state);
    }

    for (const node of targets) {
      const state = scaledElements.get(node);
      if (!state || !node.isConnected) continue;
      state.inlineValue = node.style.getPropertyValue('font-size');
      state.inlinePriority = node.style.getPropertyPriority('font-size');
      state.baselinePx = readComputedPx(node);
    }

    for (const [anc, state] of ancestors) {
      applyScaledFontSize(anc, state, scale);
    }
    for (const node of targets) {
      const state = scaledElements.get(node);
      if (state) applyScaledFontSize(node, state, scale);
    }
  } finally {
    observer?.takeRecords();
    isApplying = false;
  }
}

function startObserver(): void {
  if (observer || typeof MutationObserver === 'undefined') return;
  observer = new MutationObserver((records) => {
    if (isApplying || pref.textSize <= 0) return;

    const scale = getScale(pref.textSize);
    const addedRoots: HTMLElement[] = [];
    const updatedTracked: HTMLElement[] = [];

    for (const rec of records) {
      if (rec.type === 'childList') {
        for (let i = 0; i < rec.removedNodes.length; i++) {
          const n = rec.removedNodes[i];
          if (n instanceof HTMLElement) {
            scaledElements.delete(n);
            if (n.childElementCount > 0) hasPendingRemovals = true;
          }
        }
        if (scaledElements.size < MAX_TRACKED_ELEMENTS || hasPendingRemovals) {
          for (let i = 0; i < rec.addedNodes.length; i++) {
            const n = rec.addedNodes[i];
            if (n instanceof HTMLElement && !isExcluded(n)) {
              addedRoots.push(n);
            }
          }
        }
      } else if (rec.type === 'attributes' && rec.target instanceof HTMLElement) {
        const target = rec.target;
        const state = scaledElements.get(target);
        if (state) {
          const curVal = target.style.getPropertyValue('font-size');
          const curPrio = target.style.getPropertyPriority('font-size');
          const expectedPrio = state.inlinePriority || (target === document.documentElement ? '' : 'important');
          if (curVal !== state.appliedValue || curPrio !== expectedPrio) {
            updatedTracked.push(target);
          }
        } else if (!isExcluded(target) && target.style.getPropertyValue('font-size')) {
          addedRoots.push(target);
        }
      }
    }

    if (updatedTracked.length > 0) {
      refreshHostUpdatedElements(updatedTracked, scale);
    }
    if (addedRoots.length > 0 && (scaledElements.size < MAX_TRACKED_ELEMENTS || hasPendingRemovals)) {
      scaleRoots(addedRoots, scale);
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style'],
  });
}

function stopObserver(): void {
  if (!observer) return;
  observer.disconnect();
  observer = null;
}

export function applyTextSize(level: number): void {
  const clamped = Math.max(0, Math.min(TEXT_SIZE_LEVELS.length - 1, level));

  if (clamped === 0) {
    stopObserver();
    if (scaledElements.size === 0) return;
    isApplying = true;
    try {
      for (const [node, state] of scaledElements) {
        restoreInlineFontSize(node, state);
      }
      scaledElements.clear();
    } finally {
      isApplying = false;
    }
    return;
  }

  const scale = getScale(clamped);
  if (scaledElements.size === 0) {
    scaleRoots([document.documentElement], scale);
  } else {
    isApplying = true;
    try {
      for (const [node, state] of scaledElements) {
        if (!node.isConnected) {
          scaledElements.delete(node);
          continue;
        }
        applyScaledFontSize(node, state, scale);
      }
    } finally {
      observer?.takeRecords();
      isApplying = false;
    }
  }
  startObserver();
}

function changeTextSize(delta: number): void {
  const next = Math.max(0, Math.min(TEXT_SIZE_LEVELS.length - 1, pref.textSize + delta));
  if (next === pref.textSize) return;
  pref.textSize = next;
  applyTextSize(pref.textSize);
  syncUI();
  clearActiveProfile();
  savePrefs();
}

function syncUI(): void {
  if (!el.textSizeDisplay) return;
  el.textSizeDisplay.textContent =
    pref.textSize > 0 ? `${pref.textSize}/${TEXT_SIZE_LEVELS.length - 1}` : LANG.tileOff;

  const ctl = el.textSizeDisplay.parentElement;
  if (!ctl) return;
  const minus = ctl.querySelector('.kw-tsize-btn:first-child');
  const plus = ctl.querySelector('.kw-tsize-btn:last-child');
  if (minus) minus.setAttribute('aria-disabled', pref.textSize <= 0 ? 'true' : 'false');
  if (plus) plus.setAttribute('aria-disabled', pref.textSize >= TEXT_SIZE_LEVELS.length - 1 ? 'true' : 'false');
}

register({
  id: 'textSize',
  label: LANG.controls.textSize,
  icon: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>',
  section: 'reading',
  type: 'toggle',
  apply(_on: boolean | string) { /* text-size uses custom UI, not this toggle */ },
  syncUI,
  buildUI() {
    const display = pref.textSize > 0 ? `${pref.textSize}/${TEXT_SIZE_LEVELS.length - 1}` : LANG.tileOff;
    const html = textSizeHTML(
      this.icon,
      LANG.controls.textSize,
      LANG.textSizeDecrease,
      LANG.textSizeIncrease,
      display,
    );
    const row = document.createElement('div');
    row.innerHTML = html;

    const minus = row.querySelector('.kw-tsize-btn:first-child') as HTMLButtonElement;
    const plus = row.querySelector('.kw-tsize-btn:last-child') as HTMLButtonElement;
    el.textSizeDisplay = row.querySelector('.kw-tsize-disp') as HTMLSpanElement;

    minus.addEventListener('click', () => changeTextSize(-1));
    plus.addEventListener('click', () => changeTextSize(1));
    syncUI();

    return row.firstElementChild as HTMLElement;
  },
});
