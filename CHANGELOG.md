# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versioning follows [SemVer](https://semver.org/).

## [0.1.0] - 2026-08-18

### Added
- **Liquid Ocean / 液态深海** light theme for DeepSeek Harness:
  - Full `--dsw-alias-*` / `--dsw-specific-*` / shiki token mapping (light).
  - Liquid Glass functional layers; solid fog-blue reading/code surfaces.
  - Animated water-light background (GPU-composited, low saturation, slow).
  - Glass density control: 清透 / 平衡 / 染色 / 专注 (Clear/Balanced/Tinted/Focus).
  - Motion-effects switch and high-contrast mode (via `ctx.theme.overrideTokens`).
  - Agent-state mapping with restrained feedback (flowing light band while
    organizing, droplet glass on tool call, one-shot ripple on completion,
    coral translucent glass on error).
  - Glass capsule instrument bar (model / steps / tokens / cache / time / cost).
  - Light 9:16 share card with privacy-by-default and explicit confirm-to-export.
- **Repository engineering** (core + adapters):
  - `packages/core`: single-source tokens, skin CSS, pure logic.
  - `packages/harness-plugin`: official dsh client plugin (built by script from core).
  - `packages/browser-extension`: Manifest V3, per-site consent, zero data.
  - `packages/desktop-adapter`: DSH-desktop notes; “not supported” for clients
    without a public plugin API.
  - Docs: install (web/desktop/extension), uninstall, compatibility matrix,
    security model, verify-release.
  - CI: least-privilege GitHub Actions (CI / release-from-tag / scorecard),
    Dependabot, CodeQL; SHA-pinned third-party actions.
  - Release artifacts: source tarball, plugin tgz, extension zip, `SHA256SUMS`,
    SPDX SBOM, release notes; `verify-release` cross-platform checker.

### Security
- Extension permission audit (`scripts/check.mjs`); zero telemetry; zero remote
  resources; no auto-update.
