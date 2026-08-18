# Third-Party Notices

This project is **Liquid Ocean / 液态深海**, licensed under
[Apache-2.0](./LICENSE). It is an original work: all design tokens, CSS, SVG
data-URI assets, generated icons, scripts, and documentation were written for
this repository. No third-party runtime dependencies are used.

## Design inspiration (not code)

- **iOS 27 Liquid Glass design principles** — used purely as *visual
  inspiration*. This project contains **no** Apple trademarks, names, logos,
  SF Symbols, icons, system screenshots, or copyrighted assets, and no code
  from Apple. The theme is an independent implementation.
- **DeepSeek Harness** is the host application this theme enhances. This
  project does not include any DeepSeek Harness source code; it uses only the
  host's public, documented plugin/theme interfaces (`ctx.theme`,
  client-plugin bundles, slot registration) and the `data-slot`/token DOM
  contract those interfaces expose. See
  [docs/compatibility.md](./docs/compatibility.md) for the supported surface.

## Generated assets

- `packages/browser-extension/icons/*.png` are generated at build time by
  `scripts/gen-icons.mjs` (original abstract water-drop icon; zero-dependency
  PNG writer).

## Fonts

No fonts are bundled or fetched. The theme uses local system font fallbacks
(e.g. PingFang SC, Noto Sans CJK SC, JetBrains Mono if installed, SF Mono,
Consolas).

## Licenses

| Component | License |
| --- | --- |
| This repository | Apache-2.0 |
| DeepSeek Harness (host, not included) | MIT (see https://github.com/deepseek-ai/deepseek-harness) |
