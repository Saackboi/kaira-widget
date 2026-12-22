// Section and tile building logic. Visual layer is in styles.css + templates.ts.

import { pref, el, savePrefs } from '../state';
import { registry, type Control, type ControlSection } from '../controls/base';
import { LANG } from '../lang';
import { tileHTML, sectionHTML } from './templates';

function getSectionLabel(section: ControlSection): string {
  switch (section) {
    case 'vision':
      return LANG.sectionVision;
    case 'reading':
      return LANG.sectionReading;
    case 'navigation':
      return LANG.sectionNavigation;
  }
}

// Read current state from pref, return [active, badgeText].
function tileState(control: Control): [boolean, string] {
  const key = control.id as keyof typeof pref;
  const val = pref[key];
  const active = control.type === 'cycle'
    ? val !== 'off'
    : val === true || (typeof val === 'number' && val > 0);
  let badge = '';
  if (control.type === 'cycle') {
    if (control.id === 'saturation') {
      const level = String(val) as keyof typeof LANG.saturationLevels;
      badge = LANG.saturationLevels[level] ?? (String(val).charAt(0).toUpperCase() + String(val).slice(1));
    } else {
      badge = String(val).charAt(0).toUpperCase() + String(val).slice(1);
    }
  } else if (typeof val === 'number' && val > 0) {
    badge = `${LANG.tileLevel} ${val}`;
  } else {
    badge = active ? LANG.tileOn : LANG.tileOff;
  }
  return [active, badge];
}

// Toggle tile classes, ARIA state, and badge text to match current pref.
function updateTileDOM(tile: Element, badge: Element, control: Control): void {
  const [active, badgeText] = tileState(control);
  tile.classList.toggle('is-on', active);
  badge.classList.toggle('is-on', active);

  const badgeTxt = badge.querySelector('.kw-tile-badge-txt');
  if (badgeTxt) {
    badgeTxt.textContent = badgeText;
  } else {
    badge.textContent = badgeText;
  }

  if (control.type === 'cycle') {
    const label = LANG.controls[control.id] || control.label;
    tile.setAttribute('aria-label', `${label}: ${badgeText}`);
  } else {
    tile.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

// Handle tile click: toggle pref, apply control, sync visual.
function bindTile(tile: HTMLElement, control: Control): void {
  tile.addEventListener('click', () => {
    const key = control.id as keyof typeof pref;
    let changed = false;
    if (control.type === 'cycle') {
      if (control.cycleNext) {
        const prev = pref[key];
        control.cycleNext();
        changed = pref[key] !== prev;
      }
    } else {
      const newVal = !pref[key] as boolean;
      (pref as unknown as Record<string, unknown>)[key] = newVal;
      control.apply(newVal as boolean);
      changed = true;
    }
    if (changed) {
      clearActiveProfile();
      savePrefs();
    }
    updateTileDOM(tile, tile.querySelector('.kw-tile-badge')!, control);
  });
}

export function buildSection(section: ControlSection): HTMLElement | null {
  const controls = registry.filter((c) => c.section === section && c.id !== 'profiles');
  if (controls.length === 0) return null;

  const tilesHtml = controls.map((c) => {
    const label = LANG.controls[c.id] || c.label;
    const [active, badge] = tileState(c);
    return tileHTML(c.id, c.icon, label, badge, active, c.type === 'cycle');
  }).join('');

  const wrapper = document.createElement('div');
  wrapper.innerHTML = sectionHTML(getSectionLabel(section), tilesHtml);

  // Bind events after DOM insertion.
  const tileEls = wrapper.querySelectorAll('.kw-tile');
  tileEls.forEach((t, i) => bindTile(t as HTMLElement, controls[i]));

  // Full-width for custom buildUI controls (styled via CSS).
  controls.forEach((c, i) => {
    if (c.buildUI) {
      const custom = c.buildUI()!;
      (tileEls[i] as HTMLElement).replaceWith(custom);
    }
  });

  return wrapper.firstElementChild as HTMLElement;
}

export function buildProfilesSection(): HTMLElement | null {
  const ctrl = registry.find((c) => c.id === 'profiles');
  if (!ctrl || !ctrl.buildUI) return null;
  return ctrl.buildUI()!;
}

export function syncProfileTiles(): void {
  if (!el.container) return;
  el.container.querySelectorAll('.kw-prof-tile').forEach((node) => {
    const profEl = node as HTMLElement;
    const isOn = profEl.dataset.profile === pref.activeProfile;
    profEl.classList.toggle('is-on', isOn);
    profEl.setAttribute('aria-pressed', isOn ? 'true' : 'false');
  });
}

export function clearActiveProfile(): void {
  if (!pref.activeProfile) return;
  pref.activeProfile = '';
  syncProfileTiles();
}

// Sync every registered control tile and profile tile to match current pref state.
export function syncTileStates(): void {
  if (!el.container) return;
  for (const control of registry) {
    if (control.syncUI && control.type !== 'cycle') control.syncUI();
    const tile = el.container.querySelector(`[data-control="${control.id}"]`);
    if (!tile) continue;
    const badge = tile.querySelector('.kw-tile-badge');
    if (badge) updateTileDOM(tile, badge, control);
  }
  syncProfileTiles();
}
