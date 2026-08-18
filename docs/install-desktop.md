# Install: desktop clients

## A. DSH-based desktop shells (official plugin path)

“状状猫工作台”等基于官方 DeepSeek Harness 的桌面外壳，本质是启动同一个
`dsh --profile web` 服务（浏览器/内嵌视图连接 `http://127.0.0.1:<port>`）。
因此它们的安装路径与 web profile 完全一致：

1. 关闭桌面客户端。
2. 定位其 `$DSH_HOME`（通常在客户端设置或进程环境变量中可查；只读辅助脚本
   `node packages/desktop-adapter/scripts/detect-profile.mjs` 可帮助定位）。
3. 在 `$DSH_HOME/profiles/web` 执行与 web 端相同的安装步骤
   （`docs/install-web.md`：`pnpm add link:` + `cordis.patch.yml` insert）。
4. 重启桌面客户端，在 设置 → 常规 → “液态深海”行启用。

> 约束：仅当客户端允许修改其 profile 时适用。若发布版带签名校验、不允许
> 修改 profile，则**按“暂不支持”处理**——不要绕过签名、不注入、不远程调试。

## B. Desktop clients WITHOUT a public theme/plugin API

⛔ **暂不支持。**

我们不通过以下方式伪造兼容性：

- ❌ 修改/重签名安装包（Electron/ASAR）
- ❌ Hook、注入 DLL/JS、远程调试附加
- ❌ 修改浏览器/系统安全设置

判断依据：客户端是否存在官方文档化的主题/插件扩展接口。没有接口 = 不支持。

## 卸载（桌面端）

与 web 端相同（见 `docs/uninstall.md`），并恢复桌面客户端 profile 备份。
