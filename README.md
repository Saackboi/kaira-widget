# KAIRA Widget

A lightweight, embeddable accessibility widget that adds a floating toolbar to any website. Users can adjust font size, contrast, spacing, and many other accessibility features with a single click.

## Quick start

Add KAIRA to your site with the hosted script:

```text
<script src="https://cdn.kairapanel.com/kaira.js" async></script>
```

Place the script before `</body>`. It initializes automatically and does not require a site key. For installations that need to serve assets from their own origin, download the release bundle and its companion font and cursor assets, then keep them together:

```html
<script src="/vendor/kaira/1.1.0/kaira.js" async></script>
```

No CSS imports or additional setup required — the widget injects everything it needs, and `OpenDyslexic` is loaded from the co-hosted `.woff2` files only when the Dyslexia Font control (or Dyslexia profile) is enabled.

### Content Security Policy (CSP)

- **Hosted script:** Allow `https://cdn.kairapanel.com` in your `script-src` CSP directive. The browser requests the script from that CDN when the page loads.
- **Self-hosted script:** Allow `'self'` in `script-src`, `style-src`, `font-src`, and `img-src`; co-host the bundle with its font and cursor assets. The widget does not need `unsafe-inline` for its normal supported path.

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
- **Output:** Single self-contained JS file (~29 KB gzipped ~7.5 KB)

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
