#!/usr/bin/env node
/**
 * build-extension.mjs —— 组装浏览器扩展发布包。
 *
 * 1. 从 packages/core 生成：
 *      - src/tokens.css（由 tokens.js 单一数据源生成 CSS 自定义属性）
 *      - src/skin.css（直接复制共享样式层）
 * 2. 校验 manifest.json 的权限边界（静态断言）。
 * 3. 打包为 zip（仅含扩展文件，无源外文件）。
 *
 * 纯 Node 实现，零依赖；产物无任何网络资源引用。
 */
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, statSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const coreSrc = resolve(root, "packages/core/src");
const extDir = resolve(root, "packages/browser-extension");
const srcDir = resolve(extDir, "src");
const distDir = resolve(root, "dist");
const pkgDir = resolve(distDir, "liquid-ocean-extension-0.1.0");

// ── 1. tokens.css（从 tokens.js 单一数据源生成） ──
const tokens = await import(resolve(coreSrc, "tokens.js"));
function cssLines(prefix, obj) {
  return Object.entries(obj)
    .map(([name, value]) => `${prefix}  ${name}: ${value};`)
    .join("\n");
}
const tokensCss = `/* 由 scripts/build-extension.mjs 从 packages/core/src/tokens.js 生成 */\n:root {\n${cssLines("", tokens.THEME_TOKENS)}\n}\nbody[data-ls-skin="liquid-ocean"][data-ls-contrast="high"] {\n${cssLines("", tokens.HIGH_CONTRAST_TOKENS)}\n}\n`;
writeFileSync(resolve(srcDir, "tokens.css"), tokensCss);

// ── 2. skin.css（共享样式层原样复制） ──
cpSync(resolve(coreSrc, "skin.css"), resolve(srcDir, "skin.css"));

// ── 3. 权限边界校验（静态断言，CI 也执行） ──
const manifest = JSON.parse(readFileSync(resolve(extDir, "manifest.json"), "utf8"));
const perms = manifest.permissions || [];
const optional = manifest.optional_host_permissions || [];
const violations = [];
if (manifest.host_permissions) violations.push("manifest 声明了静态 host_permissions（不允许）");
for (const p of perms) {
  if (["tabs", "webRequest", "cookies", "downloads", "clipboardRead", "history", "notifications"].includes(p)) {
    violations.push(`不必要的权限: ${p}`);
  }
}
if (perms.includes("scripting") === false) violations.push("缺少 scripting 权限（按站注入必需）");
if (!Array.isArray(optional)) violations.push("缺少 optional_host_permissions 数组");
if (violations.length) {
  throw new Error("build-extension: 权限边界校验失败:\n  - " + violations.join("\n  - "));
}
console.log("build-extension: 权限边界校验通过");

// ── 4. 打包 zip ──
rmSync(pkgDir, { recursive: true, force: true });
mkdirSync(pkgDir, { recursive: true });
for (const f of ["manifest.json"]) cpSync(resolve(extDir, f), resolve(pkgDir, f));
for (const f of ["tokens.css", "skin.css", "content.js", "background.js", "popup.html", "popup.js"]) {
  cpSync(resolve(srcDir, f), resolve(pkgDir, "src", f));
}
mkdirSync(resolve(pkgDir, "icons"), { recursive: true });
for (const size of [16, 48, 128]) {
  cpSync(resolve(extDir, "icons", `icon${size}.png`), resolve(pkgDir, "icons", `icon${size}.png`));
}

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

/** 极简 zip 写入器（store + deflate 混合，无外部依赖）。 */
function buildZip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { path, data } of files) {
    const name = Buffer.from(path, "utf8");
    const compressed = deflateRawSync(data);
    const useRaw = compressed.length >= data.length;
    const payload = useRaw ? data : compressed;
    const method = useRaw ? 0 : 8;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(payload.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, name, payload);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(method, 10);
    cen.writeUInt16LE(0, 12);
    cen.writeUInt16LE(0, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt32LE(payload.length, 24);
    cen.writeUInt16LE(name.length, 28);
    cen.writeUInt16LE(0, 30);
    cen.writeUInt16LE(0, 32);
    cen.writeUInt16LE(0, 34);
    cen.writeUInt16LE(0, 36);
    cen.writeUInt32LE(0, 38);
    cen.writeUInt32LE(offset, 42);
    central.push(cen, name);
    offset += local.length + name.length + payload.length;
  }
  const centralSize = central.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...central, end]);
}

const zipFiles = [];
function collect(dir, base) {
  for (const name of readdirSync(dir)) {
    const abs = resolve(dir, name);
    const rel = base + name;
    const st = statSync(abs);
    if (st.isDirectory()) collect(abs, rel + "/");
    else zipFiles.push({ path: rel, data: readFileSync(abs) });
  }
}
collect(pkgDir, "");
const zipPath = resolve(distDir, "liquid-ocean-extension-0.1.0.zip");
writeFileSync(zipPath, buildZip(zipFiles));
console.log(`build-extension: ${zipPath} (${zipFiles.length} 个文件, ${(buildZip(zipFiles).length / 1024).toFixed(1)} KB)`);
console.log("build-extension: 完成");
