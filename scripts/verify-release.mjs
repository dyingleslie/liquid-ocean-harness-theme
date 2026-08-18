#!/usr/bin/env node
/**
 * verify-release.mjs —— 校验 Release 产物完整性（SHA-256）。
 *
 * 用法：
 *   node scripts/verify-release.mjs            # 校验 dist/ 当前产物
 *   node scripts/verify-release.mjs <dir>      # 校验指定产物目录
 *
 * 跨平台：任何装有 Node 的机器均可运行。CI 与本地发布前必须执行。
 * 输出每个文件的 SHA-256 并与 SHA256SUMS 比对；不一致则以非零码退出。
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2] ? resolve(process.argv[2]) : resolve(here, "../dist");

if (!existsSync(resolve(dir, "SHA256SUMS"))) {
  console.error(`verify-release: ${dir}/SHA256SUMS 不存在`);
  process.exit(1);
}

const sums = readFileSync(resolve(dir, "SHA256SUMS"), "utf8")
  .split("\n")
  .map((l) => l.trim())
  .filter(Boolean)
  .map((l) => {
    const m = l.match(/^([0-9a-f]{64})\s+(.+)$/);
    return m ? { hash: m[1], file: m[2] } : null;
  })
  .filter(Boolean);

let failed = 0;
for (const { hash, file } of sums) {
  const path = resolve(dir, file);
  if (!existsSync(path)) {
    console.error(`  ✗ 缺少文件 ${file}`);
    failed += 1;
    continue;
  }
  const actual = createHash("sha256").update(readFileSync(path)).digest("hex");
  if (actual === hash) {
    console.log(`  ✓ ${file}  ${actual.slice(0, 16)}…`);
  } else {
    console.error(`  ✗ ${file} 校验失败\n    期望 ${hash}\n    实际 ${actual}`);
    failed += 1;
  }
}

if (failed === 0) {
  console.log(`\nverify-release: ${sums.length} 个产物校验通过。`);
} else {
  console.error(`\nverify-release: ${failed} 个产物校验失败。`);
  process.exit(1);
}
