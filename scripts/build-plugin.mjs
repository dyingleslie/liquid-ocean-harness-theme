#!/usr/bin/env node
/**
 * build-plugin.mjs —— 组装 dsh-skin-liquid-ocean 的客户端 bundle。
 *
 * 从 packages/core 的单一数据源生成 packages/harness-plugin/client/client.js：
 *   - logic.js      → 去掉 `export ` 关键字后内联进 factory
 *   - tokens.js     → SKIN_META / THEME_TOKENS / GLASS_LEVELS / HIGH_CONTRAST_TOKENS
 *   - skin.css      → 以 JSON 字符串内联
 *
 * 纯 Node 实现，零运行时依赖，不做任何网络请求。
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const coreSrc = resolve(root, "packages/core/src");
const pluginDir = resolve(root, "packages/harness-plugin");
const outFile = resolve(pluginDir, "client/client.js");

const logicSrc = readFileSync(resolve(coreSrc, "logic.js"), "utf8");
const tokensSrc = readFileSync(resolve(coreSrc, "tokens.js"), "utf8");
const css = readFileSync(resolve(coreSrc, "skin.css"), "utf8");
const template = readFileSync(resolve(pluginDir, "client/bundle.template.js"), "utf8");

// 1) logic：去掉 ESM 的 `export ` 关键字（保留函数体与默认导出对象）
const logicBody = logicSrc
  .split("\n")
  .map((line) => line.replace(/^export default\s+/i, "const __logicDefault = ").replace(/^export\s+/, ""))
  .join("\n");

// 2) tokens：只内联需要的具名导出（用动态 import 拿真实值，保证单一数据源）
const tokensModule = await import(resolve(coreSrc, "tokens.js"));
const metaJson = JSON.stringify(tokensModule.SKIN_META, null, 2);
const tokensJson = JSON.stringify(tokensModule.THEME_TOKENS, null, 2);
const glassJson = JSON.stringify(tokensModule.GLASS_LEVELS, null, 2);
const hcJson = JSON.stringify(tokensModule.HIGH_CONTRAST_TOKENS, null, 2);

// 3) CSS：以 JSON 字符串字面量内联（保留换行与引号）
const cssJson = JSON.stringify(css);

let bundle = template
  .replace("/*__LS_LOGIC__*/", logicBody)
  .replace("/*__LS_META__*/", metaJson)
  .replace("/*__LS_TOKENS__*/", tokensJson)
  .replace("/*__LS_GLASS__*/", glassJson)
  .replace("/*__LS_HC__*/", hcJson)
  .replace("/*__LS_CSS__*/", cssJson);

// 校验占位符已全部替换
const leftover = bundle.match(/\/\*__LS_[A-Z_]+__\*\//g);
if (leftover) throw new Error(`build-plugin: 未替换的占位符: ${leftover.join(", ")}`);

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, bundle);

console.log(`build-plugin: 已生成 ${outFile} (${(bundle.length / 1024).toFixed(1)} KB)`);
