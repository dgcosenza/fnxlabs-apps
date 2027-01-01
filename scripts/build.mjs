#!/usr/bin/env node
/* Build script for fnxlabs-apps:
 *   1. Bundles and minifies src/index.ts -> dist/index.js & dist/index.min.js
 *   2. Copies and minifies public/ -> dist-public/ (JS & CSS via esbuild)
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist");
const DIST_PUBLIC_DIR = path.join(ROOT, "dist-public");
const ESBUILD = path.join(ROOT, "node_modules", ".bin", "esbuild");

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function minifyHtmlSafe(html) {
  // Preserve <pre>, <code>, and <textarea> blocks verbatim while trimming comments and inter-tag whitespace
  const preserved = [];
  const masked = html.replace(/<(pre|code|textarea)\b[\s\S]*?<\/\1>/gi, (match) => {
    const idx = preserved.push(match) - 1;
    return `__FNX_PRESERVE_${idx}__`;
  });
  let stripped = masked;
  for (;;) {
    const next = stripped.replace(/<!--[\s\S]*?-->/g, "");
    if (next === stripped) break;
    stripped = next;
  }
  const compact = stripped
    .replace(/>\s+</g, "><")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n\s*/g, "\n")
    .trim();
  return compact.replace(/__FNX_PRESERVE_(\d+)__/g, (_m, i) => preserved[Number(i)] ?? "");
}

fs.mkdirSync(DIST_DIR, { recursive: true });
fs.rmSync(DIST_PUBLIC_DIR, { recursive: true, force: true });
fs.mkdirSync(DIST_PUBLIC_DIR, { recursive: true });

// 1. Bundle Worker entrypoint (non-minified + minified)
execFileSync(
  ESBUILD,
  [
    path.join(ROOT, "src", "index.ts"),
    "--bundle",
    "--format=esm",
    "--target=es2022",
    "--sourcemap",
    "--external:cloudflare:sockets",
    "--outfile=" + path.join(DIST_DIR, "index.js")
  ],
  { stdio: "inherit" }
);

execFileSync(
  ESBUILD,
  [
    path.join(ROOT, "src", "index.ts"),
    "--bundle",
    "--format=esm",
    "--target=es2022",
    "--minify",
    "--external:cloudflare:sockets",
    "--outfile=" + path.join(DIST_DIR, "index.min.js")
  ],
  { stdio: "inherit" }
);

// 2. Build dist-public/
const files = walkFiles(PUBLIC_DIR);
for (const srcFile of files) {
  const rel = path.relative(PUBLIC_DIR, srcFile);
  const dstFile = path.join(DIST_PUBLIC_DIR, rel);
  fs.mkdirSync(path.dirname(dstFile), { recursive: true });
  const ext = path.extname(srcFile).toLowerCase();

  if (ext === ".js") {
    execFileSync(ESBUILD, [srcFile, "--minify", "--target=es2020", "--outfile=" + dstFile], {
      stdio: "inherit"
    });
  } else if (ext === ".css") {
    execFileSync(ESBUILD, [srcFile, "--minify", "--outfile=" + dstFile], {
      stdio: "inherit"
    });
  } else if (ext === ".html") {
    const raw = fs.readFileSync(srcFile, "utf8");
    fs.writeFileSync(dstFile, minifyHtmlSafe(raw), "utf8");
  } else {
    fs.copyFileSync(srcFile, dstFile);
  }
}

const workerSize = fs.statSync(path.join(DIST_DIR, "index.min.js")).size;
console.log(
  "Built dist/index.min.js (" +
    String(workerSize) +
    " bytes) and " +
    String(files.length) +
    " static assets in dist-public/."
);
