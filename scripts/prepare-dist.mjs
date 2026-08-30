#!/usr/bin/env node
/**
 * 把可公开的静态资源拷到 dist/，避免把 tests、package.json、Worker 源码发布到 CDN。
 */
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, "dist");

if (!existsSync(join(root, "index.html")) || !existsSync(join(root, "assets"))) {
  console.error("prepare-dist: 缺少 index.html 或 assets/");
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, "index.html"), join(dist, "index.html"));
cpSync(join(root, "assets"), join(dist, "assets"), { recursive: true });

writeFileSync(
  join(dist, "_headers"),
  [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  X-Frame-Options: SAMEORIGIN",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
    "",
    "/assets/*",
    "  Cache-Control: public, max-age=3600",
    ""
  ].join("\n")
);

writeFileSync(join(dist, ".assetsignore"), [".DS_Store", "*.map"].join("\n") + "\n");

console.log("prepare-dist: wrote", dist);
