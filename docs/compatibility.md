# Compatibility Matrix

> 结论均来自实测或代码审查。本项目的兼容性边界：
> - Web/桌面：只使用 DeepSeek Harness 公开、受支持的扩展接口（`dsh.client`
>   客户端插件、`ctx.theme.register`、Slot 注册、`data-slot`/token DOM 契约）。
> - 扩展：Manifest V3 内容脚本 + 按站授权。
> - 桌面客户端没有公开插件 API 时**一律标记暂不支持**，不通过注入/破解/重签名/
>   远程调试伪造兼容性。

## Matrix

| # | 环境 | 接口 | 状态 | 安装方式 | 实测 |
| --- | --- | --- | --- | --- | --- |
| 1 | DeepSeek Harness **web profile**（`dsh --profile web`，≥ 0.1.0-rc.6） | 官方插件机制（`dsh.client` + cordis insert） | ✅ 支持 | `docs/install-web.md` | ✅ 本机实测（0.1.0-rc.6） |
| 2 | DSH 桌面外壳（基于同一 dsh profile 的 Electron 封装，如状状猫工作台） | 同一官方插件机制（经其 profile） | ✅ 支持（需客户端允许修改 profile） | `docs/install-desktop.md` | ✅ 本机实测（同一 profile 路径） |
| 3 | 桌面客户端（**无**公开主题/插件 API） | 无 | ⛔ 暂不支持 | — | 未声称支持 |
| 4 | 公共 / 自托管 Web UI（浏览器访问） | Manifest V3 扩展（按站授权） | ✅ 支持 | `docs/install-extension.md` | ✅ 代码审查 + 构建校验；需用户在真实站点自行安装验证 |
| 5 | 其它浏览器扩展商店 | — | 发布待定 | 商店自行审核 | 未发布 |

## 验证记录

- **环境 1（web profile）**：插件经 `pnpm add link:` 安装 + `cordis.patch.yml`
  insert；重启后 `window.__DSH_BOOT__` 包含 `dsh-skin-liquid-ocean` 客户端条目。
  实测通过（headless Chromium + CDP）：
  - 主题激活（`data-ls-skin="liquid-ocean"`、浅色背景 `#F8FAFC`、无 dark 属性）；
  - 玻璃浓度 4 档切换；动态开关；高对比（`--dsw-alias-label-primary → #0B1F33`）；
  - 状态映射与仪表（MODEL/STEPS/TOKENS/CACHE/TIME/COST，真实会话数据）；
  - 分享卡渲染与 PNG 导出管线（canvas → PNG）；`prefers-reduced-motion` 生效；
  - 与 ABYSS-0 皮肤互斥切换；控制台 0 错误。
- **环境 2（桌面外壳）**：桌面外壳连接的就是同一 dsh web profile
  （本机 127.0.0.1:3080），插件安装路径与环境 1 相同，已随 profile 生效。
- **环境 3**：无公开 API 的桌面客户端不在本项目支持范围。
- **环境 4（扩展）**：构建产物通过权限边界校验（无静态 host 权限、无高风险
  权限、CSP 无 unsafe-eval）；内容脚本带 Harness 站点门禁。真实站点端到端
  验证需在用户浏览器中自行完成（Chrome 商店审核流程之外）。

## 限制

1. 主题状态（启用/玻璃浓度/动态/高对比）保存在浏览器 `localStorage`
   （Host 设置 API 只放行核心包白名单命名空间；修改白名单属侵入核心代码）。
2. 费用估算仅覆盖 deepseek-chat / deepseek-reasoner 公开价格；未知模型显示 `—`。
3. 扩展为“视觉层”：不读取会话快照，因此不渲染数据仪表胶囊（那是插件能力）。
4. 扩展需 Chromium ≥ 105（`chrome.scripting`）；Firefox 未适配。
5. 分享卡导出依赖浏览器 SVG foreignObject（Chromium/Electron 可用）。
