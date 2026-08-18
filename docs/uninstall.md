# Uninstall

按环境选择卸载方式；全部操作可完整还原到安装前状态。

## 1. Harness 插件（web profile / DSH 桌面外壳）

```bash
# 1) 从 cordis.patch.yml 移除 dsh-skin-liquid-ocean 的 insert 条目
# 2) 卸载依赖
cd "$DSH_HOME/profiles/web"
pnpm remove dsh-skin-liquid-ocean

# 3) 重启 dsh web / 桌面客户端
```

卸载后：

- 主题自动注销：`ctx.theme.register` 的 disposer 随插件卸载执行，主题偏好复位
  为启用前的内置偏好；
- 皮肤 CSS（`<style data-plugin-css="dsh-skin-liquid-ocean/skin.css">`）随卸载移除；
- 组件（设置行、胶囊、仪表、分享卡）全部消失；
- 浏览器 `localStorage` 中残留的 `liquid-ocean-harness.*` 键无害（重装可复用），
  如需彻底清理可在浏览器开发者工具中删除。

恢复原状的可选备份（安装前建议）：

```bash
cp "$DSH_HOME/profiles/web/cordis.patch.yml" "$DSH_HOME/profiles/web/cordis.patch.yml.bak"
cp "$DSH_HOME/profiles/web/package.json" "$DSH_HOME/profiles/web/package.json.bak"
```

## 2. 浏览器扩展

1. `chrome://extensions` → 找到 Liquid Ocean → 移除。
2. 扩展的 `chrome.storage.local`（站点列表、偏好）随扩展移除一并清理。
3. 如有已授权站点权限，可再次打开扩展页确认已释放（Chrome 会随扩展移除回收）。

## 3. 验证卸载完成

- 刷新页面：身体元素不再带 `data-ls-skin` 属性；无 `.ls-bar` / `.ls-pill` /
  `.ls-water` 元素；设置中无“液态深海”行。
- `window.__DSH_BOOT__` 不再包含 `dsh-skin-liquid-ocean` 条目
  （需重启后生效）。
- 主题恢复为系统/内置偏好，界面回到默认外观。
