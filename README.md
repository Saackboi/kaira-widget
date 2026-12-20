# KAIRA Widget

A lightweight, embeddable accessibility widget that adds a floating toolbar to any website. Users can adjust font size, contrast, spacing, and many other accessibility features with a single click.

## Quick start

Pin to a specific release artifact version (for example, `1.1.0`) and co-host the `dist/` files in the same directory so the self-hosted OpenDyslexic font files and large-cursor SVG resolve alongside `kaira.js`:

```text
/vendor/kaira/1.1.0/
├── kaira.js
├── kaira-cursor.svg
├── OpenDyslexic-Regular.woff2
├── OpenDyslexic-Bold.woff2
└── OpenDyslexic-OFL.txt
```

Embed the script from that pinned directory (unkeyed standalone install, or with `data-site-key` to fetch site theme configuration from `https://api.kaira.io`):

```html
<!-- Unkeyed standalone install -->
<script src="/vendor/kaira/1.1.0/kaira.js"></script>

<!-- Keyed install (fetches site theme from api.kaira.io) -->
<script src="/vendor/kaira/1.1.0/kaira.js" data-site-key="YOUR_SITE_KEY"></script>
```

No CSS imports or additional setup required — the widget injects everything it needs, and `OpenDyslexic` is loaded from the co-hosted `.woff2` files only when the Dyslexia Font control (or Dyslexia profile) is enabled.

### Content Security Policy (CSP)

- **Default unkeyed install:** Makes **zero external requests** and works under a strict same-origin CSP (`default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'`) without `'unsafe-inline'` or nonces, using constructable `CSSStyleSheet` (`adoptedStyleSheets`) and the `FontFace` API (with automatic `<style>` fallback on legacy browsers).
- **Optional keyed install (`data-site-key`):** Sends a `GET` request to `https://api.kaira.io/widget/theme?siteKey=...` to load custom theme tokens and an optional logo. If `connect-src 'self'` blocks that request (or the API is unreachable), the widget falls back cleanly to its built-in default theme. Sites using `data-site-key` that want remote theming under CSP should allow `https://api.kaira.io` in `connect-src` (and the custom logo's origin in `img-src`, if configured).

## Features

- **Vision** — High contrast, monochrome, dark contrast, saturation control, large cursor
- **Reading** — Text sizing (4 levels), letter/word spacing, reading guide, dyslexia-friendly font (OpenDyslexic)
- **Navigation** — Pause animations, highlight links, highlight headings, super focus (spotlight), image alt tooltips
- **Profiles** — One-click presets for seizures, low vision, ADHD, and dyslexia
- **Keyboard access** — Open the panel with `Alt+Shift+A` (Windows/Linux) or `Option+Shift+A` (macOS), navigate controls with `Tab`, and close with `Escape`
- **Persistence** — All preferences saved to localStorage and restored on next visit

## Development

```bash
npm install
npm run dev      # Start Vite dev server
npm run build    # Type-check + bundle kaira.js
npm test         # Run vitest
```

The `index.html` page is a local playground where you can test all controls during development.

## Stack

- **Language:** Vanilla TypeScript (no framework dependencies)
- **Build:** Vite → standalone `kaira.js` (IIFE, minified with Terser)
- **Testing:** Vitest + jsdom
- **Output:** Single self-contained JavaScript file (about 81 KB before gzip, 21 KB gzipped in v1.1.0).

## Output

`dist/` — self-contained IIFE bundle and co-hosted assets:
- `kaira.js` — standalone script that can be loaded with a `<script>` tag, injected via browser extension, or bundled into a WordPress plugin
- `kaira-cursor.svg` — co-hosted cursor icon used by the Large Cursor control (avoids `data:` URIs under strict `img-src 'self'`)
- `OpenDyslexic-Regular.woff2` and `OpenDyslexic-Bold.woff2` — self-hosted OpenDyslexic `v0.91.12` fonts (no OpenDyslexic CDN requests)
- `OpenDyslexic-OFL.txt` — upstream SIL Open Font License 1.1 notice

Running `npm run build` also packages these assets into `extensions/chrome/`, `extensions/edge/`, and `extensions/firefox/`.

## License

- KAIRA Widget: [MIT](LICENSE)
- Bundled OpenDyslexic (`v0.91.12`): [SIL Open Font License 1.1](public/OpenDyslexic-OFL.txt) — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for provenance and checksums.
