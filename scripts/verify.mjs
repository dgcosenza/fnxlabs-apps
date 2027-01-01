#!/usr/bin/env node
/* Static policy and security verifier for FNX Labs Apps
 * Checks all files under public/ and src/ for:
 *   1. Zero em dashes (Unicode U+2014 or HTML entities)
 *   2. Zero ellipses (Unicode U+2026, HTML entities, or three-dot sequences in HTML/CSS/visible strings)
 *   3. Zero inline <script> tags and zero inline on*= event handlers in HTML
 *   4. Zero external http:// or non-self CDN URLs in <script> or <link rel="stylesheet">
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const SCAN_DIRS = ["public", "src"];
const TEXT_EXTENSIONS = new Set([
  ".html",
  ".htm",
  ".css",
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".json",
  ".jsonc",
  ".svg",
  ".txt",
  ".md"
]);

const EM_DASH_RE = new RegExp("\\u2014|&" + "mdash;|&#8212;|&#x2014;", "i");
const UNICODE_ELLIPSIS_RE = new RegExp("\\u2026|&" + "hellip;|&#8230;|&#x2026;", "i");
const THREE_DOTS_RE = /\.{3}/;
const POLICY_FORBIDDEN_PATTERNS = [
  { re: /\bgrappiolo\b|estudiograppiolo/i, msg: "forbidden Estudio Grappiolo reference detected" },
  { re: /fnxlabs-server\.net\.ar/i, msg: "retired fnxlabs-server.net.ar host detected" },
  { re: /\bignis\.fnxlabs\.net\.ar\b/i, msg: "private ignis.fnxlabs.net.ar host detected (use ignis-demo.fnxlabs.net.ar)" },
  { re: /dgcosenza\.github\.io/i, msg: "stale dgcosenza.github.io catalog URL detected (use catalog.fnxlabs.net.ar)" },
  { re: /cal\.com|calendly|discovery\s+call/i, msg: "forbidden call/scheduling reference detected" },
  { re: /polar\.sh\/dgcosenza/i, msg: "dead polar.sh/dgcosenza link detected" }
];

// Inline <script> without src attribute (excluding application/ld+json)
const SCRIPT_TAG_RE = /<script\b([^>]*)>/gi;
const INLINE_HANDLER_RE = /<[a-z][^>]*\s(on[a-z]{2,20})\s*=/gi;
const LINK_STYLESHEET_RE = /<link\b([^>]*)>/gi;
const STRING_LITERAL_RE = /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;

function walkFiles(dirPath, results) {
  if (!fs.existsSync(dirPath)) {
    return;
  }
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, results);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (TEXT_EXTENSIONS.has(ext)) {
        results.push(full);
      }
    }
  }
}

function lineNumberAt(content, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (content.charCodeAt(i) === 10) {
      line += 1;
    }
  }
  return line;
}

function getAttr(attrText, name) {
  const re = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i");
  const match = re.exec(attrText);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? "";
}

function isExternalAssetUrl(url) {
  const trimmed = (url || "").trim().toLowerCase();
  return (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("//")
  );
}

const files = [];
for (const dir of SCAN_DIRS) {
  walkFiles(path.join(ROOT, dir), files);
}

const violations = [];

for (const file of files) {
  const rel = path.relative(ROOT, file);
  const ext = path.extname(file).toLowerCase();
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split("\n");

  // 1. Zero em dashes and zero unicode/entity ellipses everywhere
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (EM_DASH_RE.test(line)) {
      violations.push(rel + ":" + String(i + 1) + ": forbidden em dash detected");
    }
    if (UNICODE_ELLIPSIS_RE.test(line)) {
      violations.push(rel + ":" + String(i + 1) + ": forbidden ellipsis entity or character detected");
    }
    for (const rule of POLICY_FORBIDDEN_PATTERNS) {
      if (rule.re.test(line)) {
        violations.push(rel + ":" + String(i + 1) + ": " + rule.msg);
      }
    }
    // Check literal three-dot sequences directly in HTML, CSS, SVG, JSON, TXT, MD
    if (ext !== ".js" && ext !== ".mjs" && ext !== ".cjs" && ext !== ".ts") {
      if (THREE_DOTS_RE.test(line)) {
        violations.push(rel + ":" + String(i + 1) + ": forbidden three-dot ellipsis detected");
      }
    }
  }

  // 2. For JS/TS files, check three-dot sequences inside string literals (without flagging JS spread syntax)
  if (ext === ".js" || ext === ".mjs" || ext === ".cjs" || ext === ".ts") {
    STRING_LITERAL_RE.lastIndex = 0;
    let strMatch;
    while ((strMatch = STRING_LITERAL_RE.exec(content)) !== null) {
      if (THREE_DOTS_RE.test(strMatch[0])) {
        const ln = lineNumberAt(content, strMatch.index);
        violations.push(rel + ":" + String(ln) + ": forbidden three-dot ellipsis in string literal");
      }
    }
  }

  // 3 & 4. HTML strict CSP and zero-CDN checks
  if (ext === ".html" || ext === ".htm") {
    SCRIPT_TAG_RE.lastIndex = 0;
    let scriptMatch;
    while ((scriptMatch = SCRIPT_TAG_RE.exec(content)) !== null) {
      const attrs = scriptMatch[1] ?? "";
      const src = getAttr(attrs, "src");
      const type = (getAttr(attrs, "type") ?? "").toLowerCase();
      const ln = lineNumberAt(content, scriptMatch.index);

      if (!src) {
        if (type !== "application/ld+json") {
          violations.push(rel + ":" + String(ln) + ": inline <script> tag violates strict CSP");
        }
      } else if (isExternalAssetUrl(src)) {
        violations.push(rel + ":" + String(ln) + ": external <script src> violates self-only policy (" + src + ")");
      }
    }

    INLINE_HANDLER_RE.lastIndex = 0;
    let handlerMatch;
    while ((handlerMatch = INLINE_HANDLER_RE.exec(content)) !== null) {
      const ln = lineNumberAt(content, handlerMatch.index);
      violations.push(rel + ":" + String(ln) + ": inline event handler " + (handlerMatch[1] ?? "") + " violates strict CSP");
    }

    LINK_STYLESHEET_RE.lastIndex = 0;
    let linkMatch;
    while ((linkMatch = LINK_STYLESHEET_RE.exec(content)) !== null) {
      const attrs = linkMatch[1] ?? "";
      const relAttr = (getAttr(attrs, "rel") ?? "").toLowerCase();
      const href = getAttr(attrs, "href") ?? "";
      const ln = lineNumberAt(content, linkMatch.index);

      if (relAttr.split(/\s+/).includes("stylesheet") && isExternalAssetUrl(href)) {
        violations.push(rel + ":" + String(ln) + ": external stylesheet violates self-only policy (" + href + ")");
      }
      if (href.toLowerCase().startsWith("http://")) {
        violations.push(rel + ":" + String(ln) + ": insecure http:// link detected (" + href + ")");
      }
    }
  }
}

// 5. Ignis demo back-to-top and IntersectionObserver shell parity check
const ignisHtml = fs.readFileSync(path.join(ROOT, "public/apps/ignis/index.html"), "utf8");
const shellJs = fs.readFileSync(path.join(ROOT, "public/shared/shell.js"), "utf8");
if (!ignisHtml.includes('id="ignis-back-to-top"') || !ignisHtml.includes('aria-hidden="true"') || !ignisHtml.includes('tabindex="-1"')) {
  violations.push("public/apps/ignis/index.html: missing accessible back-to-top markup");
}
if (!shellJs.includes("IntersectionObserver") || !shellJs.includes("prefers-reduced-motion: reduce")) {
  violations.push("public/shared/shell.js: back-to-top must use IntersectionObserver and prefers-reduced-motion");
}

if (violations.length > 0) {
  console.error("Static verification FAILED with " + String(violations.length) + " violation(s):");
  for (const item of violations) {
    console.error("  - " + item);
  }
  process.exit(1);
}

console.log(
  "Static verification PASSED across " +
    String(files.length) +
    " file(s): 0 em dashes, 0 ellipses, 0 inline scripts/handlers, 0 external CDNs."
);
