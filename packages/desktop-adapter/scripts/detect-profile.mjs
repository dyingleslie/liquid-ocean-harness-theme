#!/usr/bin/env node
/**
 * detect-profile.mjs —— 只读探测候选 DSH profile 位置（桌面端安装辅助）。
 *
 * 安全边界：只读文件系统与常见环境变量（DSH_HOME），不读取任何密钥类变量
 * （API Key / Token / 凭据），不修改任何文件，不执行远程代码。
 */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, join } from "node:path";

const candidates = [];

const dshHome = process.env.DSH_HOME;
if (dshHome) candidates.push(join(dshHome, "profiles/web"));

const home = homedir();
candidates.push(
  join(home, ".dsh/profiles/web"),
  join(home, "Library/Application Support/deepseek-harness/.dsh/profiles/web"),
  join(home, "Library/Application Support/dsh/.dsh/profiles/web"),
  "/Applications/deepseek-harness/.dsh/profiles/web"
);

const found = [];
for (const dir of candidates) {
  try {
    if (existsSync(join(dir, "package.json"))) {
      const hasProfile = readdirSync(dir).some((n) => n === "cordis.patch.yml");
      found.push({ dir, hasPatch: hasProfile });
    }
  } catch {
    /* 无权限读取则跳过 */
  }
}

if (found.length === 0) {
  console.log("未找到候选 DSH profile。请手动确认桌面客户端的 DSH_HOME 后重试。");
  process.exit(0);
}
console.log("候选 DSH profile（仅供参考，安装前请自行确认）：");
for (const f of found) {
  console.log(`  - ${f.dir}${f.hasPatch ? "" : " （缺少 cordis.patch.yml，可能不是 web profile）"}`);
}
