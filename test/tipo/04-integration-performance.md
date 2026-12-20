# Test Plan 04 — Script Integration, Packaging & Performance

**Scope:** Documentation-only test plan for `<script>` embedding, SPA/DOM lifecycle, browser extension packaging, runtime performance budgets, and realistic Panama/international site archetypes on `develop`. No tests or builds were executed.

## 1. Audited Integration & Packaging Facts

- **Standalone distribution (`README.md:6-24,57-65`, `vite.config.ts`):** Builds an IIFE bundle (`dist/kaira.js`) paired with co-hosted `kaira-cursor.svg`, `OpenDyslexic-Regular.woff2` (`115,280 B`), `OpenDyslexic-Bold.woff2` (`120,356 B`), and `OpenDyslexic-OFL.txt` (`4,453 B`). `README.md:54` cites `~29 KB` (`~7.5 KB` gzipped) — unverified locally since builds were not run.
- **Synchronous `currentScript` dependency (`src/index.ts:27`, `src/state.ts:6-9`, `src/styles.ts:18-22`):** `SITE_KEY`, `SCRIPT_SRC`, and `SCRIPT_NONCE` are captured synchronously at IIFE evaluation time via `document.currentScript`.
- **Idempotent initialization (`src/index.ts:103-168`):** Checks `if (document.getElementById('kaira-host')) return;`, defers to `DOMContentLoaded` if `document.readyState === 'loading'`, otherwise runs `init()` immediately. Creates `#kaira-backdrop`, `#kaira-host` (open Shadow DOM), global styles once (`globalInjected`), and global `click`/`keydown` listeners.
- **Extension packaging (`scripts/copy-extensions.cjs`, `extensions/*/manifest.json`):** `npm run build` copies `kaira.js` + 4 assets and generates `16`/`48`/`128` PNG icons into `extensions/chrome/`, `extensions/edge/` (MV3), and `extensions/firefox/` (MV2, `gecko.id: kaira-widget@kaira.io`).
- **WordPress plugin status (`AGENTS.md:11`):** Explicitly *"planned but not yet implemented"* — no WordPress wrapper exists in the repository.

## 2. Unsupported Claims & Known Limits

1. **Classic-script requirement (`document.currentScript`):** In module execution, `document.currentScript` is `null`; `data-site-key`, nonce capture, and script-relative asset URL capture therefore have no value. Depending on the page route, bare relative asset paths may resolve somewhere unintended. Test and document this limitation; do not describe module loading as supported.
2. **Manifest vs. package version drift:** `package.json` is `0.1.0` while `extensions/*/manifest.json` declares `"version": "1.0"`.
3. **WordPress plugin unsupported:** Any test plan claiming WordPress shortcode/admin integration is unsupported until implemented.
4. **Z-index / Top-Layer stacking limits (`src/ui/styles.css:76`, `src/controls/`):** `#kaira-container` (`999999`) sits above `#kaira-backdrop` (`999998`), tooltips/guide/focus overlay (`999997`), and filter overlay (`999996`), but host elements using CSS Top Layer (`<dialog>.showModal()`, `popover`) or higher `z-index` values can obscure the widget.
5. **SPA / Large-DOM performance limits (`src/controls/text-size.ts:13,189-243`):** `textSize` caps tracking at `5000` elements and observes `document.documentElement` (`childList`, `subtree`, `attributes: ['style']`), reading `getComputedStyle()` on added nodes. High-frequency inline `style` animations on host elements while `textSize` is active can trigger `MutationObserver` callbacks unless `animations` is enabled.
6. **Extension vs. Page CSP (`extensions/*/manifest.json`):** Content scripts inject in isolated worlds or share DOM; `resolveAssetUrl()` detects `chrome.runtime.getURL` / `browser.runtime.getURL` (`src/state.ts:13-24`) when running in extension context.

## 3. Realistic Site Archetypes (Panama & International)

- **Archetype A — Panama Public Information Portal:** Spanish-first (`navigator.language = 'es-PA'`), multi-level routes (`/transparencia/2026`), data tables, PDF links, and strict CSP (`default-src 'self'`). Use a local fixture; do not imply that a real public portal was tested.
- **Archetype B — Banking / Payments Portal:** Nonce-based strict CSP (`script-src 'nonce-...'`), masked inputs, session timeouts, nested scroll containers, and a `connect-src` policy that blocks unapproved third parties.
- **Archetype C — News / Editorial & E-Commerce SPA:** Infinite scroll / client-side routing, thousands of DOM nodes, hero `<picture>`/carousel animations, dynamic price/font-size updates.
- **Archetype D — Bilingual University / Health / Tourism Portal:** Frequent `EN`/`ES` switching, dark/light sections, embedded third-party widgets/iframes, and both script and extension installation fixtures.

## 4. Test Cases

| ID | Area | Precondition / Archetype | Steps & Metrics | Expected Result |
| :--- | :--- | :--- | :--- | :--- |
| **INT-01** | Pinned Path & Nested Routes | *Archetype A* hosted at `/portal/servicios/tramite` with widget assets in `/vendor/kaira/0.1.0/`. | Embed `<script src="/vendor/kaira/0.1.0/kaira.js">` (classic `<script>`). Enable `dyslexiaFont` and `largeCursor`. Inspect requested URLs. | Assets resolve to `/vendor/kaira/0.1.0/OpenDyslexic-*.woff2` and `/vendor/kaira/0.1.0/kaira-cursor.svg` (not `/portal/servicios/OpenDyslexic-*.woff2`). |
| **INT-02** | ReadyState & Duplicate Init | Test `<script>` in `<head defer>`, end of `<body>`, and duplicate script injection on SPA route change. | Boot on both `loading` and `complete` states; inject script a second time. | Exactly one `#kaira-host` and `#kaira-backdrop` exist; global styles inject once; `kw-btn--hint` does not replay (`tests/widget.test.ts:44-52`). |
| **INT-03** | Module / Dynamic Loading Boundary | As a negative compatibility case, load the bundle as a module or through dynamic import on a nested route; compare with the documented classic script embed. | Observe current-script metadata, theme request, nonce propagation, and asset URLs. | Record the unsupported behavior and verify the supported classic-script snippet. Do not require the negative case to pass. |
| **INT-04** | Lazy Asset Loading & Idle Footprint | Fresh page load on *Archetype C* with default prefs (`dyslexiaFont: false`, `largeCursor: false`). | Inspect Network waterfall and DOM before opening widget or toggling fonts. | `OpenDyslexic-*.woff2` is **not** downloaded until `dyslexiaFont` (or `dyslexia` profile) is activated (`README.md:26`). |
| **INT-05** | Heavy DOM & Mutation Throughput | *Archetype C* SPA appending 2,000 cards in batches while `textSize` is `2/3`, plus active `superFocus` pointer move and `readingGuide`. | Measure frame drops / main-thread task duration during scroll, pointer move (`rAF`-throttled), and batch DOM append. | `superFocus` limits updates to 1 per `requestAnimationFrame`; `textSize` enforces `MAX_TRACKED_ELEMENTS = 5000` cap cleanly; disabling controls detaches all listeners and `MutationObserver`. |
| **INT-06** | Host Z-Index & Top-Layer Interaction | *Archetype D* page with native `<dialog>.showModal()`, `popover="auto"`, and sticky header (`z-index: 999999`). | Open KAIRA panel (`Alt+Shift+A`) and compare stacking order against host overlays. | Document predictable z-index layering (`999996`–`999999`) and known Top-Layer precedence when host `<dialog>`/`popover` is open simultaneously. |
| **INT-07** | Cross-Browser Extension Install | Load unpacked Chrome, Edge, and Firefox builds across the site archetypes. | Enable dyslexia font and large cursor; inspect asset URLs, console, and CSP behavior in each browser/context. | Record whether `resolveAssetUrl()` returns the browser's extension URL and whether page CSP affects injected UI or asset loading. Do not assume identical extension behavior across browsers. |

## 5. Proposed Performance Gates (to approve before execution)

- Measure the same page with and without the widget on a fixed desktop and mid-range mobile profile; report p50/p95 over repeated runs rather than a single timing.
- Initial proposal: widget startup adds no more than **100 ms p95** on the mobile profile; a control change completes within **100 ms p95**; no widget-attributable main-thread task exceeds **50 ms** during the normal interaction path.
- For page-level comparison, record LCP, INP, and CLS before and after embed; use the web.dev recommended page thresholds (LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1) only as context, and attribute changes against the no-widget baseline. Lab runs cannot replace field measurements, and this test plan does not add widget telemetry.
- Measure page-load bytes separately from assets fetched only when their controls are enabled. Record 5000-element text-size behavior separately from ordinary pages; the cap is a known bound, not a promise of unlimited DOM coverage.
- These are proposed acceptance thresholds, not current measured results or existing project guarantees.

## 6. Primary References

- **MDN — `Document.currentScript`:** <https://developer.mozilla.org/en-US/docs/Web/API/Document/currentScript>
- **MDN — `ShadowRoot` & Web Components Isolation:** <https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM>
- **MDN — WebExtensions `manifest.json` (`content_scripts`, `web_accessible_resources`):** <https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json>
- **W3C Content Security Policy Level 3 (CSP3):** <https://www.w3.org/TR/CSP3/>
- **web.dev — Web Vitals (page-level performance metrics and thresholds):** <https://web.dev/articles/vitals>
