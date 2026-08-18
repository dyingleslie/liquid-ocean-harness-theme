# Liquid Ocean / 液态深海

为 DeepSeek Harness UI 打造的浅色、流动、未来感强的 **Liquid Glass** 主题：
像一块浮在浅海之上的透明玻璃工作台。让 Agent 像水一样工作。

> English version: [README.md](./README.md)

**设计来源**：仅以 iOS 27 的 Liquid Glass 设计原则为*灵感*。本项目不含任何
Apple 商标、图标、名称、SF Symbols 或系统截图；所有素材均为本地原创
（CSS / SVG 生成）。

## 特性

- 仅浅色模式：珍珠白 `#F8FAFC` 基调、冰川蓝 / 浅海蓝 / 柔和海盐绿环境渐变、
  深海墨蓝 `#102A43` 主文字。
- Liquid Glass 只用于“功能层”（侧栏、工具栏、指令台、胶囊、菜单、弹窗）；
  长篇正文、代码块、Diff 保持雾蓝实体面，保证可读性。
- 可调节：玻璃浓度 **清透 / 平衡 / 染色 / 专注**、**动态效果**开关、
  **高对比度**模式。
- 浅色 9:16 分享卡：默认隐藏聊天原文、代码、路径与密钥；预览 + 主动确认后才可导出。
- 完整支持 `prefers-reduced-motion`。
- 零远程资源：无远程字体、图片、脚本、统计。

## 架构：核心 + 适配器

| 包 | 职责 |
| --- | --- |
| `packages/core` | 单一数据源：设计令牌、皮肤 CSS、纯 UI 逻辑、CSS/SVG 资产 |
| `packages/harness-plugin` | DeepSeek Harness 官方客户端插件（`dsh.client`，经 `ctx.theme.register` 注册主题） |
| `packages/browser-extension` | Manifest V3 浏览器扩展（按站点授权、零数据） |
| `packages/desktop-adapter` | DSH 桌面端适配说明；无公开插件 API 的客户端标记“暂不支持” |

## 兼容性矩阵

完整矩阵见 [docs/compatibility.md](./docs/compatibility.md)。

| 环境 | 状态 | 安装 |
| --- | --- | --- |
| DeepSeek Harness web profile（官方插件机制） | ✅ 支持 | `docs/install-web.md` |
| 基于 dsh profile 的桌面外壳 | ✅ 支持（经 profile） | `docs/install-desktop.md` |
| 无公开主题/插件 API 的桌面客户端 | ⛔ 暂不支持 | —（不做注入/破解） |
| 公共/自托管 Web UI（浏览器） | ✅ 支持（MV3 扩展） | `docs/install-extension.md` |

## 快速开始（插件）

```bash
cd "$DSH_HOME/profiles/web"
pnpm add "link:/path/to/liquid-ocean-harness-theme/packages/harness-plugin"
# 在 cordis.patch.yml 追加：
#   - insert:
#       - id: dsh-skin-liquid-ocean
#         name: 'dsh-skin-liquid-ocean'
# 重启 dsh web，在 设置 → 常规 → “液态深海”行启用
```

启用/关闭：设置行或侧栏胶囊；状态按浏览器记忆（localStorage），关闭后恢复
启用前的内置主题。

## 构建 / 测试 / 校验

```bash
npm run build      # 构建插件 bundle + 浏览器扩展
npm test           # 单元测试（core 纯逻辑）
npm run check      # 静态检查：语法 / 扩展权限审计 / 密钥扫描 / 远程资源审计
npm run release:package   # dist/：源码包、插件 tgz、扩展 zip、SHA256SUMS、SPDX SBOM、发布说明
npm run verify:release    # 校验每个产物的 SHA-256
```

## 安全与隐私

- **零遥测、零数据收集、零远程请求。** 见 [PRIVACY.md](./PRIVACY.md)。
- 浏览器扩展**不请求** `<all_urls>`、cookies、webRequest、tabs、downloads、
  clipboard；只在你逐一确认的站点上应用主题。
- 无自动更新、无 `curl | sh`、无管理员权限、无远程脚本。
- 许可证：[Apache-2.0](./LICENSE)。
- 威胁模型与漏洞上报见 [SECURITY.md](./SECURITY.md)。

## 发布完整性

每个版本附带 `SHA256SUMS`、SPDX SBOM 与人类可读发布说明；CI 以最小权限
GitHub Actions 生成 provenance。安装前请先校验：`docs/verify-release.md`。
