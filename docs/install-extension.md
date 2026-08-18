# Install: browser extension (Manifest V3)

适用于用户直接通过浏览器访问公共 / 自托管 DeepSeek Harness Web 页面
（环境 4）。扩展只做本地样式与界面增强。

## 权限与边界（逐项）

| 声明 | 是否申请 | 理由 |
| --- | --- | --- |
| `permissions: storage` | ✅ | 仅本机保存：用户启用的站点列表与视觉偏好（清透/染色/动态/高对比）。不读取页面数据。 |
| `permissions: scripting` | ✅ | 按站注入本地内容脚本与 CSS（MV3 动态注册必需）。不读取页面数据。 |
| `optional_host_permissions: http(s)://*/*` | ⚠️ 能力 | 允许用户在 popup 中**主动确认**任一 Harness 域名；每次确认 Chrome 都弹出授权提示。默认零 host 权限，绝不申请 `<all_urls>`。 |
| `host_permissions` | ❌ | 不声明任何静态 host 权限。 |
| `tabs` / `webRequest` / `cookies` / `downloads` / `clipboardRead` / `history` | ❌ | 一概不申请。 |

其他保证：无 `eval`、无远程 JS/CSS/字体/图片、无统计/遥测/远程配置、
无隐藏 iframe、无 DOM 数据外传；内容脚本带 Harness 站点门禁（非 Harness
页面不激活）。

## 安装（开发者模式，本地）

1. 构建产物：`npm run build:extension`（或直接使用发布包
   `dist/liquid-ocean-extension-0.1.0.zip`）。
2. 解压 zip 到任意本地目录。
3. Chrome / Edge：打开 `chrome://extensions`（Edge 为 `edge://extensions`）。
4. 开启“开发者模式”，点击“加载已解压的扩展程序”，选择解压目录。
5. 点击扩展图标 → 输入你的 Harness 域名（如 `localhost:3080` 或
   `dsh.example.com`）→ 点击“启用本站” → 在 Chrome 弹窗中确认授权。
6. 刷新 Harness 页面，主题即应用；可随时在 popup 中停用该站点。

## 发布说明

- 真正的“一键安装”路径是浏览器官方扩展商店（Chrome Web Store / Edge
  Add-ons），由维护者另行提交审核；本仓库 Release 只提供源码、审计材料、
  发布包与手动开发者安装说明。
- 安装前请校验发布包 SHA-256（`docs/verify-release.md`）。

## 卸载

Chrome：`chrome://extensions` → Liquid Ocean → 移除。移除后不残留任何数据；
站点授权与偏好存于该扩展自己的 `chrome.storage.local`，随扩展移除一并清理。
