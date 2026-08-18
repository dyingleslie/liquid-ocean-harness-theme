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
    /*__LS_LOGIC__*/

    // ═══════════════════════════════════════════════════════════
    // 共享令牌（构建时注入，来自 packages/core/src/tokens.js）
    // ═══════════════════════════════════════════════════════════
    const SKIN_META = /*__LS_META__*/;
    const THEME_ID = "liquid-ocean";
    const THEME_TOKENS = /*__LS_TOKENS__*/;
    const GLASS_LEVELS = /*__LS_GLASS__*/;
    const DEFAULT_GLASS = "balanced";
    const HIGH_CONTRAST_TOKENS = /*__LS_HC__*/;

    // ═══════════════════════════════════════════════════════════
    // 共享皮肤 CSS（构建时注入，来自 packages/core/src/skin.css）
    // ═══════════════════════════════════════════════════════════
    const SKIN_CSS = /*__LS_CSS__*/;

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
