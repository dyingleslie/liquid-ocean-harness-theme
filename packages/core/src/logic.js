/**
 * Liquid Ocean / 液态深海 —— 共享纯逻辑（无 DOM、无平台依赖，可单测）。
 *
 * 由 packages/harness-plugin 内联进客户端 bundle；packages/browser-extension
 * 不使用本文件（扩展只做视觉层，不读取会话数据）。
 */

/** 紧凑数字：517 / 12.3K / 1.2M。 */
export function fmtTokens(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const v = Number(n);
  const scaled = (x) => (x >= 100 ? String(Math.round(x)) : String(Math.round(x * 10) / 10));
  if (v < 1e3) return String(v);
  if (v < 1e6) return `${scaled(v / 1e3)}K`;
  return `${scaled(v / 1e6)}M`;
}

/** 紧凑时长：45.2s / 2m42s。 */
export function fmtDuration(ms) {
  if (ms === null || ms === undefined || Number.isNaN(ms) || ms <= 0) return "—";
  const s = ms / 1e3;
  if (s < 60) return `${Math.round(s * 10) / 10}s`;
  const whole = Math.round(s);
  return `${Math.floor(whole / 60)}m${whole % 60}s`;
}

/** 金额（USD，4 位小数）。 */
export function fmtMoney(usd) {
  if (usd === null || usd === undefined || Number.isNaN(usd) || usd <= 0) return "—";
  return `$${usd.toFixed(4)}`;
}

/** 计费输入 token = 未命中 + 缓存读 + 缓存写。 */
export function billedInput(usage) {
  if (!usage) return 0;
  return (usage.uncachedInputTokens || 0) + (usage.cacheReadTokens || 0) + (usage.cacheWriteTokens || 0);
}

/** 缓存命中率（0–100 整数百分比），无输入计费时返回 null。 */
export function cachePercent(usage) {
  const denom = billedInput(usage);
  if (!usage || denom === 0) return null;
  return Math.round(((usage.cacheReadTokens || 0) / denom) * 100);
}

/** 总 token = 计费输入 + 输出。 */
export function totalTokens(usage) {
  if (!usage) return 0;
  return billedInput(usage) + (usage.outputTokens || 0);
}

/** DeepSeek 官方公开价格（USD / 1M tokens）；仅用于估算，未知模型返回 null。 */
const PRICING = [
  { match: /deepseek-reasoner/i, input: 0.55, cacheHit: 0.14, output: 2.19 },
  { match: /deepseek-chat/i, input: 0.27, cacheHit: 0.07, output: 1.1 }
];

/** 按模型与用量估算费用（USD）；未知模型或无用量的会话返回 null。 */
export function estimateCost(model, usage) {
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
export function deriveStats(snapshot) {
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
export function lastTextOf(nodes, kind, blocksOf) {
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
export function missionStatus(snapshot) {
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
export function modelOf(snapshot) {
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

export default {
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
