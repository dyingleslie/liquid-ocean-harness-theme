/**
 * Liquid Ocean / 液态深海 —— 共享设计令牌（单一数据源）。
 *
 * 本文件是 token 的唯一权威来源：
 *   - packages/harness-plugin 通过构建脚本把 THEME_TOKENS 内联进客户端 bundle，
 *     用官方 ctx.theme.register() 注册为浅色主题；
 *   - packages/browser-extension 通过构建脚本从同一对象生成 tokens.css，
 *     由内容脚本以 CSS 自定义属性方式应用（插件体系之外的最小视觉层）。
 *
 * 颜色体系（浅色模式）：
 *   珍珠白 #F8FAFC · 冰川蓝 #DDEFFD · 浅海蓝 #BFE6F5 · 柔和海盐绿 #C9F2E8
 *   主文字 深海墨蓝 #102A43 · 次级 #61758A · 澄澈蓝 #007AFF · 水波青 #12B8A6 · 珊瑚红 #FF5A5F
 */

/** Harness 主题注册 id（ctx.theme.register 的 id；插件与扩展共用同一标识）。 */
export const THEME_ID = "liquid-ocean";

/** 皮肤命名与元信息。 */
export const SKIN_META = {
  id: THEME_ID,
  name: "Liquid Ocean",
  nameZh: "液态深海",
  slogan: "让 Agent 像水一样工作",
  brand: "DeepSeek Harness × Liquid Ocean",
  description:
    "浅色、流动、未来感强的 Liquid Glass 工作台：像一块浮在浅海之上的透明玻璃。正文与代码保持雾蓝实体面。",
  version: "0.1.0",
  minDshVersion: "0.1.0-rc.6"
};

/** 玻璃浓度档位（clear 清透 / balanced 平衡 / tinted 染色 / focus 专注）。 */
export const GLASS_LEVELS = [
  {
    id: "clear",
    labelZh: "清透",
    labelEn: "Clear",
    vars: {
      "--ls-glass-fill": "rgba(255,255,255,0.46)",
      "--ls-glass-blur": "18px",
      "--ls-glass-saturate": "1.25",
      "--ls-glass-edge": "rgba(255,255,255,0.8)",
      "--ls-glass-edge2": "rgba(191,230,245,0.35)",
      "--ls-glass-shadow": "0 8px 24px rgba(16,42,67,0.06)"
    }
  },
  {
    id: "balanced",
    labelZh: "平衡",
    labelEn: "Balanced",
    vars: {
      "--ls-glass-fill": "rgba(255,255,255,0.62)",
      "--ls-glass-blur": "22px",
      "--ls-glass-saturate": "1.3",
      "--ls-glass-edge": "rgba(255,255,255,0.85)",
      "--ls-glass-edge2": "rgba(191,230,245,0.5)",
      "--ls-glass-shadow": "0 10px 28px rgba(16,42,67,0.07)"
    }
  },
  {
    id: "tinted",
    labelZh: "染色",
    labelEn: "Tinted",
    vars: {
      "--ls-glass-fill": "rgba(191,230,245,0.5)",
      "--ls-glass-blur": "22px",
      "--ls-glass-saturate": "1.35",
      "--ls-glass-edge": "rgba(221,239,253,0.9)",
      "--ls-glass-edge2": "rgba(201,242,232,0.6)",
      "--ls-glass-shadow": "0 10px 30px rgba(0,122,255,0.10)"
    }
  },
  {
    id: "focus",
    labelZh: "专注",
    labelEn: "Focus",
    vars: {
      "--ls-glass-fill": "rgba(248,250,252,0.94)",
      "--ls-glass-blur": "6px",
      "--ls-glass-saturate": "1.05",
      "--ls-glass-edge": "rgba(255,255,255,0.95)",
      "--ls-glass-edge2": "rgba(16,42,67,0.06)",
      "--ls-glass-shadow": "0 4px 14px rgba(16,42,67,0.04)"
    }
  }
];

/** 默认玻璃浓度。 */
export const DEFAULT_GLASS = "balanced";

/** Harness 主题 token 覆盖（--dsw-alias-* / --dsw-specific-* / shiki / 字体）。 */
export const THEME_TOKENS = {
  // ── 背景：珍珠白基调，正文/代码用雾蓝实体面 ──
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
  // ── 边框：极细、低对比的白色与浅蓝折射边 ──
  "--dsw-alias-border-inverted": "rgba(0,122,255,0.2)",
  "--dsw-alias-border-inverted2": "rgba(0,122,255,0.12)",
  "--dsw-alias-border-l1": "rgba(16,42,67,0.07)",
  "--dsw-alias-border-l2": "rgba(16,42,67,0.12)",
  "--dsw-alias-border-l2-darkmode-thin": "rgba(16,42,67,0.1)",
  "--dsw-alias-border-l3": "rgba(16,42,67,0.16)",
  "--dsw-alias-border-l4": "rgba(16,42,67,0.22)",
  // ── 品牌：澄澈蓝 ──
  "--dsw-alias-brand-primary": "#007AFF",
  "--dsw-alias-brand-primary-invert": "#FFFFFF",
  "--dsw-alias-brand-primary-new-colorprimary-new-color": "#007AFF",
  "--dsw-alias-brand-text": "#007AFF",
  // ── 按钮 ──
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
  // ── 交互 ──
  "--dsw-alias-interactive-bg-active": "rgba(0,122,255,0.12)",
  "--dsw-alias-interactive-bg-hover": "rgba(16,42,67,0.05)",
  "--dsw-alias-interactive-bg-hover-accent": "rgba(0,122,255,0.1)",
  "--dsw-alias-interactive-bg-hover-danger": "rgba(255,90,95,0.1)",
  "--dsw-alias-interactive-bg-hover-solid": "rgba(0,122,255,0.12)",
  // ── 文字 ──
  "--dsw-alias-label-caption": "#8FA5B8",
  "--dsw-alias-label-dimmed": "rgba(97,117,138,0.55)",
  "--dsw-alias-label-primary": "#102A43",
  "--dsw-alias-label-primary-bluish": "#16304B",
  "--dsw-alias-label-primary-dimmed": "rgba(16,42,67,0.82)",
  "--dsw-alias-label-primary-foreground": "#102A43",
  "--dsw-alias-label-primary-inverted": "#FFFFFF",
  "--dsw-alias-label-secondary": "#61758A",
  "--dsw-alias-label-tertiary": "#7A8FA3",
  // ── Markdown / 代码：雾蓝实体面，绝不用透明代码背景 ──
  "--dsw-alias-markdown-citation": "#1E6FD9",
  "--dsw-alias-markdown-code-block": "#EDF3F9",
  "--dsw-alias-markdown-code-block-banner": "#E2EDF7",
  "--dsw-alias-markdown-code-segment-selected": "rgba(0,122,255,0.12)",
  "--dsw-alias-markdown-code-segment-unselected": "transparent",
  "--dsw-alias-markdown-inline-code": "#0B6BCB",
  "--dsw-alias-markdown-placeholder": "#9AAFC2",
  "--dsw-alias-markdown-tag": "#12B8A6",
  // ── 滚动条 ──
  "--dsw-alias-scrollbar-bg-l1": "rgba(16,42,67,0.12)",
  "--dsw-alias-scrollbar-bg-l2": "rgba(16,42,67,0.18)",
  "--dsw-alias-scrollbar-hover-l1": "rgba(16,42,67,0.2)",
  "--dsw-alias-scrollbar-hover-l2": "rgba(16,42,67,0.28)",
  // ── 状态 ──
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
  // ── 浮层 ──
  "--dsw-alias-toast-bg": "rgba(255,255,255,0.88)",
  "--dsw-alias-tooltip-bg": "rgba(16,42,67,0.92)",
  // ── specific ──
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
  // ── shiki 语法高亮（浅色高对比）──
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
  // ── 字体（本地系统回退，无远程字体）──
  "--dsw-font-family":
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Source Han Sans SC', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif",
  "--ds-font-family-code":
    "'JetBrains Mono', 'SF Mono', 'Fira Code', Consolas, 'Liberation Mono', Menlo, Courier, 'PingFang SC', 'Microsoft YaHei'"
};

/** 高对比度模式对文字/边框/玻璃的额外覆盖（应用在 data-ls-contrast="high"）。 */
export const HIGH_CONTRAST_TOKENS = {
  "--dsw-alias-label-primary": "#0B1F33",
  "--dsw-alias-label-secondary": "#4C6075",
  "--dsw-alias-label-tertiary": "#5E7388",
  "--dsw-alias-label-caption": "#6E8397",
  "--dsw-alias-border-l1": "rgba(16,42,67,0.14)",
  "--dsw-alias-border-l2": "rgba(16,42,67,0.24)",
  "--dsw-alias-border-l3": "rgba(16,42,67,0.3)",
  "--dsw-alias-markdown-code-block": "#E7EFF7"
};

export default {
  THEME_ID,
  SKIN_META,
  GLASS_LEVELS,
  DEFAULT_GLASS,
  THEME_TOKENS,
  HIGH_CONTRAST_TOKENS
};
