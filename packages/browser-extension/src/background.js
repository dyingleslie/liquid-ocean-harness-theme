/**
 * Liquid Ocean 浏览器扩展 —— 后台 service worker。
 *
 * 职责：
 *   1. 按站点启用：用户在 popup 中输入/确认一个 Harness 域名后，
 *      通过 chrome.permissions.request 申请“仅该站点”的 host 权限；
 *   2. 用 chrome.scripting.registerContentScripts 向已授权站点注入
 *      本地 CSS 与内容脚本（均为仓库内打包的本地资源）。
 *
 * 安全边界：
 *   - 不请求 <all_urls>；每个站点都必须由用户主动确认（Chrome 会弹出授权提示）。
 *   - 不读取、上传、记录或分析聊天内容/代码/文件/Token/Cookie/API Key/历史。
 *   - 不发起任何网络请求；不加载远程 JS/CSS/字体/图片；无 eval。
 *   - 内容脚本只做本地样式与界面增强。
 */

const CONTENT_SCRIPT_ID = "liquid-ocean-theme";

/** 站点是否像 DeepSeek Harness（页面带 boot 清单或已知 slot 结构）。 */
function looksLikeHarness(host) {
  const h = String(host || "").toLowerCase();
  return h.includes("deepseek") || h.includes("harness") || h.includes("dsh");
}

/** 把用户确认的 origin 归一化为 host match pattern。 */
function patternFor(origin) {
  let o = String(origin || "").trim();
  if (!/^https?:\/\//i.test(o)) {
    // 允许输入 bare host，如 localhost:3080 / dsh.example.com
    o = "http://" + o;
  }
  let u;
  try {
    u = new URL(o);
  } catch {
    return null;
  }
  if (!u.hostname) return null;
  return `${u.protocol}//${u.hostname}${u.port ? ":" + u.port : ""}/*`;
}

/** 注册（或更新）已授权站点的内容脚本。 */
async function registerForOrigin(origin) {
  const pattern = patternFor(origin);
  if (!pattern) throw new Error("invalid origin: " + origin);
  const granted = await chrome.permissions.contains({ origins: [pattern] });
  if (!granted) {
    const ok = await chrome.permissions.request({ origins: [pattern] });
    if (!ok) return { granted: false, pattern };
  }
  try {
    await chrome.scripting.unregisterContentScripts({ ids: [CONTENT_SCRIPT_ID] });
  } catch {
    /* 未注册过则忽略 */
  }
  await chrome.scripting.registerContentScripts([
    {
      id: CONTENT_SCRIPT_ID,
      matches: [pattern],
      runAt: "document_start",
      js: ["src/content.js"],
      css: ["src/tokens.css", "src/skin.css"]
    }
  ]);
  const { origins = [] } = await chrome.storage.local.get("origins");
  const next = Array.from(new Set([...(Array.isArray(origins) ? origins : []), pattern]));
  await chrome.storage.local.set({ origins: next });
  return { granted: true, pattern };
}

/** 移除一个站点。 */
async function disableForPattern(pattern) {
  try {
    await chrome.scripting.unregisterContentScripts({ ids: [CONTENT_SCRIPT_ID] });
  } catch {
    /* ignore */
  }
  const { origins = [] } = await chrome.storage.local.get("origins");
  await chrome.storage.local.set({
    origins: (Array.isArray(origins) ? origins : []).filter((p) => p !== pattern)
  });
  try {
    await chrome.permissions.remove({ origins: [pattern] });
  } catch {
    /* ignore */
  }
}

/** 清理非法内容脚本（防御：禁止脚本对任意站点生效）。 */
chrome.runtime.onInstalled.addListener(() => {
  chrome.scripting.getRegisteredContentScripts().then((scripts) => {
    for (const script of scripts) {
      if (script.id !== CONTENT_SCRIPT_ID) continue;
      for (const m of script.matches) {
        if (!looksLikeHarness(m) && !m.includes("localhost") && !m.includes("127.0.0.1")) {
          chrome.scripting.unregisterContentScripts({ ids: [CONTENT_SCRIPT_ID] });
          return;
        }
      }
    }
  });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "LS_GET_STATE") {
    (async () => {
      const { origins = [] } = await chrome.storage.local.get("origins");
      const granted = [];
      for (const p of Array.isArray(origins) ? origins : []) {
        const has = await chrome.permissions.contains({ origins: [p] });
        if (has) granted.push(p);
      }
      sendResponse({ ok: true, origins: granted });
    })();
    return true;
  }
  if (msg && msg.type === "LS_ENABLE") {
    registerForOrigin(msg.origin)
      .then((r) => sendResponse({ ok: true, ...r }))
      .catch((err) => sendResponse({ ok: false, error: String(err && err.message ? err.message : err) }));
    return true;
  }
  if (msg && msg.type === "LS_DISABLE") {
    disableForPattern(msg.pattern)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err && err.message ? err.message : err) }));
    return true;
  }
  return false;
});
