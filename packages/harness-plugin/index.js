/**
 * dsh-skin-liquid-ocean —— Liquid Ocean / 液态深海（DeepSeek Harness Web UI 皮肤）。
 *
 * Host 侧入口（Cordis 插件）。
 *
 * 本插件的全部视觉与交互逻辑都在浏览器侧（client bundle，由
 * scripts/build-plugin.mjs 从 packages/core 的共享令牌/样式/逻辑组装生成）：
 *   - 主题注册：ctx.theme.register({ id: 'liquid-ocean', colorScheme: 'light', ... })
 *   - 皮肤 CSS：<style data-plugin-css="dsh-skin-liquid-ocean/skin.css">
 *   - Slot 注册：皮肤管理设置行（玻璃浓度/动态/高对比/开关）、玻璃胶囊仪表、
 *     侧栏状态胶囊、浅色分享卡、水光背景层
 *
 * Host 侧只负责作为一个“存在”的 Cordis 条目被 loader 装载，从而让
 * client-modules 扫描到 `dsh.client` 声明并把 client bundle 编入
 * window.__DSH_BOOT__。这里不做任何业务改动。
 *
 * 皮肤开关状态保存在浏览器 localStorage（Host 设置 API 只放行核心包白名单
 * 命名空间，修改白名单属于侵入核心代码，故不写入 Host 设置文档）。
 */

/** 稳定 Cordis 插件名 —— 必须与包名一致（client-modules 以 entry name 匹配包名）。 */
export const name = "dsh-skin-liquid-ocean";

/** Host 侧不依赖任何服务。 */
export const inject = [];

/** Host 侧 apply：皮肤是纯客户端表现，不触碰模型、工具、权限与业务逻辑。 */
export function apply() {
  // 有意留空：所有工作都在 client bundle（`exports["./client"]`）中完成。
}
