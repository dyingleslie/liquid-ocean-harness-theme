/**
 * Liquid Ocean 浏览器扩展 —— 内容脚本。
 *
 * 只做本地样式与界面增强：
 *   1. 仅在页面看起来是 DeepSeek Harness 时激活（boot 清单或已知结构标记）；
 *   2. 设置皮肤属性（data-ls-skin / data-ls-glass / data-ls-motion / data-ls-contrast），
 *      读取用户在本扩展中保存的偏好（chrome.storage.local，仅本机）；
 *   3. 指令台打标（data-ls-card / data-ls-input）与聚焦水波由 skin.css 驱动。
 *
 * 安全边界：不读取聊天内容/代码/文件/Token/Cookie/API Key/历史；不发起网络请求；
 * 无 eval、无动态脚本、无隐藏 iframe、无 DOM 数据外传。
 */

(() => {
  "use strict";

  /** 站点白名单校验：非 Harness 页面一律不激活。 */
  function looksLikeHarness() {
    if (window.__DSH_BOOT__) return true;
    if (document.querySelector('[data-slot="sidebar"], [data-slot="conversation.session"], [data-slot="conversation.composer.bar"]')) return true;
    return false;
  }

  const SKIN_ATTR = "data-ls-skin";
  const CLIENT_INSET = new URLSearchParams(location.search).get("dshWindow") === "inset";

  function applyPrefs() {
    if (!document.body) return;
    if (document.body.getAttribute(SKIN_ATTR) !== "liquid-ocean") {
      document.body.setAttribute(SKIN_ATTR, "liquid-ocean");
      document.body.removeAttribute("data-ds-dark-theme");
    }
    const prefs = window.__lsPrefs || {};
    document.body.setAttribute("data-ls-glass", prefs.glass || "balanced");
    document.body.setAttribute("data-ls-motion", prefs.motion === false ? "off" : "on");
    if (CLIENT_INSET) document.body.setAttribute("data-ls-client", "inset");
    else document.body.removeAttribute("data-ls-client");
    if (prefs.contrast) document.body.setAttribute("data-ls-contrast", "high");
    else document.body.removeAttribute("data-ls-contrast");
  }

  /** 指令台打标：结构定位输入框与玻璃卡片（不依赖哈希类名）。 */
  function stampComposer() {
    const bar = document.querySelector('[data-slot="conversation.composer.bar"]');
    if (!bar) return;
    if (bar.querySelector("textarea[data-ls-input]")) return;
    const ta = bar.querySelector("textarea");
    if (!ta) return;
    let card = ta.parentElement;
    while (card && card !== document.body) {
      let r = 0;
      try {
        r = parseFloat(getComputedStyle(card).borderRadius);
      } catch {
        r = 0;
      }
      if (r >= 6) break;
      card = card.parentElement;
    }
    if (card && card !== document.body) {
      ta.setAttribute("data-ls-input", "true");
      card.setAttribute("data-ls-card", "true");
    }
  }

  /** 注入水光背景层（本地 CSS 驱动，无网络资源）。 */
  function ensureWater() {
    if (document.querySelector(".ls-water")) return;
    const layer = document.createElement("div");
    layer.className = "ls-water";
    layer.setAttribute("aria-hidden", "true");
    const a = document.createElement("div");
    a.className = "ls-water-layer ls-water-a";
    const b = document.createElement("div");
    b.className = "ls-water-layer ls-water-b";
    const c = document.createElement("div");
    c.className = "ls-water-layer ls-water-c";
    layer.append(a, b, c);
    document.body.appendChild(layer);
  }

  /** 桌面内嵌标题栏拖拽条（hiddenInset 客户端用）。 */
  function ensureTitlebar() {
    if (!CLIENT_INSET || document.querySelector(".ls-titlebar")) return;
    const strip = document.createElement("div");
    strip.className = "ls-titlebar";
    strip.setAttribute("aria-hidden", "true");
    document.body.appendChild(strip);
  }

  function activate() {
    if (!looksLikeHarness()) return;
    applyPrefs();
    ensureWater();
    ensureTitlebar();
    stampComposer();
    if (typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver(() => stampComposer());
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  // 从本地存储读取偏好（仅本机；扩展默认不读取任何页面数据）
  try {
    chrome.storage.local.get("prefs").then(({ prefs }) => {
      window.__lsPrefs = prefs || {};
      if (document.body) activate();
    });
  } catch {
    window.__lsPrefs = {};
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", activate);
  } else {
    activate();
  }

  // 其它标签页/后台更新偏好后同步
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.prefs && document.body) {
        window.__lsPrefs = changes.prefs.newValue || {};
        applyPrefs();
      }
    });
  } catch {
    /* ignore */
  }
})();
