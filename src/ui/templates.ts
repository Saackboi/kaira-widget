// Pure HTML template functions. No events, no logic, no styles.
// Changing the widget look → this file + styles.css.

const CHECK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

export function tileHTML(
  controlId: string,
  icon: string,
  label: string,
  badge: string,
  active: boolean,
  isCycle = false,
): string {
  const stateAttr = isCycle
    ? `aria-label="${label}: ${badge}"`
    : `aria-pressed="${active ? 'true' : 'false'}"`;
  return `<button type="button" class="kw-tile${active ? ' is-on' : ''}" data-control="${controlId}" ${stateAttr}>
    <span class="kw-tile-icon" aria-hidden="true">${icon}</span>
    <span class="kw-tile-lbl">${label}</span>
    <span class="kw-tile-badge${active ? ' is-on' : ''}" aria-hidden="true"><span class="kw-tile-check">${CHECK_SVG}</span><span class="kw-tile-badge-txt">${badge}</span></span>
  </button>`;
}

export function sectionHTML(title: string, tilesHtml: string): string {
  return `<section class="kw-section">
    <div class="kw-section-hdr"><h3 class="kw-section-title">${title}</h3></div>
    <div class="kw-section-grid">${tilesHtml}</div>
  </section>`;
}

export function profileTileHTML(
  profileId: string,
  icon: string,
  label: string,
  desc: string,
  active: boolean,
  activeLabel: string,
): string {
  return `<button type="button" class="kw-prof-tile${active ? ' is-on' : ''}" data-profile="${profileId}" aria-pressed="${active ? 'true' : 'false'}">
    <span class="kw-prof-top">
      <span class="kw-prof-icon" aria-hidden="true">${icon}</span>
      <span class="kw-prof-status" aria-hidden="true">${CHECK_SVG}<span>${activeLabel}</span></span>
    </span>
    <span class="kw-prof-lbl">${label}</span>
    <span class="kw-prof-desc">${desc}</span>
  </button>`;
}

export function textSizeHTML(
  icon: string,
  label: string,
  decAria: string,
  incAria: string,
  display: string,
): string {
  return `<div class="kw-tsize">
    <span class="kw-tsize-lbl">
      <span class="kw-tsize-icon" aria-hidden="true">${icon}</span>
      <span>${label}</span>
    </span>
    <div class="kw-tsize-ctl">
      <button type="button" class="kw-tsize-btn" aria-label="${decAria}">\u2212</button>
      <span class="kw-tsize-disp" role="status" aria-live="polite">${display}</span>
      <button type="button" class="kw-tsize-btn" aria-label="${incAria}">+</button>
    </div>
  </div>`;
}
