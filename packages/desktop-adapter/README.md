# Liquid Ocean — Desktop Adapter（桌面端适配器）

> 本目录不包含破解、注入、hook、重签名或远程调试逻辑。所有适配都严格基于
> 客户端官方公开的主题/插件能力；没有公开插件 API 的桌面客户端一律标记“暂不支持”。

## 兼容结论

| 桌面客户端 | 公开插件/主题 API | 支持状态 | 安装方式 |
| --- | --- | --- | --- |
| DeepSeek Harness 官方桌面外壳（Electron 封装，内部仍以 dsh profile + `dsh --profile web` 提供 GUI） | 是（同一 dsh web profile 插件机制） | ✅ 支持 | 见下方 A |
| 基于官方 dsh profile 的自托管/本地 Web UI | 是（官方插件机制） | ✅ 支持 | 见 docs/install-web.md |
| 其它未公开主题/插件 API 的桌面客户端 | 否 | ⛔ 暂不支持 | 无（不通过注入/修改安装包/远程调试伪造兼容性） |

## A. DSH 桌面外壳（状状猫工作台等）安装步骤

这类客户端本质上启动的是同一个 dsh web profile，因此**与 Web 端同一条官方插件安装路径**：

1. 关闭桌面客户端。
2. 定位其 DSH_HOME（桌面客户端使用的 `$DSH_HOME/profiles/web`，通常可在客户端设置或进程环境变量中找到）。
3. 在 profile 目录执行（与 Web 端完全一致）：

   ```bash
   cd "$DSH_HOME/profiles/web"
   pnpm add "link:/path/to/liquid-ocean-harness-theme/packages/harness-plugin"
   ```

4. 在 `cordis.patch.yml` 追加：

   ```yaml
   - insert:
       - id: dsh-skin-liquid-ocean
         name: 'dsh-skin-liquid-ocean'
   ```

5. 重启桌面客户端；在 设置 → 常规 → “液态深海”行启用皮肤。

> 说明：如果桌面客户端不允许修改其 profile（例如签名校验的发布版），则按“暂不支持”
> 处理，不要绕过。允许修改 profile 的本地版本，请先备份 `cordis.patch.yml` 与
> `package.json`（见 docs/uninstall.md 的恢复步骤）。

## 定位 DSH_HOME 的只读辅助脚本

`scripts/detect-profile.mjs` 仅做只读探测，不修改任何文件，也不读取密钥类环境变量：

```bash
node packages/desktop-adapter/scripts/detect-profile.mjs
```

它会打印候选的 `profiles/web` 位置（按 DSH_HOME 环境变量、常见安装路径顺序探测）。
输出仅供参考，安装前请自行确认。
