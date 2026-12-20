# Test Plan 01 — Security, Privacy & CSP Governance

**Scope:** Documentation-only test plan for `KAIRA Widget` (`develop` branch). Covers CSP compliance, network isolation, local persistence, extension permissions, and unsupported privacy/security claims. No tests or builds were executed.

## 1. Audited Implementation Facts

- **Unkeyed network behavior (`src/index.ts:27-28,57-79`):** When `<script>` omits `data-site-key`, `fetchTheme()` exits immediately. The widget makes no cross-origin API request; its script and optional on-demand font/cursor assets still load from their configured host.
- **Keyed remote theming (`src/index.ts:27-28,57-79`, `README.md:20-23,31`):** When `data-site-key` is present, `fetchTheme()` issues `GET https://api.kaira.io/widget/theme?siteKey=<encoded>` and writes returned entries to `--kw-<key>` CSS variables on `#kaira-host`, optionally replacing `.kw-logo` with `<img src="theme.logo" alt="Logo">`. Fetch failures fall back silently to `DEFAULT_THEME`.
- **CSP-safe style & font injection (`src/styles.ts:16-57`, `src/controls/dyslexia-font.ts:25-93`):** Uses constructable `CSSStyleSheet` (`adoptedStyleSheets`) and the `FontFace` API (`document.fonts.add`), falling back to `<style>` elements with `SCRIPT_NONCE` read from `document.currentScript` (`nonce` or `data-csp-nonce`).
- **Self-hosted assets (`src/state.ts:6-32`, `public/`, `THIRD_PARTY_NOTICES.md`):** `OpenDyslexic-Regular.woff2`, `OpenDyslexic-Bold.woff2` (`v0.91.12`), and `kaira-cursor.svg` are resolved via `extension.runtime.getURL` or `new URL(filename, SCRIPT_SRC)` — no Google Fonts or external CDN requests (`tests/widget.test.ts:535-545`).
- **Local storage only (`src/state.ts:34-35,103-160`, `src/ui/container.ts:62-91`):** Stores `kaira-prefs` (boolean/number/string UI settings) in `localStorage`, and `kaira-shortcut-hint-seen` (`"1"`) in `localStorage` with `sessionStorage` and in-memory fallbacks.
- **Extension manifests (`extensions/chrome/manifest.json`, `extensions/edge/manifest.json`, `extensions/firefox/manifest.json`):** Content scripts match `<all_urls>` at `document_end` and expose only the two `.woff2` files and `kaira-cursor.svg` via `web_accessible_resources`.

## 2. Unsupported Claims & Known Limits

1. **Contradictory Google Fonts claim (`store-listing/privacy.md:17`):** States *"The extension loads the Cinzel brand font from Google Fonts."* In reality, `src/ui/container.ts:227` only declares `font-family="Cinzel,serif"` inside an inline SVG `<text>` node and makes zero Google Fonts requests (`tests/widget.test.ts:535-538`).
2. **Unsanitized remote theme response (`src/index.ts:62-75`):** `fetchTheme()` writes arbitrary JSON keys to `--kw-*` properties and assigns `theme.logo` directly to `img.src` without URL scheme validation (e.g., `https:` allowlist) or CSS value sanitization.
3. **`data-site-key` privacy boundary:** `store-listing/description.md:19` makes a broad no-data claim. Source inspection shows keyed embeds send the `siteKey` in a request to `https://api.kaira.io`; browser/network metadata may also accompany it. The test plan must report observed requests and stored fields, not make a legal conclusion or claim that an embed processes no personal data.
4. **`loadPrefs()` validation (`src/state.ts:127-156`):** Validates primitive types for controls, but `pref.lang` accepts any string (unknown codes fall back to English in `setLang()`).
5. **Cross-origin & private-mode limits:** `localStorage` is origin-scoped (no cross-domain preference sync) and silently degrades to session-only state when storage throws (`tests/widget.test.ts:749-773`).
6. **Panama regulatory context:** Use the official **Ley 81 de 2019** and **Decreto Ejecutivo N° 285 de 2021** sources as context for reviewing the measured data flow. This plan does not determine whether a deployment complies with them; that depends on the operator and deployment.

## 3. Test Cases

| ID | Category | Precondition / Archetype | Steps & Verification | Expected Result |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Strict CSP (Unkeyed) | Host page with `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'` (no `'unsafe-inline'`). *Archetype: banking portal.* | Load the classic self-hosted script without `data-site-key`. Open panel; enable dyslexia font and large cursor. Inspect Network and CSP reports before and after. | No widget CSP violations or third-party requests. The script and assets are same-origin; font requests occur only after the font control is enabled. |
| **SEC-02** | Nonce Fallback CSP | Test a browser path where constructable stylesheets are unavailable or fail; provide a classic script with `nonce="abc"` and policy `style-src 'nonce-abc'`. | Load the widget; exercise a control that uses a fallback `<style>` and enable dyslexia font with `FontFace` unavailable. Inspect document and shadow-root styles. | Fallback style elements carry the captured nonce; no style is blocked. Record unsupported APIs and any policy violations. |
| **SEC-03** | Keyed Install & CSP Fallback | Classic script with `data-site-key="site_test"` under `connect-src 'self'`, then under a policy allowing `https://api.kaira.io`. | Inspect request URL, response handling, and `#kaira-host` theme variables. | Blocked request leaves the default theme in place; allowed request applies the response. Record the site key and every observed request field without asserting legal compliance. |
| **SEC-04** | Remote Theme Payload Hardening | Mocked `api.kaira.io` responses with unusual logo URL schemes and malformed CSS-token values. | Boot the keyed widget; inspect `.kw-logo`, computed theme, browser console, and CSP reports. | Record browser behavior and confirm that unsafe or malformed values do not execute code. Flag the lack of application-level URL/value validation in `src/index.ts:66-73`; do not assume CSP alone is sufficient. |
| **SEC-05** | Preference Storage & Network Inventory | Unkeyed page in Spanish (`es-PA`) and keyed page. | Change controls/profile/language; reload. Compare storage and network with a no-widget baseline. | Record the actual `kaira-prefs` contents and shortcut-hint key if shown. Confirm whether the widget adds cookies, analytics, or cross-origin requests; do not infer that stored preferences can never be personal data. |
| **SEC-06** | Storage Restricted / Corrupted | `localStorage` throws `SecurityError` or `kaira-prefs` contains `{"textSize":99,"saturation":"invalid","contrast":"yes"}`. | Load widget; toggle controls and `Alt+Shift+A` hint. | Widget initializes without throwing (`src/state.ts:127-159`), ignores invalid types/out-of-range `textSize`, and functions in memory. |
| **SEC-07** | Extension Surface Audit | Chrome/Edge MV3 and Firefox MV2 unpacked extensions (`extensions/*/`). | Inspect loaded resources on HTTPS pages and attempt page script access to unlisted extension files. | Only `OpenDyslexic-Regular.woff2`, `OpenDyslexic-Bold.woff2`, and `kaira-cursor.svg` are web-accessible; zero Google Fonts requests occur. |

## 4. Primary References

- **W3C Content Security Policy Level 3 (CSP3, current Working Draft):** Use as the directive reference; it is a draft, not a claim of identical browser behavior. <https://www.w3.org/TR/CSP3/>
- **MDN — `ShadowRoot.adoptedStyleSheets` & `CSSStyleSheet`:** <https://developer.mozilla.org/en-US/docs/Web/API/ShadowRoot/adoptedStyleSheets>
- **MDN — `FontFace` API:** <https://developer.mozilla.org/en-US/docs/Web/API/FontFace>
- **MDN — `web_accessible_resources` (WebExtensions):** <https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/web_accessible_resources>
- **ANTAI — Ley 81 de 2019 (official PDF):** <https://antai.gob.pa/wp-content/uploads/2019/09/Ley-81-de-2019-Proteccion-de-Datos-Personales.pdf>
- **ANTAI — Decreto Ejecutivo 285 de 2021, reglamentación de Ley 81:** <https://antai.gob.pa/reglamentan-ley-81-de-proteccion-de-datos-personales/>
- **ANTAI — Ley 6 de 2002 (official PDF):** <https://antai.gob.pa/wp-content/uploads/2015/04/Ley-6-de-22-enero-2002.pdf>
