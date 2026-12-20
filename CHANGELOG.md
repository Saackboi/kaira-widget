# Changelog

## 1.1.0

This release makes KAIRA easier to use, more comfortable to read, and simpler to add to websites with stricter security settings.

### What's new

- The widget has a refreshed blue look and a clearer, more compact panel.
- Visitors can open it with **Alt + Shift + A** on Windows and Linux, or **Option + Shift + A** on macOS. A small hint shows the shortcut once.
- When the panel is open, keyboard users can move between controls with the arrow keys and reach the language selector.
- Reading controls now work together more consistently. The reading guide follows the pointer, touch, or keyboard focus; text spacing and size return cleanly when disabled; and the dyslexia font is hosted with the widget.
- Vision effects combine more predictably, and the widget panel stays separate from page-wide changes.
- The image description control shows an image's existing description when available.
- The demo page now gives developers a fuller place to try the controls.
- The widget supports strict same-origin Content Security Policies without requiring `unsafe-inline`.

### Fixes and accessibility improvements

- The panel opens with keyboard focus inside it, closes with Escape, and returns focus to its launcher.
- Toggle controls announce their active state, and reduced-motion settings are respected.
- Profile changes and manual adjustments restore the page's original text styling more reliably.
- Mobile panel sizing and touch targets have been improved.

### Included controls

All existing controls and profiles remain available. This release adds no medical claims and does not claim that enabling the widget makes a site WCAG-compliant.
