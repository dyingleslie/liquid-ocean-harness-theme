#!/usr/bin/env node
/**
 * test.mjs —— 单元测试（零依赖）。
 *
 * 覆盖 packages/core/src/logic.js 的纯逻辑：格式化、缓存命中、费用估算、
 * 统计折叠、状态映射、模型提取。
 */
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const require = createRequire(import.meta.url);

const logic = await import(resolve(root, "packages/core/src/logic.js"));
const tokens = await import(resolve(root, "packages/core/src/tokens.js"));

let passed = 0;
let failed = 0;
function assert(cond, name, detail) {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${name} ${detail ? "— " + detail : ""}`);
  }
}
function eq(a, b, name) {
  assert(a === b, name, `期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}`);
}

console.log("fmtTokens");
eq(logic.fmtTokens(517), "517", "517 → 517");
eq(logic.fmtTokens(12250), "12.3K", "12250 → 12.3K");
eq(logic.fmtTokens(1200000), "1.2M", "1200000 → 1.2M");
eq(logic.fmtTokens(NaN), "—", "NaN → —");

console.log("fmtDuration");
eq(logic.fmtDuration(45000), "45s", "45000ms → 45s");
eq(logic.fmtDuration(162000), "2m42s", "162000ms → 2m42s");
eq(logic.fmtDuration(0), "—", "0 → —");

console.log("fmtMoney");
eq(logic.fmtMoney(0.0423), "$0.0423", "0.0423 → $0.0423");
eq(logic.fmtMoney(0), "—", "0 → —");

console.log("cachePercent");
eq(
  logic.cachePercent({ uncachedInputTokens: 300, cacheReadTokens: 600, cacheWriteTokens: 100 }),
  60,
  "(300/600/100) → 60%"
);
eq(logic.cachePercent({}), null, "空 usage → null");
eq(logic.cachePercent(null), null, "null → null");

console.log("estimateCost");
eq(
  logic.estimateCost("deepseek-chat", { uncachedInputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 }),
  0.27,
  "deepseek-chat 1M input → $0.27"
);
eq(
  logic.estimateCost("deepseek-reasoner", { uncachedInputTokens: 0, cacheReadTokens: 1_000_000, cacheWriteTokens: 0, outputTokens: 0 }),
  0.14,
  "deepseek-reasoner 1M cache hit → $0.14"
);
eq(logic.estimateCost("deepseek-v4-flash", { uncachedInputTokens: 100, outputTokens: 10 }), null, "未知模型 → null");
eq(logic.estimateCost("deepseek-chat", null), null, "无 usage → null");

console.log("deriveStats（NaN 防护）");
const snapshot = {
  chat: {
    legacy: {
      nodes: [
        { kind: "assistant", turn: 1, timing: { stepStartTime: 1000, completedTime: 2500 } },
        { kind: "assistant", turn: 1, timing: { stepStartTime: null, completedTime: 3000 } },
        { kind: "tool-result", time: 5000, callTime: 4500 },
        { kind: "user" }
      ]
    }
  }
};
const stats = logic.deriveStats(snapshot);
eq(stats.turns, 1, "回合数 1");
eq(stats.steps, 2, "步骤数 2");
eq(stats.llmMs, 1500, "llm 耗时 1500ms（NaN 项被忽略）");
eq(stats.tools, 1, "工具数 1");
eq(stats.toolMs, 500, "工具耗时 500ms");

console.log("missionStatus");
eq(logic.missionStatus({ removed: true }).code, "idle", "removed → idle");
eq(logic.missionStatus({ lastAgentError: "boom", running: false }).code, "error", "错误 → error");
eq(logic.missionStatus({ running: false, pending: [{ id: "p" }] }).code, "await", "等待 → await");
eq(logic.missionStatus({ running: true, runningCalls: [{ name: "bash" }] }).code, "tool", "工具调用 → tool");
eq(logic.missionStatus({ running: true, partial: { turn: 1, step: 1, blocks: [] } }).code, "scan", "思考 → scan");
eq(logic.missionStatus({ running: true }).code, "queued", "运行中无 partial → queued");
eq(logic.missionStatus({ running: false, turnEnds: new Map([[1, 2]]) }).code, "docked", "完成 → docked");
eq(logic.missionStatus({ running: false }).code, "idle", "空闲 → idle");
eq(
  logic.missionStatus({
    running: false,
    chat: { legacy: { nodes: [{ kind: "assistant", turn: 1, interrupted: true }] } }
  }).code,
  "stopped",
  "中断节点 → stopped"
);

console.log("modelOf");
eq(
  logic.modelOf({ chat: { legacy: { nodes: [{ kind: "assistant", provenance: { provider: "deepseek", model: "deepseek-chat" } }] } } }),
  "deepseek-chat",
  "provenance.model"
);
eq(
  logic.modelOf({ chat: { legacy: { nodes: [{ kind: "assistant", requestConfig: { model: "m2" } }] } } }),
  "m2",
  "requestConfig.model 回退"
);
eq(logic.modelOf({}), "", "空快照 → ''");

console.log("tokens.js 完整性");
eq(Object.keys(tokens.THEME_TOKENS).length >= 90, true, `token 数 ${Object.keys(tokens.THEME_TOKENS).length} ≥ 90`);
eq(tokens.GLASS_LEVELS.length, 4, "玻璃浓度 4 档");
eq(tokens.SKIN_META.id, "liquid-ocean", "主题 id");

console.log(`\n结果: ${passed} 通过, ${failed} 失败`);
if (failed > 0) process.exit(1);
