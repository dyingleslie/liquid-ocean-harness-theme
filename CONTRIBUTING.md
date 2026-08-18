# Contributing

Thanks for your interest in Liquid Ocean / 液态深海!

## Scope

This repository is a **theme** project. It must never:

- modify DeepSeek Harness core files, models, tools, permissions, or business logic;
- patch, hook, or re-sign Electron/ASAR files, or bypass browser/OS security;
- add remote resources (scripts, fonts, images, analytics, telemetry);
- add runtime dependencies without review;
- read secrets from environment variables, or commit secrets anywhere.

## Getting started

```bash
npm run build      # build plugin + extension
npm test           # unit tests
npm run check      # static checks (syntax, extension permissions, secret scan, remote-resource audit)
```

## Guidelines

- Keep the **core + adapter** architecture: put shared tokens/CSS/logic in
  `packages/core`; adapters only wire it to their environment.
- Single source of truth: edit `packages/core/src/tokens.js` for colors,
  `packages/core/src/skin.css` for the skin layer, `packages/core/src/logic.js`
  for pure logic — never edit generated `client.js` by hand.
- Every PR must pass `npm test` and `npm run check`.
- New behavior in the browser extension must not add permissions; if you think
  a permission is needed, explain it in the PR and update
  `docs/compatibility.md` and `packages/browser-extension/README.md`.
- Prefer zero dependencies. All build/test/verify scripts are dependency-free
  Node; keep it that way.
- Commit messages: concise, imperative mood.

## Releasing

Releases are cut from protected version tags only. CI (`.github/workflows/ci.yml`)
must pass before any Release. See `scripts/package-release.mjs`,
`docs/verify-release.md`, and `CHANGELOG.md`. Maintainers never auto-publish to
stores; that decision stays human.

## Code of conduct

Be respectful and constructive. This project is Apache-2.0 and open to all
contributors regardless of background.
