# Install: DeepSeek Harness web profile (official plugin mechanism)

本方式适用于自托管 / 本地 `dsh --profile web`（环境 1）。桌面外壳（环境 2）
使用同一 profile，见 `docs/install-desktop.md`。

## 前置检查

- Node ≥ 20 与 pnpm（与你的 Harness 安装一致即可）。
- 确认 `$DSH_HOME/profiles/web` 存在（`$DSH_HOME` 通常为 Harness 数据目录，
  例如 `~/.dsh` 或 `.../.dsh`）。
- 本主题要求 `@deepseek-ai/dsh >= 0.1.0-rc.6`。

## 安装步骤

```bash
# 1) 进入 web profile
cd "$DSH_HOME/profiles/web"

# 2) 以本地链接方式安装插件（不执行远程脚本；仅 pnpm 链接本地目录）
pnpm add "link:/path/to/liquid-ocean-harness-theme/packages/harness-plugin"

# 3) 编辑 cordis.patch.yml，追加：
#    - insert:
#        - id: dsh-skin-liquid-ocean
#          name: 'dsh-skin-liquid-ocean'
#    （id 可自定；name 必须等于包名 dsh-skin-liquid-ocean）

# 4) 重启 dsh web 服务
```

重启后，打开 Harness Web GUI（通常 http://127.0.0.1:3080）。
启动信息可确认插件已加载：浏览器 `window.__DSH_BOOT__` 应包含
`dsh-skin-liquid-ocean` 条目（可按 F12 在 Console 查看，或检查
“插件清单”设置页）。

## 启用 / 切换 / 关闭

1. 设置 → 常规 → “液态深海 · Liquid Ocean”行：
   - 主开关启用/关闭皮肤（关闭后恢复启用前的内置主题偏好）；
   - 玻璃浓度：清透 / 平衡（默认）/ 染色 / 专注；
   - 动态效果：开关（关闭后保留状态色，移除连续动画）；
   - 高对比度：开关。
2. 侧栏底部 “Liquid Ocean” 胶囊也可一键启用/关闭。
3. 状态按浏览器记忆（localStorage）：刷新页面后自动恢复；与其它皮肤
   （如 ABYSS-0）互斥，启用本皮肤会自动停用其它皮肤。

## 版本兼容性检查

安装前建议核对：

```bash
node -e "const p=require('$DSH_HOME/profiles/web/package.json');console.log(p.dependencies)"
```

并要求 `@deepseek-ai/dsh`（或其依赖包）≥ 0.1.0-rc.6。本插件不修改任何核心
文件；它只是 profile 中的一个普通插件条目。

## 即将写入的位置（安装会改动）

- `$DSH_HOME/profiles/web/package.json` —— 增加 `dsh-skin-liquid-ocean` 依赖
- `$DSH_HOME/profiles/web/pnpm-lock.yaml` —— 锁定链接
- `$DSH_HOME/profiles/web/cordis.patch.yml` —— 新增 insert 条目

以上均可通过卸载步骤完全还原（见 `docs/uninstall.md`）。
