# Test Plan 03 — Accessibility & Compatibility

**Scope:** Documentation-only test plan for keyboard interaction, WAI-ARIA dialog semantics, visual accessibility modes (`forced-colors`, `prefers-reduced-motion`), responsive breakpoints, and browser compatibility on `develop`. No tests or builds were executed.

## 1. Audited Accessibility & UI Behavior

- **Launcher & shortcut (`src/ui/container.ts:24-314`, `src/ui/keyboard.ts:43-58`):**
  - `#kaira-btn` has `role="button"` (native `<button type="button">`), `aria-expanded="false|true"`, `aria-controls="kaira-panel"`, `aria-keyshortcuts="Alt+Shift+A"`, and localized `aria-label` including `(Alt+Shift+A)` or `(Option+Shift+A)` on macOS.
  - Global shortcut activates on `Alt+Shift+A` (`e.code === 'KeyA'` or `e.key`), ignoring `repeat`, IME composition (`isComposing` / `keyCode === 229`), extra modifiers (`Ctrl`, `Meta`, `AltGraph`), `defaultPrevented`, disabled/detached launcher, open panel, and editable elements (`input`, `textarea`, `select`, `contenteditable`, ARIA `textbox`/`searchbox`/`combobox`/`spinbutton`/`slider`, including inside open host Shadow DOM via `composedPath()`).
  - One-time visual `<kbd>` hint (`kw-btn--hint`) animates at `350ms` for `3200ms` unless `prefers-reduced-motion: reduce`, `pref.animations`, or `kaira-shortcut-hint-seen === '1'`.
- **Modal dialog semantics (`src/ui/container.ts:127-194,288-358`, `src/ui/keyboard.ts:229-374`):**
  - `#kaira-panel` has `role="dialog"`, `aria-modal="true"`, `aria-labelledby="kaira-panel-title"`, `tabindex="-1"`. Closed state sets `inert` + `aria-hidden="true"`.
  - Opening removes `inert`/`aria-hidden` from panel, sets `inert` + `aria-hidden="true"` + `.is-hidden` on `#kaira-btn`, activates `#kaira-backdrop`, and focuses the first body control (first `.kw-prof-tile`).
  - `Tab` / `Shift+Tab` wrap inside the panel; spatial arrow keys (`ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`/`Home`/`End`) move across `.kw-hdr`, 2-column `.kw-prof-grid`, `.kw-reset`, and 4-column (3-column `<=420px`) `.kw-section-grid` + `.kw-tsize` stepper.
  - `Escape` closes the panel and restores focus to `lastFocusedTrigger` (or `#kaira-btn` if disconnected), except when `.kw-lang` `<select>` popup was opened via keyboard (`Space`/`Enter`/`F4`/`Alt+ArrowDown`), where first `Escape` clears popup tracking. Outside/backdrop click calls `closePanel(false)`.
- **Responsive & OS media rules (`src/ui/styles.css:154-170,842-1010`):**
  - Desktop panel width `clamp(300px, 94vw, 480px)`, max-height `min(calc(100dvh - 64px), 620px)`.
  - `<=768px`: centered fixed bottom sheet (`calc(100vw - 24px)`), `44x44px` touch targets on `.kw-close`, `.kw-tsize-btn`, `.kw-lang`, `env(safe-area-inset-bottom)`.
  - `<=540px` viewport height: compact header and `100dvh - 24px` max height.
  - `<=420px`: 3-column control grid.
  - `@media (forced-colors: active)` and `@media (prefers-reduced-motion: reduce)` rules included.

## 2. Unsupported Claims & Known Limits

1. **No declared WCAG 2.2 conformance or VPAT:** Neither `README.md` nor source files claim WCAG 2.2 Level AA/AAA conformance. Embedding the widget does not remediate host-page defects such as missing form labels or alternative text. Its image-description control exposes available text or indicates when it is absent; it does not generate a description. Existing automated/accessibility-tree checks are not a substitute for live screen-reader speech testing, which remains to be done.
2. **No host-document `inert` while modal is open (`src/ui/container.ts:127-160`):** `#kaira-panel` sets `aria-modal="true"` and traps `Tab` in JS, while `#kaira-backdrop` blocks pointer events; host DOM nodes do not receive `inert`, so screen readers that ignore `aria-modal` across Shadow DOM boundaries may browse background nodes with virtual cursor navigation.
3. **`aria-keyshortcuts` platform mismatch (`src/ui/container.ts:248`):** Always sets `aria-keyshortcuts="Alt+Shift+A"`, even on macOS where `aria-label` and `<kbd>` hint display `Option+Shift+A`.
4. **Incomplete Spanish translations (`src/lang/es.ts`, `src/ui/section.ts:26`):** `superFocus`, `tileOff`, `tileOn`, `tileLevel` are omitted from `ES`, and `saturation` badge (`Off`/`Low`/`High`) renders in English regardless of selected language.
5. **Target size on desktop (`src/ui/styles.css:407,438,800`):** Header `.kw-close` and `.kw-tsize-btn` are `36x36px` on desktop (`44x44px` at `max-width: 768px`). Verify target spacing and the WCAG 2.2 SC 2.5.8 exceptions in context; do not state conformance from dimensions alone.
6. **Modern CSS dependencies (`src/ui/styles.css`):** Uses `color-mix()`, `dvh`, `linear()` easing, `CSSStyleSheet.replaceSync()`, and `HTMLElement.inert`; legacy browsers without `color-mix()` or `inert` degrade visually or rely on `aria-hidden` + JS focus trapping.

## 3. Test Cases

| ID | Standard / Area | Steps & Context | Expected Result |
| :--- | :--- | :--- | :--- |
| **A11Y-01** | WAI-ARIA APG Modal Dialog | Click `#kaira-btn` (or press `Alt+Shift+A`), inspect DOM/accessibility tree with screen reader (NVDA/VoiceOver), press `Tab` / `Shift+Tab` past boundaries, press `Escape`. | Panel opens with `role="dialog"`, `aria-modal="true"`, accessible title `"Accessibility"` / `"Accesibilidad"`, focus on first profile tile, `#kaira-btn` `inert`/`aria-hidden="true"`; `Tab`/`Shift+Tab` wraps cleanly; `Escape` closes and returns focus to trigger. |
| **A11Y-02** | Spatial Arrow & `<select>` Guard | Inside open panel, navigate with `ArrowRight`/`Left`/`Up`/`Down`/`Home`/`End` across profiles, `Reset All`, Vision/Reading/Navigation grids, and header `.kw-lang`/`.kw-close`. Open `.kw-lang` with `Space` and press `ArrowDown` then `Escape`. | Arrow keys move spatially across grids and header; when `.kw-lang` popup is open, native `ArrowDown` changes option without hijacking focus, and first `Escape` does not close the dialog (`tests/keyboard-shortcut.test.ts:508-536`). |
| **A11Y-03** | Shortcut Collision & Editable Guard | On *Banking / SaaS form* page with `<input>`, `<textarea>`, `contenteditable="true"`, `contenteditable="false"` child, `[role="combobox"]`, and open Shadow DOM `<input>`, press `Alt+Shift+A`, `Ctrl+Alt+Shift+A`, and `Option+Shift+A` (macOS `e.key="Å"`). | Shortcut ignored inside all editable targets (including shadow `<input>`) and on extra modifiers/IME composition; opens panel on `contenteditable="false"` and macOS `Option+Shift+A`. |
| **A11Y-04** | Reduced Motion & Pause Animations | Test with OS `prefers-reduced-motion: reduce`; separately toggle Pause Animations while the hint and CSS transitions are active. | Hint does not auto-play under reduced motion; Pause Animations removes the hint and disables CSS animations/transitions. Separately record moving media or JavaScript animation that continues; the control does not pause those. This is not a WCAG conformance result. |
| **A11Y-05** | Forced Colors & Screen Reader Live Regions | Enable Windows High Contrast (`forced-colors: active`). Step `textSize` (`−`/`+`), toggle `contrast`, `saturation`, and `lowVision` profile. | Launcher button and `<kbd>` hint remain legible using system colors (`ButtonText`/`ButtonFace`); `textSize` `role="status"` announces `1/3`..`3/3`/`Off`; `aria-pressed` and `saturation` `aria-label` update dynamically. |
| **A11Y-06** | Responsive Viewports & Touch | Test at `320x568`, `375x667`, `844x390`, and `1440x900`; test 200% zoom and reflow at 400%/320 CSS px. Use touch with `readingGuide` and `hideImages`. | Record clipped content, horizontal overflow, and target reachability; verify the small-screen grid and touch behavior. Treat observed layout as evidence, not an automatic WCAG pass. |
| **A11Y-07** | Cross-Browser Engine Matrix | Execute smoke and dialog checks on Chrome/Edge (Chromium), Firefox (Gecko), Safari/WebKit on macOS/iOS, and Android Chrome. | Record differences in `adoptedStyleSheets`, `FontFace`, `backdrop-filter`, `mask-image`, `inert`, `color-mix()`, and scrollbar rendering. Safari/WebKit is an exploratory target; the project does not declare universal browser support. |

## 4. Primary References

- **W3C WCAG 2.2 Recommendation:** <https://www.w3.org/TR/WCAG22/>
- **W3C WAI-ARIA APG — Dialog (Modal) Pattern:** <https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/>
- **MDN — HTML `inert` attribute:** <https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/inert>
- **MDN — `@media (forced-colors)` & `@media (prefers-reduced-motion)`:** <https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors>
- **ANTAI — Ley 6 de 2002 (public transparency and access to information):** <https://antai.gob.pa/wp-content/uploads/2015/04/Ley-6-de-22-enero-2002.pdf>
- **SENADIS — disability legislation compendium including Ley 42 de 1999:** <https://senadis.gob.pa/documentos/DOCS-2023/01-COMPENDIO-LEGISLACION-DISCAPACIDAD.pdf>
