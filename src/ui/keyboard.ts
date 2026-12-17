// Panel keyboard navigation: focus initialization, Tab/Shift+Tab wrapping, and spatial arrow navigation.

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'select:not([disabled])',
  'input:not([disabled])',
  'a[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const EDITABLE_ROLES = '[role="textbox"], [role="searchbox"], [role="combobox"], [role="spinbutton"], [role="slider"]';

const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

let openSelectPopup: HTMLSelectElement | null = null;

export function isSelectPopupOpen(select: HTMLSelectElement): boolean {
  return openSelectPopup === select && select.isConnected;
}

export function clearSelectPopup(select?: HTMLSelectElement): void {
  if (!select || openSelectPopup === select) {
    openSelectPopup = null;
  }
}

export function trackSelectPopupKey(e: KeyboardEvent, panel: HTMLElement): void {
  const active = getActiveElementInPanel(panel);
  if (!(active instanceof HTMLSelectElement) || !active.classList.contains('kw-lang')) return;

  if (isSelectPopupOpen(active)) {
    if (e.key === 'Enter' || e.key === ' ') {
      openSelectPopup = null;
    }
    return;
  }

  if (e.key === ' ' || e.key === 'Enter' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown')) {
    openSelectPopup = active;
  }
}

export function isEditableElement(node: EventTarget | null): boolean {
  if (!(node instanceof Element)) return false;
  if (node.closest('input, textarea, select')) return true;

  const ceHost = node.closest('[contenteditable]');
  if (ceHost && ceHost.getAttribute('contenteditable') !== 'false') return true;
  if (node instanceof HTMLElement && node.isContentEditable) return true;

  return !!node.closest(EDITABLE_ROLES);
}

export function isInsideEditableTarget(e: KeyboardEvent): boolean {
  const pathTarget = typeof e.composedPath === 'function' ? e.composedPath()[0] : null;
  return isEditableElement(pathTarget ?? e.target);
}

export function getActiveElementInPanel(panel: HTMLElement): HTMLElement | null {
  const root = panel.getRootNode() as ShadowRoot | Document;
  const active = ('activeElement' in root && root.activeElement) || document.activeElement;
  return active instanceof HTMLElement ? active : null;
}

export function getPanelFocusable(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (node) => !node.hasAttribute('hidden') && !node.closest('[inert]'),
  );
}

export function getInitialPanelFocus(panel: HTMLElement): HTMLElement {
  const body = panel.querySelector<HTMLElement>('.kw-body');
  if (body) {
    const firstBodyControl = getPanelFocusable(body)[0];
    if (firstBodyControl) return firstBodyControl;
  }
  return getPanelFocusable(panel)[0] ?? panel;
}

export function focusElement(target: HTMLElement): void {
  target.focus({ preventScroll: true });
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

interface GridLayout {
  rows: HTMLElement[][];
  rowIndex: number;
  colIndex: number;
  items: HTMLElement[];
  index: number;
}

function getFallbackColumnCount(grid: HTMLElement): number {
  const template = typeof getComputedStyle === 'function' ? getComputedStyle(grid).gridTemplateColumns : '';
  if (template && template !== 'none') {
    const repeatMatch = template.match(/repeat\(\s*(\d+)/);
    if (repeatMatch) return Math.max(1, Number(repeatMatch[1]));
    const parts = template.trim().split(/\s+/).filter(Boolean);
    if (parts.length > 0) return parts.length;
  }
  if (grid.classList.contains('kw-prof-grid')) return 2;
  if (typeof window !== 'undefined' && window.innerWidth <= 420) return 3;
  return 4;
}

function groupTilesIntoRows(tiles: HTMLElement[], grid: HTMLElement): HTMLElement[][] {
  if (tiles.length === 0) return [];
  const rects = tiles.map((t) => t.getBoundingClientRect());
  const hasGeometry = rects.some((r) => r.width > 0 && r.height > 0);
  const rows: HTMLElement[][] = [];

  if (hasGeometry) {
    const rowTops: number[] = [];
    tiles.forEach((tile, i) => {
      const top = rects[i].top;
      const rIdx = rowTops.findIndex((rt) => Math.abs(rt - top) <= 6);
      if (rIdx === -1) {
        rowTops.push(top);
        rows.push([tile]);
      } else {
        rows[rIdx].push(tile);
      }
    });
  } else {
    const cols = getFallbackColumnCount(grid);
    for (let i = 0; i < tiles.length; i += cols) {
      rows.push(tiles.slice(i, i + cols));
    }
  }
  return rows;
}

function computeGridLayout(grid: HTMLElement, active: HTMLElement): GridLayout | null {
  const rows: HTMLElement[][] = [];
  const items: HTMLElement[] = [];
  let tileBuffer: HTMLElement[] = [];

  const flushTiles = () => {
    if (tileBuffer.length === 0) return;
    for (const row of groupTilesIntoRows(tileBuffer, grid)) {
      rows.push(row);
      items.push(...row);
    }
    tileBuffer = [];
  };

  for (const child of Array.from(grid.children) as HTMLElement[]) {
    if (child.matches('.kw-prof-tile:not([disabled]), .kw-tile:not([disabled])')) {
      tileBuffer.push(child);
    } else if (child.classList.contains('kw-tsize')) {
      flushTiles();
      const btns = Array.from(child.querySelectorAll<HTMLElement>('.kw-tsize-btn:not([disabled])'));
      if (btns.length > 0) {
        rows.push(btns);
        items.push(...btns);
      }
    }
  }
  flushTiles();

  const index = items.indexOf(active);
  if (index === -1) return null;

  let rowIndex = 0;
  let colIndex = 0;
  for (let r = 0; r < rows.length; r++) {
    const c = rows[r].indexOf(active);
    if (c !== -1) {
      rowIndex = r;
      colIndex = c;
      break;
    }
  }

  return { rows, rowIndex, colIndex, items, index };
}

function pickClosestInRow(row: HTMLElement[], source: HTMLElement, fallbackCol: number): HTMLElement {
  const sourceRect = source.getBoundingClientRect();
  if (sourceRect.width > 0) {
    const sourceCenter = sourceRect.left + sourceRect.width / 2;
    let best = row[0];
    let bestDist = Infinity;
    for (const candidate of row) {
      const rect = candidate.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const dist = Math.abs(center - sourceCenter);
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }
    return best;
  }
  return row[Math.min(fallbackCol, row.length - 1)];
}

function getNavigationBlocks(panel: HTMLElement): HTMLElement[] {
  return Array.from(
    panel.querySelectorAll<HTMLElement>('.kw-hdr, .kw-body .kw-prof-grid, .kw-body .kw-reset, .kw-body .kw-section-grid'),
  );
}

function getBlockEntryTarget(block: HTMLElement, direction: 'down' | 'up', source: HTMLElement, fallbackCol: number): HTMLElement | null {
  if (block.classList.contains('kw-hdr')) {
    const hdrControls = getPanelFocusable(block);
    if (hdrControls.length === 0) return null;
    return pickClosestInRow(hdrControls, source, fallbackCol);
  }
  if (block.classList.contains('kw-prof-grid') || block.classList.contains('kw-section-grid')) {
    const first = getPanelFocusable(block)[0];
    if (!first) return null;
    const layout = computeGridLayout(block, first);
    if (!layout) return first;
    const targetRow = direction === 'down' ? layout.rows[0] : layout.rows[layout.rows.length - 1];
    return pickClosestInRow(targetRow, source, fallbackCol);
  }
  if (block.matches('button:not([disabled])')) {
    return block;
  }
  return getPanelFocusable(block)[0] ?? null;
}

function moveAcrossBlocks(panel: HTMLElement, currentBlock: HTMLElement, direction: 'down' | 'up', source: HTMLElement, fallbackCol: number): boolean {
  const blocks = getNavigationBlocks(panel);
  const idx = blocks.indexOf(currentBlock);
  if (idx === -1) return false;
  const step = direction === 'down' ? 1 : -1;
  for (let i = idx + step; i >= 0 && i < blocks.length; i += step) {
    const target = getBlockEntryTarget(blocks[i], direction, source, fallbackCol);
    if (target) {
      focusElement(target);
      return true;
    }
  }
  return false;
}

export function handlePanelTab(e: KeyboardEvent, panel: HTMLElement): void {
  const focusables = getPanelFocusable(panel);
  if (focusables.length === 0) {
    e.preventDefault();
    panel.focus({ preventScroll: true });
    return;
  }

  const active = getActiveElementInPanel(panel);
  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (e.shiftKey) {
    if (active === first || active === panel || !active || !panel.contains(active)) {
      e.preventDefault();
      focusElement(last);
    }
  } else if (active === last || active === panel || !active || !panel.contains(active)) {
    e.preventDefault();
    focusElement(first);
  }
}

export function handlePanelArrowNavigation(e: KeyboardEvent, panel: HTMLElement): void {
  trackSelectPopupKey(e, panel);

  if (!ARROW_KEYS.has(e.key)) return;
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;

  const active = getActiveElementInPanel(panel);
  if (!active || (active !== panel && !panel.contains(active))) return;

  const isClosedLangSelect =
    active instanceof HTMLSelectElement &&
    active.classList.contains('kw-lang') &&
    !isSelectPopupOpen(active);

  if (!isClosedLangSelect && isInsideEditableTarget(e)) return;

  if (active === panel) {
    e.preventDefault();
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'End') {
      const focusables = getPanelFocusable(panel);
      if (focusables.length > 0) focusElement(focusables[focusables.length - 1]);
    } else {
      focusElement(getInitialPanelFocus(panel));
    }
    return;
  }

  // Tile grids (.kw-prof-grid and .kw-section-grid, including inline .kw-tsize rows)
  const grid = active.closest<HTMLElement>('.kw-prof-grid, .kw-section-grid');
  if (grid && active.matches('.kw-prof-tile, .kw-tile, .kw-tsize-btn')) {
    const layout = computeGridLayout(grid, active);
    if (!layout) return;

    e.preventDefault();
    const { rows, rowIndex, colIndex, items, index } = layout;

    switch (e.key) {
      case 'ArrowRight':
        if (index + 1 < items.length) focusElement(items[index + 1]);
        return;
      case 'ArrowLeft':
        if (index - 1 >= 0) focusElement(items[index - 1]);
        return;
      case 'Home':
        focusElement(items[0]);
        return;
      case 'End':
        focusElement(items[items.length - 1]);
        return;
      case 'ArrowDown':
        if (rowIndex + 1 < rows.length) {
          focusElement(pickClosestInRow(rows[rowIndex + 1], active, colIndex));
        } else {
          moveAcrossBlocks(panel, grid, 'down', active, colIndex);
        }
        return;
      case 'ArrowUp':
        if (rowIndex > 0) {
          focusElement(pickClosestInRow(rows[rowIndex - 1], active, colIndex));
        } else {
          moveAcrossBlocks(panel, grid, 'up', active, colIndex);
        }
        return;
    }
  }

  // Header controls (.kw-lang when closed and .kw-close)
  const hdr = active.closest<HTMLElement>('.kw-hdr');
  if (hdr) {
    const hdrControls = getPanelFocusable(hdr);
    const idx = hdrControls.indexOf(active);
    if (idx === -1) return;

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        if (idx - 1 >= 0) focusElement(hdrControls[idx - 1]);
        return;
      case 'ArrowRight':
        e.preventDefault();
        if (idx + 1 < hdrControls.length) focusElement(hdrControls[idx + 1]);
        return;
      case 'ArrowUp':
        e.preventDefault();
        return;
      case 'Home':
        e.preventDefault();
        focusElement(hdrControls[0]);
        return;
      case 'End':
        e.preventDefault();
        focusElement(hdrControls[hdrControls.length - 1]);
        return;
      case 'ArrowDown':
        e.preventDefault();
        moveAcrossBlocks(panel, hdr, 'down', active, idx);
        return;
    }
    return;
  }

  // Reset all button
  if (active.classList.contains('kw-reset')) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveAcrossBlocks(panel, active, 'up', active, 0);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveAcrossBlocks(panel, active, 'down', active, 0);
    }
  }
}
