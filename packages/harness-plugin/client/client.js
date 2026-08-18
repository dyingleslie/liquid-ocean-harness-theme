/**
 * dsh-skin-liquid-ocean —— client bundle 模板。
 *
 * 本文件由 scripts/build-plugin.mjs 组装为可发布的 client.js：
 *   __LS_LOGIC__   ← packages/core/src/logic.js（去掉 export 关键字）
 *   __LS_TOKENS__  ← packages/core/src/tokens.js 的 THEME_TOKENS / GLASS_LEVELS / SKIN_META
 *   __LS_CSS__     ← packages/core/src/skin.css
 *
 * 遵守 client bundle 约定：`window.__ModuleLoader__.load({ id, factory })`，
 * factory 以 CJS 风格返回 module.exports（{ apply, inject }）。
 */
window.__ModuleLoader__.load({
  id: "dsh-skin-liquid-ocean",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const React = require("react");
    const ReactDOM = require("react-dom");

    // ═══════════════════════════════════════════════════════════
    // 共享纯逻辑（构建时注入，来自 packages/core/src/logic.js）
    // ═══════════════════════════════════════════════════════════
    /**
 * Liquid Ocean / 液态深海 —— 共享纯逻辑（无 DOM、无平台依赖，可单测）。
 *
 * 由 packages/harness-plugin 内联进客户端 bundle；packages/browser-extension
 * 不使用本文件（扩展只做视觉层，不读取会话数据）。
 */

/** 紧凑数字：517 / 12.3K / 1.2M。 */
function fmtTokens(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const v = Number(n);
  const scaled = (x) => (x >= 100 ? String(Math.round(x)) : String(Math.round(x * 10) / 10));
  if (v < 1e3) return String(v);
  if (v < 1e6) return `${scaled(v / 1e3)}K`;
  return `${scaled(v / 1e6)}M`;
}

/** 紧凑时长：45.2s / 2m42s。 */
function fmtDuration(ms) {
  if (ms === null || ms === undefined || Number.isNaN(ms) || ms <= 0) return "—";
  const s = ms / 1e3;
  if (s < 60) return `${Math.round(s * 10) / 10}s`;
  const whole = Math.round(s);
  return `${Math.floor(whole / 60)}m${whole % 60}s`;
}

/** 金额（USD，4 位小数）。 */
function fmtMoney(usd) {
  if (usd === null || usd === undefined || Number.isNaN(usd) || usd <= 0) return "—";
  return `${usd.toFixed(4)}`;
}

/** 计费输入 token = 未命中 + 缓存读 + 缓存写。 */
function billedInput(usage) {
  if (!usage) return 0;
  return (usage.uncachedInputTokens || 0) + (usage.cacheReadTokens || 0) + (usage.cacheWriteTokens || 0);
}

/** 缓存命中率（0–100 整数百分比），无输入计费时返回 null。 */
function cachePercent(usage) {
  const denom = billedInput(usage);
  if (!usage || denom === 0) return null;
  return Math.round(((usage.cacheReadTokens || 0) / denom) * 100);
}

/** 总 token = 计费输入 + 输出。 */
function totalTokens(usage) {
  if (!usage) return 0;
  return billedInput(usage) + (usage.outputTokens || 0);
}

/** DeepSeek 官方公开价格（USD / 1M tokens）；仅用于估算，未知模型返回 null。 */
const PRICING = [
  { match: /deepseek-reasoner/i, input: 0.55, cacheHit: 0.14, output: 2.19 },
  { match: /deepseek-chat/i, input: 0.27, cacheHit: 0.07, output: 1.1 }
];

/** 按模型与用量估算费用（USD）；未知模型或无用量的会话返回 null。 */
function estimateCost(model, usage) {
  if (!usage) return null;
  const row = PRICING.find((p) => model && p.match.test(model));
  if (!row) return null;
  const uncached = usage.uncachedInputTokens || 0;
  const cacheRead = usage.cacheReadTokens || 0;
  const cacheWrite = usage.cacheWriteTokens || 0;
  const output = usage.outputTokens || 0;
  const usd =
    (uncached * row.input + cacheRead * row.cacheHit + cacheWrite * row.input + output * row.output) / 1e6;
  return usd > 0 ? usd : null;
}

/**
 * 从会话快照折叠统计（节点窗口折叠；与平台 sessionStats 投影互为回退）。
 * 所有 NaN/缺失字段按 0 处理。
 */
function deriveStats(snapshot) {
  const nodes = snapshot && (snapshot.chat && snapshot.chat.legacy ? snapshot.chat.legacy.nodes : snapshot.nodes);
  if (!nodes) return { turns: 0, steps: 0, llmMs: 0, toolMs: 0, tools: 0 };
  const turns = new Set();
  let steps = 0;
  let llmMs = 0;
  let toolMs = 0;
  let tools = 0;
  for (const node of nodes) {
    if (!node) continue;
    if (node.kind === "tool-result") {
      tools += 1;
      const callTime = node.callTime;
      const time = node.time;
      if (Number.isFinite(callTime) && Number.isFinite(time)) toolMs += Math.max(0, time - callTime);
      continue;
    }
    if (node.kind !== "assistant") continue;
    turns.add(node.turn);
    steps += 1;
    const start = node.timing && node.timing.stepStartTime;
    const end = node.timing && node.timing.completedTime;
    if (Number.isFinite(start) && Number.isFinite(end)) llmMs += Math.max(0, end - start);
  }
  return { turns: turns.size, steps, llmMs, toolMs, tools };
}

/** 取最近一条指定类型消息的文本。 */
function lastTextOf(nodes, kind, blocksOf) {
  if (!nodes) return "";
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (!node || node.kind !== kind) continue;
    const blocks = blocksOf ? blocksOf(node) : node.blocks;
    if (!blocks) continue;
    const text = blocks
      .filter((b) => b && (b.type === "text" || b.kind === "text") && typeof b.text === "string")
      .map((b) => b.text)
      .join("")
      .trim();
    if (text) return text;
  }
  return "";
}

/**
 * Agent 运行状态 → 液态深海任务状态。
 * code 为稳定标识，label 为辅助文案（不覆盖原始技术信息）。
 */
function missionStatus(snapshot) {
  if (!snapshot) return { code: "idle", label: "水面平静" };
  if (snapshot.removed) return { code: "idle", label: "水面平静" };
  const nodes = snapshot.chat && snapshot.chat.legacy ? snapshot.chat.legacy.nodes : snapshot.nodes;
  if (nodes && nodes.length > 0) {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      if (node && node.kind === "assistant" && node.interrupted) return { code: "stopped", label: "已停止" };
      if (node && (node.kind === "user" || node.kind === "assistant")) break;
    }
  }
  if (snapshot.lastAgentError && !snapshot.running) return { code: "error", label: "出现异常" };
  if (snapshot.pending && snapshot.pending.length > 0) return { code: "await", label: "等待确认" };
  if (snapshot.running) {
    if (snapshot.runningCalls && snapshot.runningCalls.length > 0) return { code: "tool", label: "工具调用" };
    if (snapshot.partial) return { code: "scan", label: "正在组织" };
    return { code: "queued", label: "指令已接收" };
  }
  if (snapshot.turnEnds && snapshot.turnEnds.size > 0) return { code: "docked", label: "任务完成" };
  return { code: "idle", label: "水面平静" };
}

/** 从会话快照取最近 assistant 节点的模型名（provenance / requestConfig 回退）。 */
function modelOf(snapshot) {
  const nodes = snapshot && (snapshot.chat && snapshot.chat.legacy ? snapshot.chat.legacy.nodes : snapshot.nodes);
  if (!nodes) return "";
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (!node || node.kind !== "assistant") continue;
    if (node.provenance && node.provenance.model) return node.provenance.model;
    if (node.requestConfig && node.requestConfig.model) return node.requestConfig.model;
  }
  return "";
}

const __logicDefault = {
  fmtTokens,
  fmtDuration,
  fmtMoney,
  billedInput,
  cachePercent,
  totalTokens,
  estimateCost,
  deriveStats,
  lastTextOf,
  missionStatus,
  modelOf
};


    // ═══════════════════════════════════════════════════════════
    // 共享令牌（构建时注入，来自 packages/core/src/tokens.js）
    // ═══════════════════════════════════════════════════════════
    const SKIN_META = {
  "id": "liquid-ocean",
  "name": "Liquid Ocean",
  "nameZh": "液态深海",
  "slogan": "让 Agent 像水一样工作",
  "brand": "DeepSeek Harness × Liquid Ocean",
  "description": "浅色、流动、未来感强的 Liquid Glass 工作台：像一块浮在浅海之上的透明玻璃。正文与代码保持雾蓝实体面。",
  "version": "0.1.0",
  "minDshVersion": "0.1.0-rc.6"
};
    const THEME_ID = "liquid-ocean";
    const THEME_TOKENS = {
  "--dsw-alias-bg-base": "#F8FAFC",
  "--dsw-alias-bg-layer-1": "#FFFFFF",
  "--dsw-alias-bg-layer-2": "#F3F8FC",
  "--dsw-alias-bg-layer-3": "#EDF5FB",
  "--dsw-alias-bg-mask-1": "rgba(16,42,67,0.5)",
  "--dsw-alias-bg-mask-2": "rgba(16,42,67,0.3)",
  "--dsw-alias-bg-mask-3": "rgba(16,42,67,0.65)",
  "--dsw-alias-bg-mask-photo": "rgba(16,42,67,0.72)",
  "--dsw-alias-bg-mask-drop": "rgba(255,255,255,0.85)",
  "--dsw-alias-bg-module-platform": "#EFF6FC",
  "--dsw-alias-bg-multi-select": "#EFF6FC",
  "--dsw-alias-bg-overlay": "#FFFFFF",
  "--dsw-alias-bg-skeleton": "rgba(16,42,67,0.06)",
  "--dsw-alias-border-inverted": "rgba(0,122,255,0.2)",
  "--dsw-alias-border-inverted2": "rgba(0,122,255,0.12)",
  "--dsw-alias-border-l1": "rgba(16,42,67,0.07)",
  "--dsw-alias-border-l2": "rgba(16,42,67,0.12)",
  "--dsw-alias-border-l2-darkmode-thin": "rgba(16,42,67,0.1)",
  "--dsw-alias-border-l3": "rgba(16,42,67,0.16)",
  "--dsw-alias-border-l4": "rgba(16,42,67,0.22)",
  "--dsw-alias-brand-primary": "#007AFF",
  "--dsw-alias-brand-primary-invert": "#FFFFFF",
  "--dsw-alias-brand-primary-new-colorprimary-new-color": "#007AFF",
  "--dsw-alias-brand-text": "#007AFF",
  "--dsw-alias-button-contrast-fill": "#007AFF",
  "--dsw-alias-button-elevated-fill": "#FFFFFF",
  "--dsw-alias-button-floating-fill": "rgba(255,255,255,0.7)",
  "--dsw-alias-button-floating-hover": "rgba(255,255,255,0.92)",
  "--dsw-alias-button-ghost-active-border": "rgba(0,122,255,0.35)",
  "--dsw-alias-button-ghost-active-fill": "rgba(0,122,255,0.1)",
  "--dsw-alias-button-ghost-active-hover": "rgba(0,122,255,0.14)",
  "--dsw-alias-button-info-fill": "rgba(0,122,255,0.1)",
  "--dsw-alias-button-info-hover": "rgba(0,122,255,0.16)",
  "--dsw-alias-button-primary-dimmed": "rgba(0,122,255,0.5)",
  "--dsw-alias-button-primary-fill": "#007AFF",
  "--dsw-alias-button-primary-hover": "#3395FF",
  "--dsw-alias-button-tool-bar-fill": "transparent",
  "--dsw-alias-button-tool-bar-fill-invisible": "transparent",
  "--dsw-alias-button-tool-bar-hover": "rgba(0,122,255,0.08)",
  "--dsw-alias-interactive-bg-active": "rgba(0,122,255,0.12)",
  "--dsw-alias-interactive-bg-hover": "rgba(16,42,67,0.05)",
  "--dsw-alias-interactive-bg-hover-accent": "rgba(0,122,255,0.1)",
  "--dsw-alias-interactive-bg-hover-danger": "rgba(255,90,95,0.1)",
  "--dsw-alias-interactive-bg-hover-solid": "rgba(0,122,255,0.12)",
  "--dsw-alias-label-caption": "#8FA5B8",
  "--dsw-alias-label-dimmed": "rgba(97,117,138,0.55)",
  "--dsw-alias-label-primary": "#102A43",
  "--dsw-alias-label-primary-bluish": "#16304B",
  "--dsw-alias-label-primary-dimmed": "rgba(16,42,67,0.82)",
  "--dsw-alias-label-primary-foreground": "#102A43",
  "--dsw-alias-label-primary-inverted": "#FFFFFF",
  "--dsw-alias-label-secondary": "#61758A",
  "--dsw-alias-label-tertiary": "#7A8FA3",
  "--dsw-alias-markdown-citation": "#1E6FD9",
  "--dsw-alias-markdown-code-block": "#EDF3F9",
  "--dsw-alias-markdown-code-block-banner": "#E2EDF7",
  "--dsw-alias-markdown-code-segment-selected": "rgba(0,122,255,0.12)",
  "--dsw-alias-markdown-code-segment-unselected": "transparent",
  "--dsw-alias-markdown-inline-code": "#0B6BCB",
  "--dsw-alias-markdown-placeholder": "#9AAFC2",
  "--dsw-alias-markdown-tag": "#12B8A6",
  "--dsw-alias-scrollbar-bg-l1": "rgba(16,42,67,0.12)",
  "--dsw-alias-scrollbar-bg-l2": "rgba(16,42,67,0.18)",
  "--dsw-alias-scrollbar-hover-l1": "rgba(16,42,67,0.2)",
  "--dsw-alias-scrollbar-hover-l2": "rgba(16,42,67,0.28)",
  "--dsw-alias-state-business-primary": "#12B8A6",
  "--dsw-alias-state-business-tertiary": "#C9F2E8",
  "--dsw-alias-state-error-primary": "#FF5A5F",
  "--dsw-alias-state-error-secondary": "#FFD9DA",
  "--dsw-alias-state-success-primary": "#2FC49E",
  "--dsw-alias-state-success-secondary": "#D3F5EA",
  "--dsw-alias-state-success-tertiary": "#E4F9F1",
  "--dsw-alias-state-warn-label": "#B26A00",
  "--dsw-alias-state-warn-primary": "#F5A623",
  "--dsw-alias-state-warn-secondary": "#FDEBCB",
  "--dsw-alias-state-warn-tertiary": "#FFF3DE",
  "--dsw-alias-toast-bg": "rgba(255,255,255,0.88)",
  "--dsw-alias-tooltip-bg": "rgba(16,42,67,0.92)",
  "--dsw-specific-bubble": "#FFFFFF",
  "--dsw-specific-bubble-highlight": "#E8F4FF",
  "--dsw-specific-input-major": "rgba(255,255,255,0.65)",
  "--dsw-specific-login-input": "rgba(255,255,255,0.65)",
  "--dsw-specific-menu": "rgba(255,255,255,0.82)",
  "--dsw-specific-selector": "#FFFFFF",
  "--dsw-specific-sidebar-fill": "rgba(255,255,255,0.55)",
  "--dsw-specific-sidebar-nav-item-active": "rgba(0,122,255,0.1)",
  "--dsw-specific-sidebar-nav-item-active-accent": "#007AFF",
  "--dsw-specific-sidebar-nav-item-hover": "rgba(16,42,67,0.05)",
  "--dsw-specific-tip": "#F0F7FD",
  "--shiki-foreground": "#102A43",
  "--shiki-background": "#EDF3F9",
  "--shiki-token-constant": "#0B5CAB",
  "--shiki-token-string": "#0A7A54",
  "--shiki-token-comment": "#7A8FA3",
  "--shiki-token-keyword": "#B3295B",
  "--shiki-token-parameter": "#B26A00",
  "--shiki-token-function": "#5B34D0",
  "--shiki-token-string-expression": "#0A7A54",
  "--shiki-token-punctuation": "#3E5468",
  "--shiki-token-link": "#1E6FD9",
  "--dsw-font-family": "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Source Han Sans SC', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif",
  "--ds-font-family-code": "'JetBrains Mono', 'SF Mono', 'Fira Code', Consolas, 'Liberation Mono', Menlo, Courier, 'PingFang SC', 'Microsoft YaHei'"
};
    const GLASS_LEVELS = [
  {
    "id": "clear",
    "labelZh": "清透",
    "labelEn": "Clear",
    "vars": {
      "--ls-glass-fill": "rgba(255,255,255,0.46)",
      "--ls-glass-blur": "18px",
      "--ls-glass-saturate": "1.25",
      "--ls-glass-edge": "rgba(255,255,255,0.8)",
      "--ls-glass-edge2": "rgba(191,230,245,0.35)",
      "--ls-glass-shadow": "0 8px 24px rgba(16,42,67,0.06)"
    }
  },
  {
    "id": "balanced",
    "labelZh": "平衡",
    "labelEn": "Balanced",
    "vars": {
      "--ls-glass-fill": "rgba(255,255,255,0.62)",
      "--ls-glass-blur": "22px",
      "--ls-glass-saturate": "1.3",
      "--ls-glass-edge": "rgba(255,255,255,0.85)",
      "--ls-glass-edge2": "rgba(191,230,245,0.5)",
      "--ls-glass-shadow": "0 10px 28px rgba(16,42,67,0.07)"
    }
  },
  {
    "id": "tinted",
    "labelZh": "染色",
    "labelEn": "Tinted",
    "vars": {
      "--ls-glass-fill": "rgba(191,230,245,0.5)",
      "--ls-glass-blur": "22px",
      "--ls-glass-saturate": "1.35",
      "--ls-glass-edge": "rgba(221,239,253,0.9)",
      "--ls-glass-edge2": "rgba(201,242,232,0.6)",
      "--ls-glass-shadow": "0 10px 30px rgba(0,122,255,0.10)"
    }
  },
  {
    "id": "focus",
    "labelZh": "专注",
    "labelEn": "Focus",
    "vars": {
      "--ls-glass-fill": "rgba(248,250,252,0.94)",
      "--ls-glass-blur": "6px",
      "--ls-glass-saturate": "1.05",
      "--ls-glass-edge": "rgba(255,255,255,0.95)",
      "--ls-glass-edge2": "rgba(16,42,67,0.06)",
      "--ls-glass-shadow": "0 4px 14px rgba(16,42,67,0.04)"
    }
  }
];
    const DEFAULT_GLASS = "balanced";
    const HIGH_CONTRAST_TOKENS = {
  "--dsw-alias-label-primary": "#0B1F33",
  "--dsw-alias-label-secondary": "#4C6075",
  "--dsw-alias-label-tertiary": "#5E7388",
  "--dsw-alias-label-caption": "#6E8397",
  "--dsw-alias-border-l1": "rgba(16,42,67,0.14)",
  "--dsw-alias-border-l2": "rgba(16,42,67,0.24)",
  "--dsw-alias-border-l3": "rgba(16,42,67,0.3)",
  "--dsw-alias-markdown-code-block": "#E7EFF7"
};

    // ═══════════════════════════════════════════════════════════
    // 共享皮肤 CSS（构建时注入，来自 packages/core/src/skin.css）
    // ═══════════════════════════════════════════════════════════
    const SKIN_CSS = "/* ═══════════════════════════════════════════════════════════════\n   Liquid Ocean / 液态深海 —— 共享皮肤样式层（packages/core）\n   ───────────────────────────────────────────────────────────────\n   单一样式源：被 packages/harness-plugin 内联进客户端 bundle，\n   也被 packages/browser-extension 以内容脚本 CSS 方式复用。\n\n   锚点约定：\n     body[data-ls-skin=\"liquid-ocean\"]         皮肤激活（插件或扩展设置）\n     body[data-ls-glass=\"clear|balanced|tinted|focus\"]  玻璃浓度\n     body[data-ls-motion=\"off\"]                动态效果关闭\n     body[data-ls-contrast=\"high\"]             高对比度模式\n     [data-ls-card] / [data-ls-input]          指令台卡片/输入框（运行时打标）\n   ═══════════════════════════════════════════════════════════════ */\n\n/* ── 玻璃浓度变量（默认平衡） ── */\nbody[data-ls-skin=\"liquid-ocean\"]:not([data-ls-glass]) {\n  --ls-glass-fill: rgba(255, 255, 255, 0.62);\n  --ls-glass-blur: 22px;\n  --ls-glass-saturate: 1.3;\n  --ls-glass-edge: rgba(255, 255, 255, 0.85);\n  --ls-glass-edge2: rgba(191, 230, 245, 0.5);\n  --ls-glass-shadow: 0 10px 28px rgba(16, 42, 67, 0.07);\n}\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-glass=\"clear\"] {\n  --ls-glass-fill: rgba(255, 255, 255, 0.46);\n  --ls-glass-blur: 18px;\n  --ls-glass-saturate: 1.25;\n  --ls-glass-edge: rgba(255, 255, 255, 0.8);\n  --ls-glass-edge2: rgba(191, 230, 245, 0.35);\n  --ls-glass-shadow: 0 8px 24px rgba(16, 42, 67, 0.06);\n}\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-glass=\"balanced\"] {\n  --ls-glass-fill: rgba(255, 255, 255, 0.62);\n  --ls-glass-blur: 22px;\n  --ls-glass-saturate: 1.3;\n  --ls-glass-edge: rgba(255, 255, 255, 0.85);\n  --ls-glass-edge2: rgba(191, 230, 245, 0.5);\n  --ls-glass-shadow: 0 10px 28px rgba(16, 42, 67, 0.07);\n}\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-glass=\"tinted\"] {\n  --ls-glass-fill: rgba(191, 230, 245, 0.5);\n  --ls-glass-blur: 22px;\n  --ls-glass-saturate: 1.35;\n  --ls-glass-edge: rgba(221, 239, 253, 0.9);\n  --ls-glass-edge2: rgba(201, 242, 232, 0.6);\n  --ls-glass-shadow: 0 10px 30px rgba(0, 122, 255, 0.1);\n}\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-glass=\"focus\"] {\n  --ls-glass-fill: rgba(248, 250, 252, 0.94);\n  --ls-glass-blur: 6px;\n  --ls-glass-saturate: 1.05;\n  --ls-glass-edge: rgba(255, 255, 255, 0.95);\n  --ls-glass-edge2: rgba(16, 42, 67, 0.06);\n  --ls-glass-shadow: 0 4px 14px rgba(16, 42, 67, 0.04);\n}\n\n/* ── 基础 ── */\nbody[data-ls-skin=\"liquid-ocean\"] {\n  color-scheme: light;\n  background-color: #f8fafc;\n}\nbody[data-ls-skin=\"liquid-ocean\"] ::selection {\n  background: rgba(0, 122, 255, 0.18);\n  color: #102a43;\n}\nbody[data-ls-skin=\"liquid-ocean\"] :focus-visible {\n  outline-color: rgba(0, 122, 255, 0.6);\n}\nbody[data-ls-skin=\"liquid-ocean\"] ::-webkit-scrollbar { width: 10px; height: 10px; }\nbody[data-ls-skin=\"liquid-ocean\"] ::-webkit-scrollbar-track { background: rgba(16, 42, 67, 0.03); }\nbody[data-ls-skin=\"liquid-ocean\"] ::-webkit-scrollbar-thumb {\n  background: rgba(16, 42, 67, 0.16);\n  border: 2px solid transparent;\n  background-clip: padding-box;\n  border-radius: 6px;\n}\nbody[data-ls-skin=\"liquid-ocean\"] ::-webkit-scrollbar-thumb:hover {\n  background: rgba(0, 122, 255, 0.3);\n  background-clip: padding-box;\n  border: 2px solid transparent;\n}\n\n/* ── 背景：低饱和、缓慢移动的水光渐变（由皮肤/扩展注入 .ls-water 层） ── */\n.ls-water {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 2147482990;\n  overflow: hidden;\n}\n.ls-water .ls-water-layer {\n  position: absolute;\n  inset: -12%;\n  will-change: transform;\n}\n.ls-water .ls-water-a {\n  background:\n    radial-gradient(42% 46% at 22% 18%, rgba(191, 230, 245, 0.55) 0%, rgba(191, 230, 245, 0) 70%),\n    radial-gradient(38% 42% at 82% 30%, rgba(201, 242, 232, 0.5) 0%, rgba(201, 242, 232, 0) 72%),\n    radial-gradient(50% 46% at 60% 88%, rgba(221, 239, 253, 0.55) 0%, rgba(221, 239, 253, 0) 70%);\n  animation: ls-drift-a 64s ease-in-out infinite alternate;\n}\n.ls-water .ls-water-b {\n  background:\n    radial-gradient(30% 34% at 68% 12%, rgba(201, 242, 232, 0.4) 0%, rgba(201, 242, 232, 0) 70%),\n    radial-gradient(34% 38% at 30% 74%, rgba(191, 230, 245, 0.4) 0%, rgba(191, 230, 245, 0) 70%);\n  opacity: 0.7;\n  animation: ls-drift-b 88s ease-in-out infinite alternate;\n}\n.ls-water .ls-water-c {\n  background: radial-gradient(26% 30% at 46% 52%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 68%);\n  animation: ls-drift-c 110s ease-in-out infinite alternate;\n}\n@keyframes ls-drift-a { from { transform: translate3d(-1.2%, -0.8%, 0) scale(1); } to { transform: translate3d(1.6%, 1.2%, 0) scale(1.04); } }\n@keyframes ls-drift-b { from { transform: translate3d(1.4%, 0.6%, 0) scale(1.03); } to { transform: translate3d(-1.4%, -1%, 0) scale(0.99); } }\n@keyframes ls-drift-c { from { transform: translate3d(0, 1.2%, 0) scale(1.02); } to { transform: translate3d(0, -1.2%, 0) scale(1); } }\n\n/* ── 主工作区：珍珠白实体底 + 极淡雾蓝，保持安静 ── */\nbody[data-ls-skin=\"liquid-ocean\"] [data-slot=\"conversation.session\"] > div {\n  background-color: rgba(248, 250, 252, 0.92);\n  background-image:\n    radial-gradient(ellipse 70% 46% at 84% 6%, rgba(221, 239, 253, 0.4) 0%, transparent 62%),\n    radial-gradient(ellipse 55% 40% at 10% 92%, rgba(201, 242, 232, 0.32) 0%, transparent 60%);\n  background-attachment: local;\n}\n\n/* ── 左侧栏：半透明、略带蓝色环境映射的玻璃面板 ── */\nbody[data-ls-skin=\"liquid-ocean\"] [data-slot=\"sidebar\"] > div {\n  position: relative;\n  background: linear-gradient(160deg, rgba(255, 255, 255, 0.72), rgba(221, 239, 253, 0.5));\n  -webkit-backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  border-right: 1px solid rgba(255, 255, 255, 0.75);\n  box-shadow:\n    inset -1px 0 0 rgba(191, 230, 245, 0.35),\n    0 0 0 1px rgba(255, 255, 255, 0.25);\n}\n\n/* ── 玻璃控件：悬停边缘高光移动（像水面反射） ── */\nbody[data-ls-skin=\"liquid-ocean\"] .ls-glass,\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-glass-surface] {\n  position: relative;\n  background: var(--ls-glass-fill, rgba(255, 255, 255, 0.62));\n  -webkit-backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  border: 1px solid var(--ls-glass-edge, rgba(255, 255, 255, 0.85));\n  box-shadow:\n    inset 0 1px 0 rgba(255, 255, 255, 0.9),\n    inset 0 -1px 0 var(--ls-glass-edge2, rgba(191, 230, 245, 0.5)),\n    var(--ls-glass-shadow, 0 10px 28px rgba(16, 42, 67, 0.07));\n  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.12s ease;\n}\nbody[data-ls-skin=\"liquid-ocean\"] .ls-glass::before,\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-glass-surface]::before {\n  content: \"\";\n  position: absolute;\n  inset: 0;\n  border-radius: inherit;\n  pointer-events: none;\n  background: linear-gradient(120deg, transparent 20%, rgba(255, 255, 255, 0.55) 44%, rgba(255, 255, 255, 0) 62%);\n  background-size: 220% 100%;\n  background-position: 130% 0;\n  transition: background-position 0.5s ease;\n}\nbody[data-ls-skin=\"liquid-ocean\"] .ls-glass:hover::before,\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-glass-surface]:hover::before {\n  background-position: -30% 0;\n}\nbody[data-ls-skin=\"liquid-ocean\"] .ls-glass:hover,\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-glass-surface]:hover {\n  border-color: rgba(255, 255, 255, 0.95);\n  box-shadow:\n    inset 0 1px 0 rgba(255, 255, 255, 0.95),\n    inset 0 -1px 0 rgba(191, 230, 245, 0.7),\n    0 14px 34px rgba(16, 42, 67, 0.1);\n}\n/* 点击：克制的液态缩放与回弹 */\nbody[data-ls-skin=\"liquid-ocean\"] .ls-glass:active,\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-glass-surface]:active,\nbody[data-ls-skin=\"liquid-ocean\"] button:active {\n  transform: scale(0.97);\n  transition-duration: 0.06s;\n}\n\n/* ── 下潜指令台：悬浮圆角液态玻璃（运行时打标 data-ls-card / data-ls-input） ── */\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-card] {\n  background: var(--ls-glass-fill, rgba(255, 255, 255, 0.62));\n  -webkit-backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  border: 1px solid rgba(255, 255, 255, 0.9);\n  border-radius: 20px;\n  box-shadow:\n    inset 0 1px 0 rgba(255, 255, 255, 0.95),\n    inset 0 -1px 0 rgba(191, 230, 245, 0.6),\n    0 16px 44px rgba(16, 42, 67, 0.1);\n  position: relative;\n  transition: box-shadow 0.2s ease, border-color 0.2s ease;\n}\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-input] {\n  color: #102a43;\n  caret-color: #007aff;\n}\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-input]::placeholder {\n  color: rgba(97, 117, 138, 0.6);\n}\n/* 发送按钮：饱满克制的澄澈蓝玻璃圆形按钮 */\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-card] button[aria-label*=\"发送\"],\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-card] button[title*=\"发送\"],\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-card] button:has(svg):last-child {\n  background: linear-gradient(180deg, #1e8bff, #007aff) !important;\n  color: #fff !important;\n  border-radius: 999px !important;\n  box-shadow: 0 6px 18px rgba(0, 122, 255, 0.35) !important;\n}\n/* 聚焦：一圈柔和水波扩散 */\n@keyframes ls-water-ring {\n  0% { transform: scale(1); opacity: 0.55; }\n  100% { transform: scale(1.03, 1.1); opacity: 0; }\n}\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-card]:focus-within {\n  border-color: rgba(0, 122, 255, 0.45);\n  box-shadow:\n    inset 0 1px 0 rgba(255, 255, 255, 0.95),\n    inset 0 -1px 0 rgba(191, 230, 245, 0.6),\n    0 16px 48px rgba(0, 122, 255, 0.16);\n}\nbody[data-ls-skin=\"liquid-ocean\"] [data-ls-card]:focus-within::after {\n  content: \"\";\n  position: absolute;\n  inset: -7px;\n  border: 1.5px solid rgba(0, 122, 255, 0.45);\n  border-radius: 24px;\n  pointer-events: none;\n  animation: ls-water-ring 1.4s cubic-bezier(0.22, 0.61, 0.36, 1) infinite;\n}\n\n/* ── 代码块：雾蓝实体面、深色文字、高对比（绝不用透明背景） ── */\nbody[data-ls-skin=\"liquid-ocean\"] [data-slot=\"conversation.session\"] pre {\n  background: var(--dsw-alias-markdown-code-block, #edf3f9) !important;\n  border: 1px solid rgba(16, 42, 67, 0.1);\n  border-radius: 12px;\n  box-shadow: 0 2px 10px rgba(16, 42, 67, 0.04);\n}\nbody[data-ls-skin=\"liquid-ocean\"] [data-slot=\"conversation.session\"] pre code,\nbody[data-ls-skin=\"liquid-ocean\"] [data-slot=\"conversation.session\"] .shiki {\n  background: transparent !important;\n  color: #102a43 !important;\n}\nbody[data-ls-skin=\"liquid-ocean\"] [data-slot=\"conversation.session\"] :not(pre) > code {\n  background: rgba(0, 122, 255, 0.08);\n  border: 1px solid rgba(0, 122, 255, 0.16);\n  color: #0b5cab;\n  border-radius: 5px;\n  padding: 0.5px 5px;\n}\n\n/* ── 玻璃状态胶囊与动态反馈 ── */\n.ls-capsule {\n  display: inline-flex;\n  align-items: center;\n  gap: 7px;\n  border-radius: 999px;\n  padding: 5px 12px;\n  background: var(--ls-glass-fill, rgba(255, 255, 255, 0.62));\n  -webkit-backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  border: 1px solid rgba(255, 255, 255, 0.85);\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 6px 18px rgba(16, 42, 67, 0.06);\n  font-size: 12px;\n  line-height: 16px;\n  color: #61758a;\n  white-space: nowrap;\n}\n.ls-capsule-dot {\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: #8fa5b8;\n  flex: none;\n}\n.ls-capsule[data-ls-status=\"idle\"] .ls-capsule-dot { background: #8fa5b8; }\n.ls-capsule[data-ls-status=\"queued\"] .ls-capsule-dot { background: #007aff; box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.14); }\n.ls-capsule[data-ls-status=\"scan\"] .ls-capsule-dot,\n.ls-capsule[data-ls-status=\"tool\"] .ls-capsule-dot { background: #12b8a6; box-shadow: 0 0 0 3px rgba(18, 184, 166, 0.16); }\n.ls-capsule[data-ls-status=\"await\"] .ls-capsule-dot { background: #f5a623; box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.16); }\n.ls-capsule[data-ls-status=\"docked\"] .ls-capsule-dot { background: #2fc49e; box-shadow: 0 0 0 3px rgba(47, 196, 158, 0.16); }\n.ls-capsule[data-ls-status=\"error\"] .ls-capsule-dot { background: #ff5a5f; box-shadow: 0 0 0 3px rgba(255, 90, 95, 0.16); }\n.ls-capsule[data-ls-status=\"stopped\"] .ls-capsule-dot { background: #8fa5b8; }\n/* 思考：状态胶囊内缓慢流动的渐变光线 */\n.ls-flowband {\n  position: relative;\n  overflow: hidden;\n}\n.ls-flowband::after {\n  content: \"\";\n  position: absolute;\n  inset: 0;\n  background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.75) 46%, rgba(18, 184, 166, 0.28) 52%, rgba(255, 255, 255, 0.75) 60%, transparent 76%);\n  background-size: 220% 100%;\n  background-position: 120% 0;\n  animation: ls-flow 3.2s linear infinite;\n  pointer-events: none;\n}\n@keyframes ls-flow {\n  from { background-position: 120% 0; }\n  to { background-position: -80% 0; }\n}\n/* 工具调用：工具卡片标题像一滴水从透明变为带颜色玻璃 */\n.ls-droplet {\n  background: linear-gradient(160deg, rgba(18, 184, 166, 0.14), rgba(0, 122, 255, 0.1));\n  border-color: rgba(18, 184, 166, 0.35);\n  color: #0d8f80;\n  transition: background 0.4s ease, border-color 0.4s ease;\n}\n.ls-droplet::before {\n  content: \"\";\n  display: inline-block;\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: #12b8a6;\n  margin-right: 6px;\n  flex: none;\n}\n/* 成功：页面上方一次短促水波回响 */\n.ls-ripple {\n  position: fixed;\n  left: 50%;\n  top: 12%;\n  width: 22px;\n  height: 22px;\n  margin: -11px 0 0 -11px;\n  border-radius: 50%;\n  border: 2px solid rgba(47, 196, 158, 0.7);\n  box-shadow: 0 0 0 0 rgba(47, 196, 158, 0.4);\n  pointer-events: none;\n  z-index: 2147482999;\n  animation: ls-ripple-once 1.1s ease-out forwards;\n}\n@keyframes ls-ripple-once {\n  0% { transform: scale(0.4); opacity: 0.9; box-shadow: 0 0 0 0 rgba(47, 196, 158, 0.45); }\n  70% { transform: scale(6); opacity: 0.5; box-shadow: 0 0 0 26px rgba(47, 196, 158, 0); }\n  100% { transform: scale(8); opacity: 0; }\n}\n/* 失败：珊瑚红半透明玻璃提示，不闪烁 */\n.ls-coral {\n  background: rgba(255, 90, 95, 0.1);\n  border: 1px solid rgba(255, 90, 95, 0.35);\n  color: #d63c41;\n}\n\n/* ── 玻璃仪表胶囊行（模型/Token/缓存/费用/时长/状态） ── */\n.ls-metric {\n  display: inline-flex;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n}\n.ls-metric-label {\n  font: 9px/1.2 'JetBrains Mono', 'SF Mono', 'Fira Code', Consolas, monospace;\n  letter-spacing: 0.14em;\n  color: rgba(97, 117, 138, 0.85);\n  text-transform: uppercase;\n}\n.ls-metric-value {\n  font: 12px/1.4 'JetBrains Mono', 'SF Mono', 'Fira Code', Consolas, monospace;\n  color: #102a43;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.ls-metric-value em { font-style: normal; color: #007aff; }\n.ls-bar {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  width: 100%;\n  max-width: 940px;\n  margin: 0 auto 2px;\n  padding: 8px 14px;\n  border-radius: 999px;\n  background: var(--ls-glass-fill, rgba(255, 255, 255, 0.62));\n  -webkit-backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  border: 1px solid rgba(255, 255, 255, 0.85);\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 8px 24px rgba(16, 42, 67, 0.07);\n  font-size: 12px;\n  line-height: 16px;\n  color: #61758a;\n  overflow: hidden;\n}\n.ls-bar .ls-capsule { background: rgba(255, 255, 255, 0.5); box-shadow: none; }\n.ls-sep { width: 1px; height: 20px; background: rgba(16, 42, 67, 0.1); flex: none; }\n\n/* ── 侧栏状态胶囊 ── */\n.ls-pill {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n  border-radius: 999px;\n  padding: 7px 12px;\n  background: var(--ls-glass-fill, rgba(255, 255, 255, 0.62));\n  -webkit-backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  backdrop-filter: blur(var(--ls-glass-blur, 22px)) saturate(var(--ls-glass-saturate, 1.3));\n  border: 1px solid rgba(255, 255, 255, 0.85);\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 6px 18px rgba(16, 42, 67, 0.06);\n  color: #61758a;\n  font-size: 11px;\n  line-height: 14px;\n  cursor: pointer;\n  text-align: left;\n  transition: border-color 0.15s ease, transform 0.12s ease;\n}\n.ls-pill:hover { border-color: rgba(0, 122, 255, 0.4); }\n.ls-pill:active { transform: scale(0.98); }\n.ls-pill:focus-visible { outline: 2px solid rgba(0, 122, 255, 0.6); outline-offset: 1px; }\n.ls-pill-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }\n.ls-pill[data-active=\"true\"] .ls-pill-dot { background: #12b8a6; box-shadow: 0 0 8px rgba(18, 184, 166, 0.8); }\n.ls-pill[data-active=\"false\"] .ls-pill-dot { background: #8fa5b8; }\n.ls-pill-title { flex: 1; font-weight: 600; color: #102a43; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.ls-pill-state { font: 10px/1 'JetBrains Mono', 'SF Mono', 'Fira Code', Consolas, monospace; letter-spacing: 0.08em; color: #7a8fa3; }\n\n/* ── 设置面板：皮肤管理行 ── */\n.ls-settings {\n  border-bottom: 1px solid rgba(16, 42, 67, 0.08);\n  padding: 14px 0;\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n}\n.ls-settings-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }\n.ls-settings-title {\n  font-size: 14px;\n  line-height: 22px;\n  color: #102a43;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n.ls-settings-badge {\n  font: 10px/1 'JetBrains Mono', 'SF Mono', 'Fira Code', Consolas, monospace;\n  letter-spacing: 0.12em;\n  color: #007aff;\n  border: 1px solid rgba(0, 122, 255, 0.3);\n  border-radius: 999px;\n  padding: 2px 8px;\n}\n.ls-settings-desc { font-size: 12px; line-height: 18px; color: #61758a; max-width: 620px; }\n.ls-settings-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }\n.ls-settings-row-label { font-size: 12px; line-height: 18px; color: #102a43; }\n.ls-settings-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n.ls-seg {\n  display: inline-flex;\n  border-radius: 999px;\n  border: 1px solid rgba(16, 42, 67, 0.12);\n  background: rgba(255, 255, 255, 0.6);\n  padding: 2px;\n  gap: 2px;\n}\n.ls-seg button {\n  border: none;\n  background: transparent;\n  border-radius: 999px;\n  padding: 4px 12px;\n  font-size: 12px;\n  line-height: 16px;\n  color: #61758a;\n  cursor: pointer;\n  transition: background 0.15s ease, color 0.15s ease;\n}\n.ls-seg button:hover { background: rgba(0, 122, 255, 0.08); }\n.ls-seg button[data-selected=\"true\"] {\n  background: #007aff;\n  color: #fff;\n  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.3);\n}\n.ls-switch {\n  position: relative;\n  width: 38px;\n  height: 22px;\n  border-radius: 999px;\n  border: 1px solid rgba(16, 42, 67, 0.16);\n  background: rgba(16, 42, 67, 0.1);\n  cursor: pointer;\n  flex: none;\n  transition: background 0.15s ease, border-color 0.15s ease;\n}\n.ls-switch::after {\n  content: \"\";\n  position: absolute;\n  top: 2px; left: 2px;\n  width: 16px; height: 16px;\n  border-radius: 50%;\n  background: #fff;\n  box-shadow: 0 1px 4px rgba(16, 42, 67, 0.3);\n  transition: transform 0.15s ease;\n}\n.ls-switch[data-on=\"true\"] { background: #007aff; border-color: #007aff; }\n.ls-switch[data-on=\"true\"]::after { transform: translateX(16px); }\n.ls-switch:focus-visible { outline: 2px solid rgba(0, 122, 255, 0.6); outline-offset: 2px; }\n\n/* ── 分享按钮与浅色玻璃分享卡 ── */\n.ls-share-btn {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  height: 28px;\n  padding: 0 12px;\n  border-radius: 999px;\n  border: 1px solid rgba(0, 122, 255, 0.3);\n  background: rgba(255, 255, 255, 0.7);\n  color: #007aff;\n  font-size: 12px;\n  font-weight: 600;\n  cursor: pointer;\n  box-shadow: 0 4px 14px rgba(0, 122, 255, 0.12);\n  transition: background 0.15s ease, transform 0.12s ease;\n}\n.ls-share-btn:hover { background: rgba(255, 255, 255, 0.95); }\n.ls-share-btn:active { transform: scale(0.97); }\n.ls-share-btn:focus-visible { outline: 2px solid rgba(0, 122, 255, 0.6); outline-offset: 1px; }\n\n.ls-modal {\n  position: fixed;\n  inset: 0;\n  z-index: 2147483002;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 24px;\n  padding: 24px;\n  background: rgba(248, 250, 252, 0.6);\n  -webkit-backdrop-filter: blur(14px);\n  backdrop-filter: blur(14px);\n}\n.ls-modal-panel { display: flex; gap: 24px; align-items: flex-start; max-height: 92vh; overflow: auto; }\n.ls-modal-side { width: 300px; flex: none; display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }\n.ls-modal-side h2 { margin: 0; font: 600 15px/22px -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; color: #102a43; }\n.ls-modal-side p { margin: 0; font-size: 12px; line-height: 18px; color: #61758a; }\n.ls-modal-side label { display: flex; gap: 8px; align-items: flex-start; font-size: 12px; line-height: 18px; color: #102a43; cursor: pointer; }\n.ls-modal-side input[type=\"checkbox\"] { accent-color: #007aff; margin-top: 2px; }\n.ls-modal-dl {\n  height: 30px;\n  border: none;\n  border-radius: 999px;\n  background: #007aff;\n  color: #fff;\n  font-size: 12px;\n  font-weight: 600;\n  cursor: pointer;\n  box-shadow: 0 6px 18px rgba(0, 122, 255, 0.3);\n}\n.ls-modal-dl:hover { background: #1e8bff; }\n.ls-modal-dl:disabled { opacity: 0.5; cursor: not-allowed; }\n.ls-modal-close {\n  height: 30px;\n  border: 1px solid rgba(16, 42, 67, 0.16);\n  border-radius: 999px;\n  background: rgba(255, 255, 255, 0.7);\n  color: #61758a;\n  font-size: 12px;\n  cursor: pointer;\n}\n.ls-modal-close:hover { background: rgba(255, 255, 255, 0.95); }\n\n.ls-card {\n  width: 360px;\n  flex: none;\n  aspect-ratio: 9 / 16;\n  border-radius: 26px;\n  position: relative;\n  overflow: hidden;\n  display: flex;\n  flex-direction: column;\n  color: #102a43;\n  background:\n    radial-gradient(70% 50% at 78% -6%, rgba(191, 230, 245, 0.75) 0%, transparent 60%),\n    radial-gradient(60% 46% at 12% 104%, rgba(201, 242, 232, 0.7) 0%, transparent 62%),\n    linear-gradient(165deg, rgba(255, 255, 255, 0.96), rgba(243, 249, 252, 0.94));\n  border: 1px solid rgba(255, 255, 255, 0.9);\n  box-shadow:\n    inset 0 1px 0 rgba(255, 255, 255, 0.95),\n    inset 0 -1px 0 rgba(191, 230, 245, 0.6),\n    0 30px 80px rgba(16, 42, 67, 0.18);\n  font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", \"PingFang SC\", \"Hiragino Sans GB\", \"Noto Sans CJK SC\", \"Microsoft YaHei\", sans-serif;\n}\n.ls-card-water {\n  position: absolute;\n  inset: 0;\n  background:\n    radial-gradient(40% 34% at 30% 20%, rgba(191, 230, 245, 0.4) 0%, transparent 70%),\n    radial-gradient(34% 30% at 74% 64%, rgba(201, 242, 232, 0.45) 0%, transparent 70%),\n    radial-gradient(30% 26% at 40% 88%, rgba(221, 239, 253, 0.5) 0%, transparent 72%);\n  opacity: 0.9;\n}\n.ls-card-body {\n  position: relative;\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  padding: 30px 24px 22px;\n  gap: 10px;\n  min-height: 0;\n}\n.ls-card-brand { font: 10px/1.6 'JetBrains Mono', 'SF Mono', Consolas, monospace; letter-spacing: 0.16em; color: #007aff; }\n.ls-card-title { font: 700 26px/1.3 -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; letter-spacing: 0.02em; color: #102a43; margin: 12px 0 2px; }\n.ls-card-sub { font-size: 12px; line-height: 18px; letter-spacing: 0.3em; color: #7a8fa3; margin-bottom: 6px; }\n.ls-card-rule { height: 1px; background: linear-gradient(90deg, rgba(0, 122, 255, 0.4), rgba(191, 230, 245, 0.2)); margin: 4px 0 14px; }\n.ls-card-done {\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  align-self: flex-start;\n  border-radius: 999px;\n  padding: 6px 14px;\n  background: rgba(255, 255, 255, 0.75);\n  border: 1px solid rgba(47, 196, 158, 0.4);\n  color: #0d8f80;\n  font-size: 13px;\n  font-weight: 600;\n  box-shadow: 0 6px 18px rgba(16, 42, 67, 0.06);\n}\n.ls-card-done::before { content: \"\"; width: 8px; height: 8px; border-radius: 50%; background: #2fc49e; box-shadow: 0 0 8px rgba(47, 196, 158, 0.8); }\n.ls-card-summary {\n  font-size: 13px;\n  line-height: 20px;\n  color: #61758a;\n  border-radius: 16px;\n  padding: 12px 14px;\n  background: rgba(255, 255, 255, 0.6);\n  border: 1px solid rgba(255, 255, 255, 0.85);\n  display: -webkit-box;\n  -webkit-line-clamp: 4;\n  -webkit-box-orient: vertical;\n  overflow: hidden;\n  flex: 1;\n  min-height: 0;\n}\n.ls-card-stats { display: flex; gap: 8px; margin: 8px 0 2px; flex-wrap: wrap; }\n.ls-card-stat {\n  display: inline-flex;\n  flex-direction: column;\n  gap: 2px;\n  flex: 1 1 auto;\n  min-width: 96px;\n  border-radius: 14px;\n  padding: 8px 12px;\n  background: rgba(255, 255, 255, 0.66);\n  border: 1px solid rgba(255, 255, 255, 0.9);\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);\n}\n.ls-card-stat-label { font: 9px/1.3 'JetBrains Mono', 'SF Mono', Consolas, monospace; letter-spacing: 0.12em; color: #7a8fa3; }\n.ls-card-stat-value { font: 700 15px/1.4 'JetBrains Mono', 'SF Mono', Consolas, monospace; color: #102a43; }\n.ls-card-stat-value small { font-size: 10px; color: #7a8fa3; font-weight: 400; }\n.ls-card-foot {\n  position: relative;\n  border-top: 1px solid rgba(16, 42, 67, 0.08);\n  padding-top: 12px;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n.ls-card-slogan { font: 600 15px/1.5 -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; letter-spacing: 0.08em; color: #12b8a6; text-align: center; }\n.ls-card-brandline { font: 9px/1.6 'JetBrains Mono', 'SF Mono', Consolas, monospace; letter-spacing: 0.16em; color: #7a8fa3; text-align: center; }\n.ls-card-bubble {\n  position: absolute;\n  border-radius: 50%;\n  border: 1.5px solid rgba(0, 122, 255, 0.18);\n  background: rgba(255, 255, 255, 0.35);\n  pointer-events: none;\n}\n\n/* ── 高对比度模式 ── */\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-contrast=\"high\"] {\n  --ls-glass-fill: rgba(255, 255, 255, 0.92);\n  --ls-glass-shadow: 0 8px 22px rgba(16, 42, 67, 0.12);\n}\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-contrast=\"high\"] [data-slot=\"sidebar\"] > div,\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-contrast=\"high\"] [data-ls-card] {\n  background: rgba(255, 255, 255, 0.94);\n  border: 1px solid rgba(16, 42, 67, 0.16);\n}\n\n/* ── 减少动态：保留状态色变化，关闭所有连续动画 ── */\n@media (prefers-reduced-motion: reduce) {\n  body[data-ls-skin=\"liquid-ocean\"] *,\n  body[data-ls-skin=\"liquid-ocean\"] *::before,\n  body[data-ls-skin=\"liquid-ocean\"] *::after {\n    animation-duration: 0.01ms !important;\n    animation-iteration-count: 1 !important;\n    transition-duration: 0.01ms !important;\n  }\n}\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-motion=\"off\"] .ls-water .ls-water-layer,\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-motion=\"off\"] .ls-flowband::after,\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-motion=\"off\"] [data-ls-card]:focus-within::after,\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-motion=\"off\"] .ls-ripple {\n  animation: none !important;\n}\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-motion=\"off\"] .ls-glass::before,\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-motion=\"off\"] [data-ls-glass-surface]::before {\n  background-position: 130% 0 !important;\n  transition: none !important;\n}\n\n/* ── 桌面客户端内嵌标题栏（hiddenInset）适配 ──\n   客户端以 ?dshWindow=inset 加载时，body 带 data-ls-client=\"inset\"：\n   - 顶部 36px 拖拽条（红绿灯悬浮区）由 .ls-titlebar 提供，可拖动窗口；\n   - 侧栏与会话头部整体下移 36px，避免被拖拽条遮挡可交互元素。\n   普通浏览器访问不带该标记，完全不受影响。 */\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-client=\"inset\"] [data-slot=\"sidebar\"] > div {\n  padding-top: 36px;\n}\nbody[data-ls-skin=\"liquid-ocean\"][data-ls-client=\"inset\"] [data-slot=\"conversation.session.header\"] > div {\n  margin-top: 36px;\n}\n.ls-titlebar {\n  position: fixed;\n  top: 0;\n  left: 0;\n  right: 0;\n  height: 36px;\n  -webkit-app-region: drag;\n  z-index: 2147482996;\n}\n.ls-titlebar button,\n.ls-titlebar a,\n.ls-titlebar input {\n  -webkit-app-region: no-drag;\n}\n\n/* ── 品牌行替换（仅显示层）：侧栏“新建会话”按钮上的品牌字标\n   显示为 DeepSeek Harness。定位依据是品牌字标的内联样式特征\n   （font-size: 24px），稳定且不依赖哈希类名；按钮仍可点击新建会话。 */\nbody[data-ls-skin=\"liquid-ocean\"] [data-slot=\"sidebar\"] button span[style*=\"font-size: 24px\"] {\n  display: none;\n}\nbody[data-ls-skin=\"liquid-ocean\"] [data-slot=\"sidebar\"] button:has(> span[style*=\"font-size: 24px\"])::after {\n  content: \"DeepSeek Harness\";\n  font-size: 22px;\n  font-weight: 600;\n  letter-spacing: 0.02em;\n  white-space: nowrap;\n  color: var(--dsw-alias-label-primary);\n}\n";

    // ─────────────────────────────────────────────────────────────
    // 常量与本地偏好存储（localStorage；Host 设置 API 白名单限制见 README）
    // ─────────────────────────────────────────────────────────────
    const BODY_SKIN_ATTR = "data-ls-skin";
    const CSS_TAG_ID = "dsh-skin-liquid-ocean/skin.css";
    const LS_ENABLED = "liquid-ocean-harness.enabled";
    const LS_PREV = "liquid-ocean-harness.previous";
    const LS_GLASS = "liquid-ocean-harness.glass";
    const LS_MOTION = "liquid-ocean-harness.motion";
    const LS_CONTRAST = "liquid-ocean-harness.contrast";
    /** 与其它皮肤互斥：启用本皮肤时清除对方的启用键。 */
    const SIBLING_ENABLED_KEYS = ["dsh-skin-abyss0.enabled"];
    const BUILTIN_PREFERENCES = ["light", "dark", "system"];

    function lsGet(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    }
    function lsSet(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* 隐私模式等场景静默降级 */
      }
    }
    function lsDel(key) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* 同上 */
      }
    }

    // 皮肤激活状态 + 调节偏好（模块级 store，组件经 useSyncExternalStore 订阅）
    const skinStore = { active: false, listeners: new Set() };
    function setSkinActive(active) {
      if (skinStore.active === active) return;
      skinStore.active = active;
      for (const fn of [...skinStore.listeners]) fn();
    }
    function subscribeSkin(fn) {
      skinStore.listeners.add(fn);
      return () => {
        skinStore.listeners.delete(fn);
      };
    }
    function useSkinActive() {
      return React.useSyncExternalStore(subscribeSkin, () => skinStore.active);
    }

    const prefStore = {
      glass: DEFAULT_GLASS,
      motion: true,
      contrast: false,
      listeners: new Set()
    };
    function setPrefs(patch) {
      let changed = false;
      for (const [key, value] of Object.entries(patch)) {
        if (prefStore[key] === value) continue;
        prefStore[key] = value;
        changed = true;
      }
      if (!changed) return;
      for (const fn of [...prefStore.listeners]) fn();
    }
    function subscribePrefs(fn) {
      prefStore.listeners.add(fn);
      return () => {
        prefStore.listeners.delete(fn);
      };
    }
    function usePrefs() {
      return React.useSyncExternalStore(subscribePrefs, () => prefStore);
    }

    /** 桌面客户端内嵌标题栏标记（?dshWindow=inset）。 */
    const CLIENT_INSET = typeof location !== "undefined" && typeof URLSearchParams !== "undefined"
      ? new URLSearchParams(location.search).get("dshWindow") === "inset"
      : false;

    /** 把皮肤相关属性写到 body（仅皮肤激活时）。 */
    function applyBodyAttrs() {
      if (typeof document === "undefined") return;
      if (skinStore.active) {
        document.body.setAttribute(BODY_SKIN_ATTR, "liquid-ocean");
        document.body.setAttribute("data-ls-glass", prefStore.glass);
        document.body.setAttribute("data-ls-motion", prefStore.motion ? "on" : "off");
        if (CLIENT_INSET) document.body.setAttribute("data-ls-client", "inset");
        else document.body.removeAttribute("data-ls-client");
        if (prefStore.contrast) document.body.setAttribute("data-ls-contrast", "high");
        else document.body.removeAttribute("data-ls-contrast");
      } else {
        document.body.removeAttribute(BODY_SKIN_ATTR);
        document.body.removeAttribute("data-ls-glass");
        document.body.removeAttribute("data-ls-motion");
        document.body.removeAttribute("data-ls-contrast");
        document.body.removeAttribute("data-ls-client");
      }
    }

    // ─────────────────────────────────────────────────────────────
    // 4. 组件
    // ─────────────────────────────────────────────────────────────
    const e = React.createElement;

    /** 读取当前会话的模型选择（模型服务 → 快照回退）。 */
    function useCurrentModel(injectFace, session) {
      const read = React.useCallback(() => {
        if (!injectFace || typeof injectFace.modelSnapshot !== "function") return null;
        try {
          return injectFace.modelSnapshot();
        } catch {
          return null;
        }
      }, [injectFace]);
      const [sel, setSel] = React.useState(read);
      React.useEffect(() => {
        if (!injectFace || typeof injectFace.subscribeModel !== "function") return undefined;
        let off = () => {};
        try {
          off = injectFace.subscribeModel(() => setSel(read()));
        } catch {
          off = () => {};
        }
        return off;
      }, [injectFace, read]);
      const model = React.useMemo(() => modelOf(session), [session]);
      return (sel && sel.model) || model;
    }

    /** 水光背景层 + 桌面内嵌标题栏拖拽条（shell.overlay；仅皮肤激活时渲染） */
    function WaterBG() {
      const active = useSkinActive();
      if (!active) return null;
      return e(
        React.Fragment,
        null,
        e(
          "div",
          { className: "ls-water", "aria-hidden": "true" },
          e("div", { className: "ls-water-layer ls-water-a" }),
          e("div", { className: "ls-water-layer ls-water-b" }),
          e("div", { className: "ls-water-layer ls-water-c" })
        ),
        CLIENT_INSET &&
          e("div", { className: "ls-titlebar", "aria-hidden": "true" })
      );
    }

    /** 成功水波回响（一次性） */
    function RippleFX() {
      const active = useSkinActive();
      if (!active) return null;
      return e("div", { className: "ls-ripple", "aria-hidden": "true" });
    }

    /** 玻璃仪表条（conversation.input.dock） */
    function MissionBar(props) {
      const active = useSkinActive();
      const { session, useProjection, t } = props;
      const prev = React.useRef(null);
      const [ripple, setRipple] = React.useState(false);
      const status = missionStatus(session);
      const stats = React.useMemo(() => deriveStats(session), [session]);
      const usage = useProjection ? useProjection("tokenUsage") : undefined;
      const projected = useProjection ? useProjection("sessionStats") : undefined;
      const model = useCurrentModel(props, session);
      const cost = React.useMemo(() => estimateCost(model, usage), [model, usage]);

      React.useEffect(() => {
        if (prev.current !== null && prev.current !== "docked" && status.code === "docked") {
          setRipple(true);
          const timer = setTimeout(() => setRipple(false), 1100);
          return () => clearTimeout(timer);
        }
        prev.current = status.code;
        return undefined;
      }, [status.code]);

      if (!active) return null;

      const steps = projected ? projected.steps : stats.steps;
      const llmMs = projected ? projected.llmMs : stats.llmMs;
      const toolMs = projected ? projected.toolMs : stats.toolMs;
      const toolName = session && session.runningCalls && session.runningCalls.length > 0 ? session.runningCalls[0].name : "";
      const cache = cachePercent(usage);

      const capsuleClass = ["ls-capsule", status.code === "scan" ? "ls-flowband" : "", status.code === "tool" ? "ls-droplet" : "", status.code === "error" ? "ls-coral" : ""].filter(Boolean).join(" ");

      return e(
        "div",
        { className: "ls-bar", role: "status", "aria-label": `任务状态：${status.label}` },
        e(
          "span",
          { className: capsuleClass, "data-ls-status": status.code },
          e("span", { className: "ls-capsule-dot", "aria-hidden": "true" }),
          e("span", null, status.code === "tool" && toolName ? `工具调用 · ${toolName}` : status.label)
        ),
        e("span", { className: "ls-sep", "aria-hidden": "true" }),
        e(
          "span",
          { className: "ls-capsule", "data-ls-status": "metric" },
          e("span", { className: "ls-metric" },
            e("span", { className: "ls-metric-label" }, "MODEL"),
            e("span", { className: "ls-metric-value", title: model || "—" }, model || "—")
          )
        ),
        e(
          "span",
          { className: "ls-capsule", "data-ls-status": "metric" },
          e("span", { className: "ls-metric" },
            e("span", { className: "ls-metric-label" }, "STEPS"),
            e("span", { className: "ls-metric-value" }, String(steps || 0))
          )
        ),
        e(
          "span",
          { className: "ls-capsule", "data-ls-status": "metric" },
          e("span", { className: "ls-metric" },
            e("span", { className: "ls-metric-label" }, "TOKENS"),
            e("span", { className: "ls-metric-value" }, fmtTokens(totalTokens(usage)))
          )
        ),
        e(
          "span",
          { className: "ls-capsule", "data-ls-status": "metric" },
          e("span", { className: "ls-metric" },
            e("span", { className: "ls-metric-label" }, "CACHE"),
            e("span", { className: "ls-metric-value" }, cache === null ? "—" : `${cache}%`)
          )
        ),
        e(
          "span",
          { className: "ls-capsule", "data-ls-status": "metric" },
          e("span", { className: "ls-metric" },
            e("span", { className: "ls-metric-label" }, "TIME"),
            e("span", { className: "ls-metric-value" }, fmtDuration((llmMs || 0) + (toolMs || 0)))
          )
        ),
        e(
          "span",
          { className: "ls-capsule", "data-ls-status": "metric", title: t ? t("costTip") : "估算值" },
          e("span", { className: "ls-metric" },
            e("span", { className: "ls-metric-label" }, "COST*"),
            e("span", { className: "ls-metric-value" }, fmtMoney(cost))
          )
        ),
        e(
          "span",
          { className: "ls-capsule", style: { marginLeft: "auto" }, "data-ls-status": "idle" },
          "让 Agent 像水一样工作"
        ),
        ripple && e(RippleFX)
      );
    }

    /** 侧栏状态胶囊（sidebar.footer.action） */
    function SidebarPill(props) {
      const active = useSkinActive();
      const { wide } = props;
      const toggle = React.useCallback(() => {
        if (typeof window !== "undefined" && window.__lsToggle) window.__lsToggle();
      }, []);
      return e(
        "button",
        {
          type: "button",
          className: "ls-pill",
          "data-active": String(active),
          onClick: toggle,
          "aria-pressed": String(active),
          title: active ? "Liquid Ocean 皮肤已激活，点击关闭" : "点击启用 Liquid Ocean 液态深海皮肤",
          style: wide ? undefined : { padding: "6px", justifyContent: "center" }
        },
        e("span", { className: "ls-pill-dot", "aria-hidden": "true" }),
        wide
          ? e(
              React.Fragment,
              null,
              e("span", { className: "ls-pill-title" }, "Liquid Ocean"),
              e("span", { className: "ls-pill-state" }, active ? "已激活" : "未激活")
            )
          : null
      );
    }

    /** 皮肤管理设置行（settings.general.item）：开关 + 玻璃浓度 + 动态 + 高对比 */
    function SettingsRow(props) {
      const { t } = props;
      const active = useSkinActive();
      const prefs = usePrefs();
      const toggleSkin = React.useCallback(() => {
        if (typeof window !== "undefined" && window.__lsToggle) window.__lsToggle();
      }, []);
      const setGlass = React.useCallback((id) => {
        if (typeof window !== "undefined" && window.__lsSetGlass) window.__lsSetGlass(id);
      }, []);
      const toggleMotion = React.useCallback(() => {
        if (typeof window !== "undefined" && window.__lsToggleMotion) window.__lsToggleMotion();
      }, []);
      const toggleContrast = React.useCallback(() => {
        if (typeof window !== "undefined" && window.__lsToggleContrast) window.__lsToggleContrast();
      }, []);
      return e(
        "div",
        { className: "ls-settings" },
        e(
          "div",
          { className: "ls-settings-head" },
          e(
            "span",
            { className: "ls-settings-title" },
            t ? t("title") : "液态深海",
            e("span", { className: "ls-settings-badge" }, "Liquid Ocean")
          ),
          e("button", {
            type: "button",
            className: "ls-switch",
            "data-on": String(active),
            role: "switch",
            "aria-checked": String(active),
            "aria-label": t ? t("aria") : "切换液态深海皮肤",
            onClick: toggleSkin
          })
        ),
        e("div", { className: "ls-settings-desc" }, t ? t("desc") : "像一块浮在浅海之上的透明玻璃工作台。让 Agent 像水一样工作。"),
        e(
          "div",
          { className: "ls-settings-row" },
          e("span", { className: "ls-settings-row-label" }, t ? t("glassLabel") : "玻璃浓度"),
          e(
            "div",
            { className: "ls-settings-controls" },
            e(
              "div",
              { className: "ls-seg", role: "radiogroup", "aria-label": t ? t("glassLabel") : "玻璃浓度" },
              GLASS_LEVELS.map((level) =>
                e(
                  "button",
                  {
                    key: level.id,
                    type: "button",
                    role: "radio",
                    "aria-checked": String(prefs.glass === level.id),
                    "data-selected": String(prefs.glass === level.id),
                    onClick: () => setGlass(level.id)
                  },
                  t ? t(`glass.${level.id}`) : level.labelZh
                )
              )
            )
          )
        ),
        e(
          "div",
          { className: "ls-settings-row" },
          e("span", { className: "ls-settings-row-label" }, t ? t("motionLabel") : "动态效果"),
          e(
            "div",
            { className: "ls-settings-controls" },
            e("button", {
              type: "button",
              className: "ls-switch",
              "data-on": String(prefs.motion),
              role: "switch",
              "aria-checked": String(prefs.motion),
              "aria-label": t ? t("motionLabel") : "动态效果",
              onClick: toggleMotion
            })
          )
        ),
        e(
          "div",
          { className: "ls-settings-row" },
          e("span", { className: "ls-settings-row-label" }, t ? t("contrastLabel") : "高对比度"),
          e(
            "div",
            { className: "ls-settings-controls" },
            e("button", {
              type: "button",
              className: "ls-switch",
              "data-on": String(prefs.contrast),
              role: "switch",
              "aria-checked": String(prefs.contrast),
              "aria-label": t ? t("contrastLabel") : "高对比度",
              onClick: toggleContrast
            })
          )
        )
      );
    }

    /** 分享成果按钮（conversation.session.header.actions） */
    function ShareLogButton(props) {
      const active = useSkinActive();
      const { useSession, useProjection } = props;
      const [open, setOpen] = React.useState(false);
      const session = useSession((s) => s);
      const usage = useProjection ? useProjection("tokenUsage") : undefined;
      const projected = useProjection ? useProjection("sessionStats") : undefined;
      const model = useCurrentModel(props, session);
      const onOpen = React.useCallback(() => setOpen(true), []);
      const onClose = React.useCallback(() => setOpen(false), []);
      React.useEffect(() => {
        if (!open) return undefined;
        const onKey = (ev) => {
          if (ev.key === "Escape") setOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
      }, [open]);
      if (!active) return null;
      return e(
        React.Fragment,
        null,
        e(
          "button",
          { type: "button", className: "ls-share-btn", onClick: onOpen, title: "生成 9:16 液态深海分享卡" },
          "分享成果"
        ),
        open && e(ShareModal, { session, usage, projected, model, onClose })
      );
    }

    function ShareModal({ session, usage, projected, model, onClose }) {
      const [confirmed, setConfirmed] = React.useState(false);
      const [exporting, setExporting] = React.useState(false);
      const cardRef = React.useRef(null);
      const closeRef = React.useRef(null);

      React.useEffect(() => {
        if (closeRef.current) closeRef.current.focus();
      }, []);

      const nodes = session && (session.chat && session.chat.legacy ? session.chat.legacy.nodes : session.nodes);
      const stats = React.useMemo(() => deriveStats(session), [session]);
      const steps = projected ? projected.steps : stats.steps;
      const llmMs = projected ? projected.llmMs : stats.llmMs;
      const toolMs = projected ? projected.toolMs : stats.toolMs;
      const taskName = React.useMemo(() => {
        const raw = lastTextOf(nodes, "user", (node) => node.content);
        return raw.length > 40 ? `${raw.slice(0, 40)}…` : raw || "未命名任务";
      }, [nodes]);
      const summary = React.useMemo(() => {
        const raw = lastTextOf(nodes, "assistant");
        return raw.length > 110 ? `${raw.slice(0, 110)}…` : raw || "任务已完成。";
      }, [nodes]);
      const cache = cachePercent(usage);
      const tokens = totalTokens(usage);
      const cost = estimateCost(model, usage);
      const durationMs = (llmMs || 0) + (toolMs || 0);
      const now = new Date();

      const download = React.useCallback(() => {
        if (!cardRef.current || exporting) return;
        setExporting(true);
        try {
          const node = cardRef.current;
          const W = 1080;
          const H = 1920;
          const xml = new XMLSerializer().serializeToString(node);
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">${xml}</div></foreignObject></svg>`;
          const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
          const img = new Image();
          img.onload = () => {
            try {
              const canvas = document.createElement("canvas");
              canvas.width = W;
              canvas.height = H;
              const ctx2d = canvas.getContext("2d");
              if (!ctx2d) throw new Error("canvas unavailable");
              ctx2d.fillStyle = "#F8FAFC";
              ctx2d.fillRect(0, 0, W, H);
              ctx2d.drawImage(img, 0, 0, W, H);
              canvas.toBlob((blob) => {
                setExporting(false);
                if (!blob) {
                  window.alert("导出失败：无法生成图片。");
                  return;
                }
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `liquid-ocean-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}.png`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(a.href), 4000);
              }, "image/png");
            } catch (err) {
              setExporting(false);
              window.alert(`导出失败：${err instanceof Error ? err.message : String(err)}`);
            }
          };
          img.onerror = () => {
            setExporting(false);
            window.alert("导出失败：无法渲染分享卡（浏览器限制）。");
          };
          img.src = url;
        } catch (err) {
          setExporting(false);
          window.alert(`导出失败：${err instanceof Error ? err.message : String(err)}`);
        }
      }, [exporting, now]);

      const card = e(
        "div",
        { className: "ls-card", ref: cardRef },
        e("div", { className: "ls-card-water", "aria-hidden": "true" }),
        e("div", { className: "ls-card-bubble", style: { width: "46px", height: "46px", right: "18px", top: "88px" }, "aria-hidden": "true" }),
        e("div", { className: "ls-card-bubble", style: { width: "22px", height: "22px", left: "22px", top: "150px" }, "aria-hidden": "true" }),
        e("div", { className: "ls-card-bubble", style: { width: "14px", height: "14px", right: "42px", bottom: "160px" }, "aria-hidden": "true" }),
        e(
          "div",
          { className: "ls-card-body" },
          e("div", { className: "ls-card-brand" }, "DeepSeek Harness"),
          e("div", { className: "ls-card-title" }, "Liquid Ocean"),
          e("div", { className: "ls-card-sub" }, "液态深海 · 任务完成"),
          e("div", { className: "ls-card-rule" }),
          e("div", { className: "ls-card-done" }, "任务已完成"),
          e("div", { className: "ls-card-summary" }, taskName ? `成果摘要：${summary}` : "任务已完成。"),
          e(
            "div",
            { className: "ls-card-stats" },
            e(
              "div",
              { className: "ls-card-stat" },
              e("div", { className: "ls-card-stat-label" }, "TIME 耗时"),
              e("div", { className: "ls-card-stat-value" }, fmtDuration(durationMs))
            ),
            e(
              "div",
              { className: "ls-card-stat" },
              e("div", { className: "ls-card-stat-label" }, "STEPS 步骤"),
              e("div", { className: "ls-card-stat-value" }, String(steps || 0))
            ),
            e(
              "div",
              { className: "ls-card-stat" },
              e("div", { className: "ls-card-stat-label" }, "CACHE 缓存"),
              e("div", { className: "ls-card-stat-value" }, cache === null ? "—" : `${cache}%`)
            ),
            e(
              "div",
              { className: "ls-card-stat" },
              e("div", { className: "ls-card-stat-label" }, "TOKENS"),
              e("div", { className: "ls-card-stat-value" }, fmtTokens(tokens))
            )
          ),
          e(
            "div",
            { className: "ls-card-foot" },
            e("div", { className: "ls-card-slogan" }, "让 Agent 像水一样工作"),
            e("div", { className: "ls-card-brandline" }, "DeepSeek Harness × Liquid Ocean")
          )
        )
      );

      return ReactDOM.createPortal(
        e(
          "div",
          { className: "ls-modal", role: "dialog", "aria-modal": "true", "aria-label": "液态深海分享卡预览" },
          e(
            "div",
            { className: "ls-modal-panel" },
            card,
            e(
              "div",
              { className: "ls-modal-side" },
              e("h2", null, "分享前确认"),
              e(
                "p",
                null,
                "已默认隐藏：聊天原文、代码、文件路径、密钥及其它敏感信息。卡片仅含聚合统计与成果摘要。"
              ),
              e(
                "label",
                null,
                e("input", { type: "checkbox", checked: confirmed, onChange: (ev) => setConfirmed(ev.target.checked) }),
                "我已预览卡片，确认不含敏感信息，允许导出。"
              ),
              e("button", { type: "button", className: "ls-modal-dl", disabled: !confirmed || exporting, onClick: download }, exporting ? "正在导出…" : "下载 9:16 PNG"),
              e("button", { type: "button", className: "ls-modal-close", ref: closeRef, onClick: onClose }, "关闭")
            )
          )
        ),
        document.body
      );
    }

    // ─────────────────────────────────────────────────────────────
    // 5. 插件 apply
    // ─────────────────────────────────────────────────────────────
    const LOCALES = {
      zh: {
        title: "液态深海",
        desc: "像一块浮在浅海之上的透明玻璃工作台。让 Agent 像水一样工作。",
        aria: "切换液态深海皮肤",
        glassLabel: "玻璃浓度",
        "glass.clear": "清透",
        "glass.balanced": "平衡",
        "glass.tinted": "染色",
        "glass.focus": "专注",
        motionLabel: "动态效果",
        contrastLabel: "高对比度",
        costTip: "费用为按模型官方公开价格的估算值"
      },
      en: {
        title: "Liquid Ocean",
        desc: "A transparent glass worktable floating on a shallow sea. Let the agent work like water.",
        aria: "Toggle Liquid Ocean skin",
        glassLabel: "Glass density",
        "glass.clear": "Clear",
        "glass.balanced": "Balanced",
        "glass.tinted": "Tinted",
        "glass.focus": "Focus",
        motionLabel: "Motion effects",
        contrastLabel: "High contrast",
        costTip: "Estimated cost from the model's official public pricing"
      }
    };

    function apply(ctx) {
      // 皮肤激活监听（theme/change 是唯一事实源）
      const applyThemeListener = () => {
        const pref = ctx.theme.getTheme().preference;
        setSkinActive(pref === THEME_ID);
        applyBodyAttrs();
      };
      ctx.on("theme/change", applyThemeListener);

      // 主题注册（卸载时自动移除并复位偏好）
      ctx.effect(
        () =>
          ctx.theme.register({
            id: THEME_ID,
            colorScheme: "light",
            tokens: THEME_TOKENS
          }),
        "liquid-ocean: theme registration"
      );

      // 皮肤 CSS 注入
      ctx.effect(() => {
        if (typeof document === "undefined") return () => {};
        const existing = document.querySelector(`style[data-plugin-css="${CSS_TAG_ID}"]`);
        if (existing) return () => {};
        const tag = document.createElement("style");
        tag.dataset.plugin = "dsh-skin-liquid-ocean";
        tag.dataset.pluginCss = CSS_TAG_ID;
        tag.textContent = SKIN_CSS;
        document.head.appendChild(tag);
        return () => {
          tag.remove();
        };
      }, "liquid-ocean: skin css");

      // locale
      ctx.effect(() => ctx.locale.register("liquid-ocean", LOCALES), "liquid-ocean: dictionaries");

      // 偏好持久化（localStorage）
      const glass = lsGet(LS_GLASS);
      setPrefs({
        glass: GLASS_LEVELS.some((l) => l.id === glass) ? glass : DEFAULT_GLASS,
        motion: lsGet(LS_MOTION) !== "0",
        contrast: lsGet(LS_CONTRAST) === "1"
      });

      // 高对比度 token 覆盖（官方 overrideTokens 机制，随开关叠加/移除）
      let hcDispose = null;
      const applyHighContrast = (on) => {
        if (on === (hcDispose !== null)) return;
        if (on) {
          const pairs = {};
          for (const [name, value] of Object.entries(HIGH_CONTRAST_TOKENS)) {
            pairs[name] = { light: value, dark: value };
          }
          hcDispose = ctx.theme.overrideTokens("liquid-ocean-high-contrast", pairs);
        } else if (hcDispose) {
          hcDispose();
          hcDispose = null;
        }
      };
      applyHighContrast(prefStore.contrast);

      // 启动时恢复启用状态
      if (lsGet(LS_ENABLED) === "1" && ctx.theme.getTheme().preference !== THEME_ID) {
        ctx.theme.setTheme(THEME_ID);
      }

      // 皮肤开关（互斥：清除其它皮肤启用键）
      const toggle = () => {
        const pref = ctx.theme.getTheme().preference;
        if (pref === THEME_ID) {
          const prev = lsGet(LS_PREV);
          const restore = prev && BUILTIN_PREFERENCES.indexOf(prev) !== -1 ? prev : "system";
          ctx.theme.setTheme(restore);
          lsDel(LS_ENABLED);
        } else {
          if (BUILTIN_PREFERENCES.indexOf(pref) !== -1) lsSet(LS_PREV, pref);
          for (const key of SIBLING_ENABLED_KEYS) lsDel(key);
          ctx.theme.setTheme(THEME_ID);
          lsSet(LS_ENABLED, "1");
        }
      };
      const setGlass = (id) => {
        if (!GLASS_LEVELS.some((l) => l.id === id)) return;
        lsSet(LS_GLASS, id);
        setPrefs({ glass: id });
        applyBodyAttrs();
      };
      const toggleMotion = () => {
        lsSet(LS_MOTION, prefStore.motion ? "0" : "1");
        setPrefs({ motion: !prefStore.motion });
        applyBodyAttrs();
      };
      const toggleContrast = () => {
        lsSet(LS_CONTRAST, prefStore.contrast ? "0" : "1");
        setPrefs({ contrast: !prefStore.contrast });
        applyHighContrast(prefStore.contrast);
        applyBodyAttrs();
      };
      if (typeof window !== "undefined") {
        window.__lsToggle = toggle;
        window.__lsSetGlass = setGlass;
        window.__lsToggleMotion = toggleMotion;
        window.__lsToggleContrast = toggleContrast;
      }

      // 模型服务注入面
      const modelFace = (sessionId) => ({
        modelSnapshot: () => {
          try {
            const dir = ctx.get("modelDirectories");
            if (!dir || !sessionId) return null;
            const d = dir.directoryFor(sessionId);
            return d && d.store ? d.store.getSnapshot().current : null;
          } catch {
            return null;
          }
        },
        subscribeModel: (fn) => {
          try {
            const dir = ctx.get("modelDirectories");
            if (!dir || !sessionId) return () => {};
            const d = dir.directoryFor(sessionId);
            if (!d || !d.store) return () => {};
            return d.store.subscribe(fn);
          } catch {
            return () => {};
          }
        }
      });

      // 指令台打标：结构定位输入框与玻璃卡片（不依赖哈希类名）
      const stampComposer = () => {
        if (typeof document === "undefined") return;
        const bar = document.querySelector('[data-slot="conversation.composer.bar"]');
        if (!bar) return;
        if (bar.querySelector("textarea[data-ls-input]")) return;
        const ta = bar.querySelector("textarea");
        if (!ta) return;
        let card = ta.parentElement;
        while (card && card !== document.body) {
          let r;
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
      };
      stampComposer();
      let composerObserver = null;
      if (typeof MutationObserver !== "undefined") {
        composerObserver = new MutationObserver(() => stampComposer());
        composerObserver.observe(document.body, { childList: true, subtree: true });
      }

      // Slot 注册
      ctx.slots.inject("settings.general.item", () =>
        ctx.slots.register(
          {
            name: "settings.general.item",
            id: "liquid-ocean",
            order: 40,
            locale: "liquid-ocean"
          },
          SettingsRow
        )
      );
      ctx.slots.inject("sidebar.footer.action", () =>
        ctx.slots.register(
          {
            name: "sidebar.footer.action",
            id: "liquid-ocean",
            order: 80
          },
          SidebarPill
        )
      );
      ctx.slots.inject("conversation.input.dock", () =>
        ctx.slots.register(
          {
            name: "conversation.input.dock",
            id: "liquid-ocean",
            order: 30,
            locale: "liquid-ocean",
            inject: (sessionId) => modelFace(sessionId)
          },
          MissionBar
        )
      );
      ctx.slots.inject("conversation.session.header.actions", () =>
        ctx.slots.register(
          {
            name: "conversation.session.header.actions",
            id: "liquid-ocean",
            order: 190,
            inject: (sessionId) => modelFace(sessionId)
          },
          ShareLogButton
        )
      );
      ctx.slots.inject("shell.overlay", () =>
        ctx.slots.register(
          {
            name: "shell.overlay",
            id: "liquid-ocean",
            order: 9998
          },
          WaterBG
        )
      );

      return () => {
        if (hcDispose) hcDispose();
        if (composerObserver) composerObserver.disconnect();
        if (typeof window !== "undefined") {
          if (window.__lsToggle === toggle) delete window.__lsToggle;
          if (window.__lsSetGlass === setGlass) delete window.__lsSetGlass;
          if (window.__lsToggleMotion === toggleMotion) delete window.__lsToggleMotion;
          if (window.__lsToggleContrast === toggleContrast) delete window.__lsToggleContrast;
        }
      };
    }

    exports.apply = apply;
    exports.inject = ["slots", "theme", "locale"];
    return module.exports;
  }
});
