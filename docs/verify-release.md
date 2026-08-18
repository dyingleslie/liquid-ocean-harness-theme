# Verify Release（发布完整性校验）

不要让用户信任不可审计的安装器。每个版本应通过以下流程校验。

## 1. 生成产物（维护者）

```bash
npm run build
npm run check
npm test
npm run release:package     # 产出 dist/：源码包、插件 tgz、扩展 zip、SHA256SUMS、SBOM、Release Notes
npm run verify:release      # 本地校验（CI 也执行）
```

CI（`.github/workflows/release.yml`）仅在受保护版本标签（`v*`）上运行，且
**任一检查失败时不生成 Release**。

## 2. 校验（任何用户，跨平台）

需要：任意操作系统 + Node ≥ 20。

```bash
# 下载 Release 资产（源码包、插件包、扩展 zip、SHA256SUMS、SBOM）
# 放入同一目录后执行：
node scripts/verify-release.mjs /path/to/downloaded
```

输出 `✓` 表示与 SHA256SUMS 一致；任一 `✗` 即以非零码退出——此时**不要安装**，
请通过 SECURITY.md 渠道报告。

逐文件手动校验示例（Linux/macOS）：

```bash
cd /path/to/downloaded
shasum -a 256 -c SHA256SUMS
```

## 3. 校验 GitHub provenance（可选但推荐）

Release 由 CI 生成 GitHub Artifact Attestation / provenance 后：

- 在 Release 页面查看 attestation（“Attestations”），确认由本仓库的
  `release.yml` 工作流（只读权限 + SHA 固定 Actions）生成；
- 或使用 `gh attestation verify`（GitHub CLI）核对。

## 4. SBOM

`dist/liquid-ocean-harness-theme-<ver>.spdx.json`（SPDX 2.3）描述本仓库组件与
许可证；本仓库零运行时依赖，SBOM 主要供审计方核对发布内容与源码一致
（可对比源码压缩包内的文件清单）。

## 5. Release 完整性清单（维护者）

- [ ] 版本标签 `v0.1.0` 来自受保护分支，CI 全绿（test/check/build/deps-audit/secrets/license/extension-perm）
- [ ] `dist/` 产物齐全：`*-src.tar.gz`、`*-extension-*.zip`、`dsh-skin-liquid-ocean-*.tgz`、`SHA256SUMS`、`*.spdx.json`、`RELEASE_NOTES.md`
- [ ] `verify-release` 全过
- [ ] Release Notes 注明最低兼容版本（`@deepseek-ai/dsh >= 0.1.0-rc.6`；Chromium ≥ 105）
- [ ] 未自动推送、未自动发布到商店（人类决策）
