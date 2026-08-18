# Liquid Ocean / 液态深海

A light, flowing, future-leaning **Liquid Glass** theme for the DeepSeek Harness UI —
a transparent glass worktable floating on a shallow sea. Let the agent work like water.

> 中文说明见 [README.zh-CN.md](./README.zh-CN.md)

**Design**: iOS-27-style Liquid Glass principles as *inspiration only*. No Apple
trademarks, icons, names, SF Symbols, or system screenshots are used anywhere in
this project. All assets are original (CSS/SVG generated locally).

## Highlights

- Light mode only: pearl-white `#F8FAFC` base, glacier-blue / shallow-sea-blue /
  sea-salt-green ambient gradients, deep-sea-ink text `#102A43`.
- Liquid Glass reserved for *functional layers* (sidebar, toolbar, composer,
  capsules, menus, dialogs); long-form reading, code blocks and diffs stay on
  solid fog-blue surfaces for readability.
- Adjustable glass density: **Clear / Balanced / Tinted / Focus**; a **motion
  effects** switch and a **high-contrast** mode.
- Light 9:16 share card with privacy-by-default (no chat text, code, paths or
  secrets; preview + explicit confirmation before export).
- `prefers-reduced-motion` fully supported.
- Zero remote resources: no remote fonts, images, scripts, or analytics.

## Architecture: core + adapters

| Package | Role |
| --- | --- |
| `packages/core` | Single source of truth: design tokens, skin CSS, pure UI logic, SVG/CSS assets |
| `packages/harness-plugin` | Official DeepSeek Harness client plugin (`dsh.client`, theme registration via `ctx.theme.register`) |
| `packages/browser-extension` | Manifest V3 extension for public/self-hosted Web UIs (per-site user consent, zero data) |
| `packages/desktop-adapter` | Adapter notes for DSH-based desktop clients; “not supported” for clients without a public plugin API |

## Compatibility matrix

See [docs/compatibility.md](./docs/compatibility.md) for the full matrix.

| Environment | Status | Install |
| --- | --- | --- |
| DeepSeek Harness web profile (official plugin mechanism) | ✅ Supported | `docs/install-web.md` |
| DSH-based desktop shell (boots a dsh profile) | ✅ Supported (via profile) | `docs/install-desktop.md` |
| Desktop clients without a public theme/plugin API | ⛔ Not supported | — (no injection/cracking) |
| Public/self-hosted Web UI in a browser | ✅ Supported (MV3 extension) | `docs/install-extension.md` |

## Quick start (plugin)

```bash
cd "$DSH_HOME/profiles/web"
pnpm add "link:/path/to/liquid-ocean-harness-theme/packages/harness-plugin"
# append to cordis.patch.yml:
#   - insert:
#       - id: dsh-skin-liquid-ocean
#         name: 'dsh-skin-liquid-ocean'
# restart dsh web, then enable in Settings → General → Liquid Ocean
```

Enable/disable via the settings row or the sidebar capsule. State is remembered
per browser (localStorage); disabling restores your previous built-in theme.

## Build / test / verify

```bash
npm run build      # build plugin client bundle + browser extension
npm test           # unit tests (core logic)
npm run check      # static checks: syntax, extension permission audit, secret scan, remote-resource audit
npm run release:package   # dist/: source tarball, plugin tgz, extension zip, SHA256SUMS, SPDX SBOM, release notes
npm run verify:release    # verify SHA-256 of every artifact
```

## Security & privacy

- **Zero telemetry, zero data collection, zero remote requests.** See [PRIVACY.md](./PRIVACY.md).
- The browser extension requests **no** `<all_urls>`, cookies, webRequest, tabs,
  downloads or clipboard permissions; it applies the theme only to hosts the
  user explicitly confirms, one at a time.
- No auto-update, no `curl | sh`, no admin privilege, no remote scripts.
- License: [Apache-2.0](./LICENSE).
- See [SECURITY.md](./SECURITY.md) for the threat model and reporting channels.

## Release integrity

Every release ships `SHA256SUMS`, an SPDX SBOM, and human-readable release
notes; CI produces provenance with least-privilege GitHub Actions. Verify
before installing: `docs/verify-release.md`.
