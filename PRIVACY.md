# Privacy Policy

**Zero telemetry. Zero data collection. Zero remote requests.**

This project — the Liquid Ocean theme, its DeepSeek Harness plugin, and its
browser extension — is a purely local visual enhancement. It makes no network
requests and collects no data, in any form, at any time.

## What the code does not do

- ❌ No analytics, telemetry, crash reporting, or remote configuration.
- ❌ No reading of chat content, code, files, tokens, cookies, API keys, or
  browsing history.
- ❌ No DOM data exfiltration, hidden iframes, or network beacons.
- ❌ No remote JavaScript, CSS, fonts, or images.
- ❌ No automatic updates (no update checks; updates are user-initiated and
  versioned, showing version + changes + SHA-256).

## What the browser extension stores

- `chrome.storage.local` on your own machine only:
  - the list of sites you explicitly enabled (host match patterns),
  - your visual preferences (glass density / motion / contrast).
- Nothing is synced to any server; no third party ever sees it.

## What the plugin stores

- `localStorage` in the Harness browser context:
  - `liquid-ocean-harness.enabled` / `.previous` — skin on/off state,
  - `.glass` / `.motion` / `.contrast` — your visual preferences.
- These are local to your browser profile.

## Network requests

None. Every asset (CSS, SVG data URIs, generated icons) is local to the
package or extension bundle. The code contains no `fetch`, `XMLHttpRequest`,
WebSocket, or `<img>`/`<script>`/`<link>` to remote hosts.

## Contact

Questions about this policy: open an issue on the repository (non-sensitive)
or contact the maintainers privately per `SECURITY.md`.
