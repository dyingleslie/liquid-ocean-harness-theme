# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| 0.1.x | ✅ |

## Reporting a Vulnerability

Please **do not** open a public issue for security vulnerabilities.

Report privately to the repository maintainers by email:
`security@liquid-ocean-theme.example` (placeholder — replace with the real
address before publishing) or via GitHub's private vulnerability reporting
(“Security” → “Report a vulnerability”) once the repository is public.

Include, when possible:

- Affected version and environment (Harness version, browser, OS)
- Steps to reproduce
- Impact assessment
- Suggested remediation (optional)

We aim to acknowledge reports within 5 working days and to ship a fix in the
next patch release.

## Threat Model

The project ships **theme-only** code with these explicit guarantees:

1. **No data collection.** The skin, plugin, and extension never read, upload,
   log, or analyze chat content, code, files, tokens, cookies, API keys, or
   browsing history.
2. **No network.** No remote scripts, styles, fonts, images, analytics,
   telemetry, or remote configuration. The browser extension performs zero
   network requests.
3. **Least privilege.** The MV3 extension requests only `storage` and
   `scripting`; host access is granted only after the user confirms each
   individual site (Chrome consent prompt). No `<all_urls>`, cookies,
   webRequest, tabs, downloads, or clipboard permissions.
4. **No code execution.** No `eval`, no dynamic script injection, no hidden
   iframes, no string-concatenated code. Content scripts only apply local
   styles.
5. **No supply-chain surprises.** Zero runtime dependencies; build scripts are
   dependency-free Node and make no network calls.

## What is *not* in scope

- Malicious behavior of the *host* application (DeepSeek Harness itself).
- A compromised browser, OS, or network.
- Desktop clients that have no public plugin API: we do not bypass, inject,
  patch, resign, or debug them (see `docs/compatibility.md`).

## Security-relevant files

| Path | Why it matters |
| --- | --- |
| `packages/browser-extension/manifest.json` | Permission boundary (audited by `scripts/check.mjs`) |
| `packages/browser-extension/src/background.js` | Per-site permission requests + registration |
| `packages/browser-extension/src/content.js` | Local-only styling, Harness-site gate |
| `scripts/check.mjs` | Static audit: permissions, secrets, remote resources |
| `scripts/package-release.mjs` | Reproducible artifacts + SHA256SUMS + SBOM |
