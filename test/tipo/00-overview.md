# KAIRA Widget Test Plan

This folder defines a proposed test battery for the current `develop` source. It documents scope and expected evidence only; the battery has not been run. It makes no claim of WCAG conformance, legal compliance, or universal browser support.

## Run order

1. [Security, privacy and CSP](01-security-privacy.md) — establish the data-flow and policy baseline first.
2. [Controls and profiles](02-controls-profiles.md) — verify each of the 14 controls, four profiles, reset, and persistence.
3. [Accessibility and compatibility](03-accessibility-compatibility.md) — cover keyboard, assistive technology, responsive layout, and browser engines.
4. [Integration and performance](04-integration-performance.md) — test script lifecycle, packaged extensions, representative host pages, and agreed performance gates.

## Evidence to capture

For each case, record build/version, browser and OS, host archetype, setup, steps, expected and actual result, console/network/CSP evidence, and a screenshot or recording when visual behavior is involved. Mark failures separately from unsupported or unverified behavior. Compare network and performance against the same host without KAIRA.

## Scope boundaries

The integration plan covers representative patterns, not certified partner websites: a Spanish-first Panama public-information portal, a strict-CSP financial form, a dynamic editorial or commerce SPA, and a bilingual education, health, or tourism page. No named organization is implied. The Panama legal sources listed in the security plan are context for deployment review, not a widget compliance checklist.
