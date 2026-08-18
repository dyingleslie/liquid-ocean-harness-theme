# Security Model

本文档描述 Liquid Ocean 主题的安全模型与信任边界。结论均来自代码审查与
自动化检查（`scripts/check.mjs`）。

## 信任边界

```
用户浏览器（可信） ──► 主题代码（本仓库） ──► DeepSeek Harness（宿主，可信）
                        │
                        ├── 只做视觉/样式
                        ├── 只读会话快照（插件仪表，经官方 slot 契约）
                        └── 不触达：模型、工具、权限、业务逻辑、凭据
```

- 主题代码运行在宿主的渲染进程（插件）或内容脚本（扩展）中。
- 宿主的会话数据只通过**官方接口**读取（`useSession` / `useProjection` /
  模型服务），仅用于展示聚合指标；从不外发。
- 扩展的内容脚本只在**用户显式授权且页面像 Harness** 时激活，且只做样式。

## 防护措施

| 威胁 | 缓解 |
| --- | --- |
| 恶意站点借扩展注入 | 无 `<all_urls>`；按站授权（用户逐一确认）；内容脚本带 Harness 门禁；后台在 `onInstalled` 清理非法注册脚本 |
| 窃取聊天/代码/密钥 | 不读取内容（无 DOM 读取聊天节点、无 cookies/tabs/webRequest 权限）；无网络请求；无数据外传 |
| 供应链投毒 | 零运行时依赖；构建脚本零依赖、纯本地、无网络；Actions 固定 SHA；Dependabot + CodeQL + Scorecard |
| 发布产物被篡改 | SHA256SUMS + `verify-release` + GitHub provenance |
| 主题注入恶意 CSS/JS | 仓库内唯一 CSS/JS 源（core）；`check.mjs` 扫描远程资源与 eval；扩展 CSP 禁止 unsafe-eval |
| 密钥泄露 | 密钥扫描（CI + check）；不读取密钥环境变量；.gitignore 防御 |

## 已知限制（不声称绝对安全）

1. 主题代码与宿主共享渲染进程：宿主的漏洞可能影响主题运行，反之亦然
   （这是任何主题类插件共有的平台边界，本项目无法消除）。
2. 浏览器扩展依赖 Chromium 的扩展权限模型：用户的授权决定其生效范围；
   恶意用户自己授予的站点不在防护范围内。
3. 费用估算为静态定价表（deepseek-chat / deepseek-reasoner），非官方计费投影。
4. “终止下潜/任务完成”等状态文案是启发式映射（基于快照字段），不替代原始
   技术信息。

## 审计材料

- `scripts/check.mjs`：权限边界 / 密钥 / 远程资源 / 语法审计（CI 执行）。
- `scripts/test.mjs`：核心逻辑单元测试（36 项）。
- `docs/compatibility.md`：支持面与实测记录。
- `THIRD_PARTY_NOTICES.md`：素材来源与许可。
