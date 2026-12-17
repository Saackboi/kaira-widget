# KAIRA Widget

A lightweight, embeddable accessibility widget that adds a floating toolbar to any website. Users can adjust font size, contrast, spacing, and many other accessibility features with a single click.

## Quick start

Pin to a specific release artifact version (for example, `0.1.0`) and co-host the `dist/` files in the same directory so the self-hosted OpenDyslexic font files resolve alongside `kaira.js`:

```text
/vendor/kaira/0.1.0/
├── kaira.js
├── OpenDyslexic-Regular.woff2
├── OpenDyslexic-Bold.woff2
└── OpenDyslexic-OFL.txt
```

Embed the script from that pinned directory (unkeyed standalone install, or with `data-site-key` to fetch site theme configuration from `https://api.kaira.io`):

```html
<!-- Unkeyed standalone install -->
<script src="/vendor/kaira/0.1.0/kaira.js"></script>

<!-- Keyed install (fetches site theme from api.kaira.io) -->
<script src="/vendor/kaira/0.1.0/kaira.js" data-site-key="YOUR_SITE_KEY"></script>
```

No CSS imports or additional setup required — the widget injects everything it needs, and `OpenDyslexic` is loaded from the co-hosted `.woff2` files only when the Dyslexia Font control (or Dyslexia profile) is enabled.

## Features

- **Vision** — High contrast, monochrome, dark contrast, saturation control, large cursor
- **Reading** — Text sizing (4 levels), letter/word spacing, reading guide, dyslexia-friendly font (OpenDyslexic)
- **Navigation** — Pause animations, highlight links, highlight headings, super focus (spotlight), image alt tooltips
- **Profiles** — One-click presets for seizures, low vision, ADHD, and dyslexia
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

`dist/` — self-contained IIFE bundle and co-hosted font assets:
- `kaira.js` — standalone script that can be loaded with a `<script>` tag, injected via browser extension, or bundled into a WordPress plugin
- `OpenDyslexic-Regular.woff2` and `OpenDyslexic-Bold.woff2` — self-hosted OpenDyslexic `v0.91.12` fonts (no OpenDyslexic CDN requests)
- `OpenDyslexic-OFL.txt` — upstream SIL Open Font License 1.1 notice

Running `npm run build` also packages these assets into `extensions/chrome/`, `extensions/edge/`, and `extensions/firefox/`.

## License

- KAIRA Widget: [MIT](LICENSE)
- Bundled OpenDyslexic (`v0.91.12`): [SIL Open Font License 1.1](public/OpenDyslexic-OFL.txt) — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for provenance and checksums.
