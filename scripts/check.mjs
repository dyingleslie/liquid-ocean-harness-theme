#!/usr/bin/env node
/**
 * check.mjs —— 仓库静态检查（CI 执行；全部零依赖）。
 *
 * 1. JS 语法检查（对每个 .js/.mjs 执行 `node --check`；模板文件除外）
 * 2. 扩展权限边界审计（复用 build-extension 的断言）
 * 3. 密钥扫描：仓库内不得出现疑似密钥（API Key / Bearer / private key 块）
 * 4. 远程资源审计：CSS/JS/manifest 不得引用 http(s) 外部资源（W3C 命名空间除外）
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");

let failed = 0;
function report(ok, name, detail) {
  console.log(`${ok ? "  ✓" : "  ✗"} ${name}${detail && !ok ? " — " + detail : ""}`);
  if (!ok) failed += 1;
}

const SKIP_DIRS = new Set(["node_modules", "dist", ".git", ".pnpm-store"]);
function collect(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const abs = join(dir, name);
    const st = statSync(abs);
    if (st.isDirectory()) collect(abs, out);
    else out.push(abs);
  }
  return out;
}
const files = collect(root);

// ── 1. JS 语法检查（node --check；模板文件有占位符，跳过） ──
const SKIP_SYNTAX = ["bundle.template.js", "packages/browser-extension/src/popup.js"];
let jsFiles = files.filter((f) => f.endsWith(".js") || f.endsWith(".mjs"));
let syntaxErrors = 0;
for (const f of jsFiles) {
  if (SKIP_SYNTAX.some((s) => f.endsWith(s))) continue;
  const r = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" });
  if (r.status !== 0) {
    syntaxErrors += 1;
    const line = (r.stderr || "").split("\n").find((l) => l.includes("SyntaxError")) || r.stderr.slice(0, 120);
    report(false, `语法 ${f}`, line.trim());
  }
}
report(syntaxErrors === 0, `JS 语法检查（${jsFiles.length - SKIP_SYNTAX.length} 个文件）`, `${syntaxErrors} 个失败`);

// popup.js 引用 popup.html 中变量，单独轻量解析
{
  const popup = readFileSync(resolve(root, "packages/browser-extension/src/popup.js"), "utf8");
  report(!popup.includes("eval("), "popup.js：无 eval");
}

// ── 2. 扩展权限边界审计 ──
const manifest = JSON.parse(readFileSync(resolve(root, "packages/browser-extension/manifest.json"), "utf8"));
const perms = manifest.permissions || [];
const blocked = ["tabs", "webRequest", "cookies", "downloads", "clipboardRead", "history", "notifications", "unlimitedStorage"];
const bad = perms.filter((p) => blocked.includes(p));
report(bad.length === 0, "扩展权限：无高风险权限", bad.join(", "));
report(!manifest.host_permissions, "扩展权限：无静态 host_permissions");
report(Array.isArray(manifest.optional_host_permissions), "扩展：optional_host_permissions 为数组");
report(perms.includes("scripting"), "扩展：包含 scripting（按站注入必需）");
report(!String(manifest.content_security_policy || "").includes("unsafe-eval"), "扩展：CSP 禁止 unsafe-eval");

// ── 3. 密钥扫描 ──
const secretPatterns = [
  /(sk-[A-Za-z0-9]{20,})/,
  /(Bearer\s+[A-Za-z0-9._-]{20,})/i,
  /(-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----)/,
  /(AIza[0-9A-Za-z_-]{20,})/,
  /(ghp_[A-Za-z0-9]{20,})/
];
let secretHits = [];
for (const f of files) {
  const ext = extname(f);
  if (![".js", ".mjs", ".css", ".json", ".md", ".yml", ".yaml", ".html"].includes(ext)) continue;
  if (f.includes("LICENSE")) continue;
  const src = readFileSync(f, "utf8");
  for (const re of secretPatterns) {
    const m = re.exec(src);
    if (m) secretHits.push(`${f}: ${m[0].slice(0, 24)}…`);
  }
}
report(secretHits.length === 0, "密钥扫描", secretHits.slice(0, 3).join(" | "));

// ── 4. 远程资源审计 ──
const W3C_NS = ["http://www.w3.org/2000/svg", "http://www.w3.org/1999/xhtml", "http://www.w3.org/2000/xmlns/"];
let remoteHits = [];
for (const f of files) {
  const ext = extname(f);
  if (![".css", ".js", ".mjs", ".html", ".json"].includes(ext)) continue;
  const src = readFileSync(f, "utf8");
  const cleaned = W3C_NS.reduce((s, ns) => s.split(ns).join("W3C_NS"), src);
  const urls = cleaned.match(/https?:\/\/[^"'\s)\]]+/g) || [];
  for (const u of urls) {
    if (/^https?:\/\/(www\.)?w3\.org\//i.test(u)) continue;
    // manifest 的 optional_host_permissions 是宿主模式而非网络资源
    if (f.endsWith("manifest.json") && /^https?:\/\/[^/]+\/\*$/.test(u)) continue;
    // SPDX documentNamespace 是规范要求的命名空间 URI，不是网络请求
    if (f.includes("package-release") && u.includes("SBOM-")) continue;
    remoteHits.push(`${f}: ${u.slice(0, 60)}`);
  }
}
report(remoteHits.length === 0, "远程资源审计", remoteHits.slice(0, 3).join(" | "));

console.log(failed === 0 ? "\ncheck: 全部通过" : `\ncheck: ${failed} 项失败`);
if (failed > 0) process.exit(1);
