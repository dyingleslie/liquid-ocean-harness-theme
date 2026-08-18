#!/usr/bin/env node
/**
 * package-release.mjs —— 生成可验证的 Release 产物（本地执行，不推送、不发布）。
 *
 * 产物（dist/）：
 *   - liquid-ocean-harness-theme-<ver>-src.tar.gz        源码压缩包
 *   - liquid-ocean-extension-<ver>.zip                   浏览器扩展发布包
 *   - dsh-skin-liquid-ocean-<ver>.tgz                    Harness 插件包（自包含）
 *   - SHA256SUMS                                         SHA-256 校验文件
 *   - liquid-ocean-harness-theme-<ver>.spdx.json          SPDX SBOM
 *   - RELEASE_NOTES.md                                    人类可读发布说明
 *
 * 纯 Node + zlib 实现，零依赖。不做任何网络请求、不读取密钥环境变量。
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, statSync, existsSync } from "node:fs";
import { deflateSync, gzipSync } from "node:zlib";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const dist = resolve(root, "dist");
const VERSION = "0.1.0";
const REPO = "liquid-ocean-harness-theme";

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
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
function buildZip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { path, data } of files) {
    const name = Buffer.from(path, "utf8");
    const compressed = deflateSync(data, { level: 9 });
    const useRaw = compressed.length >= data.length;
    const payload = useRaw ? data : compressed;
    const method = useRaw ? 0 : 8;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(payload.length, 22);
    local.writeUInt16LE(name.length, 26);
    parts.push(local, name, payload);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(method, 10);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt32LE(payload.length, 24);
    cen.writeUInt16LE(name.length, 28);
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
function buildTarGz(files) {
  const blocks = [];
  for (const { path, data } of files) {
    const nameBuf = Buffer.from(path, "utf8");
    const header = Buffer.alloc(512);
    header.write(nameBuf.toString("ascii").slice(0, 100), 0, 100, "ascii");
    header.write("0000644\0", 100, 8, "ascii");
    header.write("0000000\0", 108, 8, "ascii");
    header.write("0000000\0", 116, 8, "ascii");
    const size = data.length.toString(8).padStart(11, "0") + "\0";
    header.write(size, 124, 12, "ascii");
    header.write("00000000000\0", 136, 12, "ascii");
    header.write("        ", 148, 8, "ascii");
    header.write("0", 156, 1, "ascii");
    let checksum = 0;
    for (let i = 0; i < 512; i++) checksum += header[i];
    header.write(checksum.toString(8).padStart(6, "0") + "\0 ", 148, 8, "ascii");
    blocks.push(header, data);
    const pad = (512 - (data.length % 512)) % 512;
    if (pad) blocks.push(Buffer.alloc(pad));
  }
  blocks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(blocks), { level: 9 });
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// 1) 构建插件与扩展
console.log("package-release: 构建插件与扩展…");
await import(resolve(here, "build-plugin.mjs"));
await import(resolve(here, "build-extension.mjs"));

// 2) 插件自包含包（复制 plugin 目录，不含 client 模板）
const pluginPkg = resolve(dist, `dsh-skin-liquid-ocean-${VERSION}.tgz`);
{
  const pdir = resolve(dist, "_plugin");
  rmSync(pdir, { recursive: true, force: true });
  mkdirSync(resolve(pdir, "client"), { recursive: true });
  for (const f of ["package.json", "index.js"]) cpSync(resolve(root, "packages/harness-plugin", f), resolve(pdir, f));
  cpSync(resolve(root, "packages/harness-plugin/client/client.js"), resolve(pdir, "client/client.js"));
  const files = [];
  const walk = (dir, base) => {
    for (const name of readdirSync(dir)) {
      const abs = join(dir, name);
      const rel = base + name;
      if (statSync(abs).isDirectory()) walk(abs, rel + "/");
      else files.push({ path: rel, data: readFileSync(abs) });
    }
  };
  walk(pdir, "package/");
  writeFileSync(pluginPkg, buildTarGz(files));
  console.log(`package-release: ${pluginPkg}`);
}

// 3) 源码压缩包
{
  const SKIP = new Set(["node_modules", "dist", ".git", ".pnpm-store"]);
  const files = [];
  const walk = (dir, base) => {
    for (const name of readdirSync(dir)) {
      if (SKIP.has(name)) continue;
      const abs = join(dir, name);
      const rel = base + name;
      if (statSync(abs).isDirectory()) walk(abs, rel + "/");
      else files.push({ path: `${REPO}-${VERSION}/${rel}`, data: readFileSync(abs) });
    }
  };
  walk(root, "");
  const srcTgz = resolve(dist, `${REPO}-${VERSION}-src.tar.gz`);
  writeFileSync(srcTgz, buildTarGz(files));
  console.log(`package-release: ${srcTgz}`);
}

// 4) SHA-256 校验文件
{
  const artifacts = [pluginPkg, resolve(dist, "liquid-ocean-extension-0.1.0.zip"), resolve(dist, `${REPO}-${VERSION}-src.tar.gz`)];
  const lines = artifacts
    .filter((f) => existsSync(f))
    .map((f) => `${sha256(readFileSync(f))}  ${basenameOf(f)}`)
    .sort();
  const sums = resolve(dist, "SHA256SUMS");
  writeFileSync(sums, lines.join("\n") + "\n");
  console.log(`package-release: ${sums}\n${lines.join("\n")}`);
}

// 5) SPDX SBOM（描述本仓库的组件与文件清单；无第三方运行依赖）
{
  const spdx = {
    spdxVersion: "SPDX-2.3",
    dataLicense: "CC0-1.0",
    SPDXID: "SPDXRef-DOCUMENT",
    name: `${REPO}-${VERSION}`,
    documentNamespace: `https://github.com/liquid-ocean-harness-theme/${REPO}/SBOM-${VERSION}`,
    creationInfo: {
      created: new Date().toISOString(),
      creators: ["Tool: liquid-ocean-harness-theme/scripts/package-release.mjs"]
    },
    packages: [
      {
        name: REPO,
        SPDXID: "SPDXRef-Package-" + REPO,
        versionInfo: VERSION,
        licenseConcluded: "Apache-2.0",
        licenseDeclared: "Apache-2.0",
        downloadLocation: "NOASSERTION",
        filesAnalyzed: false,
        supplier: "NOASSERTION"
      }
    ],
    relationships: [
      { spdxElementId: "SPDXRef-DOCUMENT", relatedSpdxElement: "SPDXRef-Package-" + REPO, relationshipType: "DESCRIBES" }
    ]
  };
  const sbom = resolve(dist, `${REPO}-${VERSION}.spdx.json`);
  writeFileSync(sbom, JSON.stringify(spdx, null, 2) + "\n");
  console.log(`package-release: ${sbom}`);
}

// 6) Release Notes
{
  const notes = `# ${REPO} v${VERSION}

## 摘要
Liquid Ocean / 液态深海 —— DeepSeek Harness 浅色液态玻璃主题（核心 + 适配器架构）。

## 产物
- 源码压缩包: ${REPO}-${VERSION}-src.tar.gz
- Harness 插件包: dsh-skin-liquid-ocean-${VERSION}.tgz（官方插件机制，自包含）
- 浏览器扩展发布包: liquid-ocean-extension-${VERSION}.zip（Manifest V3，按站授权）
- 校验文件: SHA256SUMS
- SBOM: ${REPO}-${VERSION}.spdx.json（SPDX 2.3）

## 最低兼容
- DeepSeek Harness: >= 0.1.0-rc.6（web profile 插件机制）
- 浏览器扩展: Chrome / Edge / 其它 Chromium >= 105

## 变更
- 新增：Liquid Ocean 浅色液态玻璃主题（玻璃浓度 4 档 / 动态效果开关 / 高对比度）
- 新增：玻璃仪表胶囊、状态映射、浅色 9:16 分享卡
- 新增：Manifest V3 浏览器扩展（零数据、零遥测、按站授权）
- 文档：安装 / 卸载 / 兼容矩阵 / 安全模型 / 校验流程

## 安全
- 本主题不收集数据、不发遥测、无远程资源。详见 PRIVACY.md 与 SECURITY.md。
- 安装前请用 verify-release 校验 SHA-256（见 docs/verify-release.md）。
`;
  writeFileSync(resolve(dist, "RELEASE_NOTES.md"), notes);
  console.log("package-release: dist/RELEASE_NOTES.md");
}

function basenameOf(p) {
  return p.split("/").pop();
}

console.log("package-release: 完成（仅生成本地产物，未推送、未发布）");
