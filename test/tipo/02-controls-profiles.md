# Test Plan 02 — Real Control & Profile Behavior

**Scope:** Documentation-only functional test plan for all 14 user-facing controls, 4 one-click profiles, `Reset All`, and `localStorage` state restoration on `develop`. No tests or builds were executed.

## 1. Audited Controls & Profiles Inventory

### Vision (`src/ui/section.ts`, `src/controls/`)
1. **`contrast` (`src/controls/contrast.ts`):** Toggle. Adds `html.kaira-contrast` and `contrast(1.5)` via `#kaira-filter-overlay`.
2. **`largeCursor` (`src/controls/large-cursor.ts`):** Toggle. Adds `html.kaira-large-cursor`; sets `cursor: url("<resolved>/kaira-cursor.svg") 4 3, auto !important` on `*`, `*::before`, `*::after`.
3. **`monochrome` (`src/controls/monochrome.ts`):** Toggle. Adds `html.kaira-monochrome` and `grayscale(1)`. Mutually exclusive with `saturation` (turns `saturation` to `'off'`).
4. **`darkContrast` (`src/controls/dark-contrast.ts`):** Toggle. Adds `html.kaira-dark-contrast` and `invert(1) hue-rotate(180deg)` on overlay, plus matching double-inversion CSS on `img, video, canvas`.
5. **`saturation` (`src/controls/saturation.ts`):** Cycle (`'off'` → `'low'` → `'high'` → `'off'`). Applies `saturate(0.3)` (`low`) or `saturate(2)` (`high`) and `html.kaira-saturation-{low,high}`. Mutually exclusive with `monochrome`.

### Reading (`src/controls/`)
6. **`textSize` (`src/controls/text-size.ts`):** Custom stepper (`−` / `+`), 4 levels (`TEXT_SIZE_LEVELS = [16, 18, 20, 22]`, scales `1x`, `1.125x`, `1.25x`, `1.375x`), display `Off`, `1/3`, `2/3`, `3/3`. Clamped (does not wrap). Tracks up to `MAX_TRACKED_ELEMENTS = 5000` elements, preserves prior `!important` values, watches DOM via `MutationObserver`.
7. **`spacing` (`src/controls/spacing.ts`):** Toggle. Adds `body.kaira-spacing`; sets `letter-spacing: 0.12em !important; line-height: 1.8 !important; word-spacing: 0.16em !important` on `TEXT_TAGS` while excluding widget UI and icon selectors (`src/controls/exclusions.ts`).
8. **`readingGuide` (`src/controls/reading-guide.ts`):** Toggle. Shows `#kaira-reading-guide` (`28px` yellow translucent bar) following `mousemove`, `touchstart`/`touchmove`, and `focusin` outside `#kaira-host`.
9. **`dyslexiaFont` (`src/controls/dyslexia-font.ts`):** Toggle. Loads `OpenDyslexic-Regular.woff2` and `OpenDyslexic-Bold.woff2` and forces `font-family: "OpenDyslexic", sans-serif !important` on `html.kaira-dyslexia-font` excluding widget UI, SVGs, and icons. Does **not** alter `line-height`.

### Navigation (`src/controls/`)
10. **`animations` (`src/controls/animations.ts`):** Toggle. Adds `kaira-paused` on `html`, `#kaira-container`, and `#kaira-backdrop`; injects `animation: none !important; transition: none !important` on `*`, `*::before`, `*::after`; dismisses shortcut hint.
11. **`highlightLinks` (`src/controls/highlight-links.ts`):** Toggle. Adds `html.kaira-highlight-links`; applies `2px` underline (`text-underline-offset: 3px`) and `box-shadow: 0 0 0 2px #3b82f6` on `a` (zero layout shift).
12. **`highlightTitles` (`src/controls/highlight-titles.ts`):** Toggle. Adds `html.kaira-highlight-titles`; applies amber tint and `2px dashed #f59e0b` outline on `h1`–`h6` and `[role="heading"]` (solid on `:focus-visible`).
13. **`superFocus` (`src/controls/super-focus.ts`):** Toggle. Adds `html.kaira-super-focus` (amber focus ring) and `#kaira-focus-overlay` (`rgba(0,0,0,0.5)` with radial `mask-image` spotlight). Follows fine pointer (`POINTER_RADIUS = 180`), ignores touch, suppresses pointer-triggered `focusin` for `300ms`, switches to keyboard target on nav keys (`Tab`, arrows, `Home`/`End`, `PageUp`/`PageDown`), intersects clipping ancestors, clears on widget hover or viewport leave.
14. **`hideImages` (`src/controls/hide-images.ts`):** Toggle labeled **"Describe Images"** / **"Describir Imágenes"** (does **not** hide images). Shows `#kaira-img-tooltip` (`role="tooltip"`) on hover, touch tap, and keyboard `focusin` using priority: `alt` → `aria-label` → `aria-labelledby` → `<figcaption>`. Empty `alt=""` shows `[Decorative image]`; missing `alt` shows `[Image without description]`. `Escape` hides active tooltip.

### Profiles & Reset (`src/controls/profiles.ts`)
- **`seizure`:** `animations: true`, `saturation: 'low'`
- **`lowVision`:** `contrast: true`, `textSize: 2` (`1.25x`), `largeCursor: true`
- **`adhd`:** `superFocus: true`, `animations: true`, `highlightTitles: true`
- **`dyslexia`:** `dyslexiaFont: true`, `spacing: true`, `readingGuide: true`
- **`resetAll()`:** Resets all 14 controls and `activeProfile` (`''`), restores `textSize` inline baselines, leaves `pref.lang` intact, and saves `kaira-prefs`.

The “Seizure/Convulsions” profile currently enables CSS animation/transition suppression and low saturation. It does not stop moving media or JavaScript animation and is not a medical control.

## 2. Known Functional Limits

- **Filter composition (`src/controls/filters.ts`):** Relies on CSS `backdrop-filter`; host elements creating separate stacking contexts or browsers disabling `backdrop-filter` degrade silently. `darkContrast` un-inverts `img, video, canvas` only (not `<svg>`, CSS `background-image`, or nested `<iframe>`s).
- **Text size scaling (`src/controls/text-size.ts:2-4,13`):** Stops tracking new elements after `5000` elements; dynamic host stylesheet edits (media queries / class swaps without inline `style` mutation) are not re-measured; host shadow DOM trees are not traversed.
- **Animations (`src/controls/animations.ts`):** Pauses CSS animations/transitions only; cannot pause `<video>`, animated GIF/WebP, `<marquee>`, or JS `requestAnimationFrame` loops.
- **Spacing (`src/controls/spacing.ts`):** Only targets `TEXT_TAGS`; plain text directly inside `<div>` or `<button>` without inner tags relies on inheritance.
- **Describe Images (`src/controls/hide-images.ts`):** Inspects light-DOM `<img>` only; ignores CSS background images and `<svg>` graphics.
- **Language persistence & partial Spanish pack (`src/lang/es.ts`, `src/ui/section.ts:26`):** `superFocus`, `tileOff`, `tileOn`, `tileLevel` are missing in `ES` and fall back to English (`Super Focus`, `Off`, `On`, `Nv`); `saturation` badge (`Off`/`Low`/`High`) is always capitalized English.

## 3. Test Cases

| ID | Feature | Steps | Expected Result |
| :--- | :--- | :--- | :--- |
| **CTL-01** | Filter Composition & Order Independence | Enable `contrast`, `darkContrast`, `monochrome`; reset; re-enable in reverse order (`monochrome` → `darkContrast` → `contrast`). | `#kaira-filter-overlay` has `backdrop-filter: invert(1) hue-rotate(180deg) contrast(1.5) grayscale(1)` in both orders; `html.style.filter` stays empty; `img`/`video`/`canvas` remain natural-toned under `darkContrast`. |
| **CTL-02** | Monochrome ↔ Saturation Exclusivity | Cycle `saturation` to `Low`, click `monochrome`, then click `saturation` again. | Enabling `monochrome` resets `saturation` to `Off` (`Saturation: Off`); cycling `saturation` disables `monochrome` (`aria-pressed="false"`). |
| **CTL-03** | Text Size Baseline, Clamping & Dynamic DOM | On host page with `14px !important`, `1.25rem`, and `.material-symbols-outlined` (`24px`), click `+` 4 times, inject a `<p style="font-size:12px">`, mutate host `1.25rem` → `20px`, click `−` back to `Off`. | Counter clamps at `3/3` and `Off` (`aria-disabled="true"`); `14px !important` scales without compounding (`15.75px` → `17.5px` → `19.25px`) and restores `14px !important`; icon stays `24px`; dynamic nodes scale and restore accurately. |
| **CTL-04** | Text Size 5,000-Element Cap | Render 5,500 `<p>` nodes; set `textSize` to `2/3`; verify DOM beyond 5,000 and remove 1,000 nodes + add 100 new nodes. | First 5,000 tracked elements scale cleanly without freezing; after removal frees capacity, newly added nodes scale (`src/controls/text-size.ts:103-109`). |
| **CTL-05** | Spacing & Dyslexia Exclusions | Enable `spacing` and `dyslexiaFont` on page with headings, paragraphs, `<svg>`, `.lucide-*`, `.material-symbols-outlined`, and `#kaira-host`. | Readable text gets `OpenDyslexic` (no `line-height` override from `dyslexiaFont`) and `spacing` (`0.12em`/`1.8`/`0.16em`); widget UI and icon glyphs keep `normal` spacing and original icon fonts. |
| **CTL-06** | Super Focus Dual Mode & Clipping | Enable `superFocus`. Move mouse over text, simulate touch `pointermove`, click an input, press `Tab`, scroll input outside `overflow-y:auto` container, hover `#kaira-host`, disable. | Spotlight follows mouse (`180px` radius), ignores touch, suppresses pointer-click `focusin` jump (`300ms`), switches to element spotlight on `Tab`, clears mask when scrolled offscreen or hovering widget, and removes `#kaira-focus-overlay` and listeners on disable. |
| **CTL-07** | Describe Images (`hideImages`) Semantics | Enable `hideImages`. Hover/focus `<img>` with `alt="Chart"`, `alt=""`, missing `alt`, `<figure><figcaption>`, and `aria-labelledby`. Press `Escape`. | Displays `"Chart"`, `"[Decorative image]"`, `"[Image without description]"` (never URL filename), figcaption, and `aria-labelledby` text; `Escape` hides tooltip; widget images ignored. |
| **CTL-08** | Profiles, Manual Override & Reset | Activate `lowVision`, switch to `adhd`, switch language `en` → `es`, then toggle `highlightLinks` manually and click `Reset All`. | Switching profiles clears prior profile's `textSize` and `contrast`; language switch preserves `activeProfile`; manual toggle clears `activeProfile`; `Reset All` clears all 14 controls while keeping `pref.lang` (`es`). |
| **CTL-09** | State Restoration Across Reload | Enable `darkContrast`, `textSize: 1`, `readingGuide`, `es` language; reload page. | `init()` restores language, control classes, `1/3` text scale, and tile badges from `kaira-prefs`. |

## 4. Standards Used as Test References

- **W3C WCAG 2.2:** Relevant criteria include 1.4.3 Contrast, 1.4.4 Resize Text, 1.4.10 Reflow, 1.4.12 Text Spacing, 2.2.2 Pause/Stop/Hide, 2.4.7 Focus Visible, and 2.5.8 Target Size (Minimum). Use them as test references; this mapping is not a conformance claim. <https://www.w3.org/TR/WCAG22/>
- **MDN — `backdrop-filter`:** <https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter>
- **MDN — `MutationObserver`:** <https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver>
- **MDN — `mask-image`:** <https://developer.mozilla.org/en-US/docs/Web/CSS/mask-image>
