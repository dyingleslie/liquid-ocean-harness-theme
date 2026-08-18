#!/usr/bin/env node
/**
 * gen-icons.mjs —— 生成浏览器扩展图标（16/48/128）。
 *
 * 原创抽象图标：浅海渐变底 + 澄澈蓝“水滴”圆点，无任何受保护素材。
 * 纯 Node + zlib 实现，零依赖，无网络。
 */
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, "../packages/browser-extension/icons");
mkdirSync(outDir, { recursive: true });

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

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePNG(size) {
  const rows = [];
  const stride = size * 4 + 1;
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(stride);
    row[0] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const r = Math.sqrt(dx * dx + dy * dy);
      const off = 1 + x * 4;
      // 圆角方形底：浅海渐变
      const corner = Math.max(Math.abs(dx) - 0.36, Math.abs(dy) - 0.36, 0) / 0.14;
      const alpha = r <= 0.5 ? 255 : 0;
      const cornerAlpha = corner > 1 ? 0 : alpha * Math.max(0, 1 - corner * corner);
      // 从冰川蓝到海盐绿的渐变 + 中央水滴
      const t = dy + 0.5;
      let R = Math.round(222 - 30 * t);
      let G = Math.round(239 - 8 * t);
      let B = Math.round(253 - 21 * t);
      const drop = Math.sqrt((dx - 0.14) ** 2 + (dy - 0.05) ** 2);
      if (drop < 0.2) {
        // 澄澈蓝水滴
        const d2 = drop / 0.2;
        R = Math.round(0 + (R - 0) * d2);
        G = Math.round(122 + (G - 122) * d2);
        B = Math.round(255 + (B - 255) * d2);
      }
      // 高光
      const gl = Math.sqrt((dx - 0.26) ** 2 + (dy + 0.18) ** 2);
      if (gl < 0.1) {
        const g2 = 1 - gl / 0.1;
        R = Math.min(255, Math.round(R + 60 * g2));
        G = Math.min(255, Math.round(G + 60 * g2));
        B = Math.min(255, Math.round(B + 60 * g2));
      }
      row[off] = R;
      row[off + 1] = G;
      row[off + 2] = B;
      row[off + 3] = Math.round(cornerAlpha);
    }
    rows.push(row);
  }
  const raw = Buffer.concat(rows);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

for (const size of [16, 48, 128]) {
  const file = resolve(outDir, `icon${size}.png`);
  writeFileSync(file, encodePNG(size));
  console.log(`gen-icons: ${file}`);
}
