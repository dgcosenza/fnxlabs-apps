import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

const ROOT = process.cwd();
const ALL_APPS = [
  "check",
  "status",
  "ignis",
  "audit",
  "compose",
  "korvus",
  "cupo",
  "roadmap",
  "links",
  "retro"
];

const EM_DASH_RE = /\u2014|&mdash;|&#8212;|&#x2014;/i;
const ELLIPSIS_RE = /\u2026|&hellip;|&#8230;|&#x2026;/i;
const THREE_DOTS_RE = /\.{3}/;
const STRING_LITERAL_RE = /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;

function extractSectionBlock(dictSrc, langKey) {
  const startRe = new RegExp("\\n  " + langKey + ":\\s*\\{");
  const m = startRe.exec(dictSrc);
  if (!m) return "";
  let idx = m.index + m[0].length;
  let depth = 1;
  let quote = "";
  let escaped = false;
  for (; idx < dictSrc.length && depth > 0; idx += 1) {
    const ch = dictSrc[idx];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        quote = "";
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
    }
  }
  return dictSrc.slice(m.index + m[0].length, idx - 1);
}

function extractTopLevelKeys(block) {
  const keys = [];
  const lines = block.split("\n");
  let depth = 0;
  for (const line of lines) {
    if (depth === 0) {
      const km = /^\s{4}(?:['"]([^'"]+)['"]|([A-Za-z0-9_$]+))\s*:/.exec(line);
      if (km) {
        keys.push(km[1] || km[2]);
      }
    }
    let quote = "";
    let escaped = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (quote) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === "'" || ch === '"' || ch === "`") quote = ch;
      else if (ch === "{") depth += 1;
      else if (ch === "}") depth = Math.max(0, depth - 1);
    }
  }
  return keys.sort();
}

function createFakeDom(initialUrl, initialCookie, initialStorage) {
  const storageMap = new Map(Object.entries(initialStorage || {}));
  let cookieJar = initialCookie || "";
  const cookieWrites = [];
  const historyCalls = [];
  let currentUrl = new URL(initialUrl);

  class FakeElement {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.attrs = new Map();
      this.dataset = {};
      this.children = [];
      this.parentNode = null;
      this.textContent = "";
      this.className = "";
      this.listeners = new Map();
      this.classList = {
        add: (...cls) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach((c) => set.add(c));
          this.className = Array.from(set).join(" ");
        },
        remove: (...cls) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach((c) => set.delete(c));
          this.className = Array.from(set).join(" ");
        },
        contains: (c) => this.className.split(/\s+/).includes(c),
        toggle: (c, force) => {
          const has = this.classList.contains(c);
          const next = force === undefined ? !has : Boolean(force);
          if (next) this.classList.add(c);
          else this.classList.remove(c);
        }
      };
    }
    setAttribute(k, v) {
      this.attrs.set(k, String(v));
      if (k === "id") this.id = String(v);
      if (k === "class") this.className = String(v);
    }
    getAttribute(k) {
      return this.attrs.has(k) ? this.attrs.get(k) : null;
    }
    hasAttribute(k) {
      return this.attrs.has(k);
    }
    removeAttribute(k) {
      this.attrs.delete(k);
    }
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    insertBefore(child, ref) {
      child.parentNode = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      return child;
    }
    get firstChild() {
      return this.children[0] || null;
    }
    replaceWith(node) {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) {
        node.parentNode = this.parentNode;
        this.parentNode.children[idx] = node;
      }
    }
    insertAdjacentElement(pos, node) {
      if (pos === "afterend" && this.parentNode) {
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) {
          node.parentNode = this.parentNode;
          this.parentNode.children.splice(idx + 1, 0, node);
        }
      }
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    click() {
      for (const fn of this.listeners.get("click") || []) {
        fn({ detail: 1, preventDefault() {} });
      }
    }
    focus() {}
  }

  const documentElement = new FakeElement("html");
  documentElement.lang = "en";
  const body = new FakeElement("body");
  const headerMount = new FakeElement("div");
  headerMount.setAttribute("id", "fnx-header");
  const footerMount = new FakeElement("div");
  footerMount.setAttribute("id", "fnx-footer");
  const staticNode = new FakeElement("span");
  staticNode.setAttribute("data-i18n-en", "Hello");
  staticNode.setAttribute("data-i18n-es", "Hola");
  const placeholderNode = new FakeElement("input");
  placeholderNode.setAttribute("data-i18n-placeholder-en", "Search");
  placeholderNode.setAttribute("data-i18n-placeholder-es", "Buscar");
  body.appendChild(headerMount);
  body.appendChild(staticNode);
  body.appendChild(placeholderNode);
  body.appendChild(footerMount);

  function walk(node, out = []) {
    out.push(node);
    for (const c of node.children) walk(c, out);
    return out;
  }

  const doc = {
    documentElement,
    body,
    visibilityState: "visible",
    get cookie() {
      return cookieJar;
    },
    set cookie(val) {
      cookieWrites.push(String(val));
      const pair = String(val).split(";")[0];
      const [k, v] = pair.split("=");
      const map = new Map(
        cookieJar
          .split(";")
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => {
            const i = p.indexOf("=");
            return [p.slice(0, i), p.slice(i + 1)];
          })
      );
      map.set(k.trim(), v ?? "");
      cookieJar = Array.from(map.entries())
        .map(([ck, cv]) => ck + "=" + cv)
        .join("; ");
    },
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_ns, tag) => new FakeElement(tag),
    getElementById: (id) => walk(body).find((n) => n.id === id) || null,
    querySelector: (sel) => {
      const all = walk(body);
      if (sel.includes(".fnx-skip-link")) return all.find((n) => n.classList.contains("fnx-skip-link")) || null;
      if (sel === ".fnx-back-to-top") return all.find((n) => n.classList.contains("fnx-back-to-top")) || null;
      if (sel === ".fnx-scroll-sentinel") return all.find((n) => n.classList.contains("fnx-scroll-sentinel")) || null;
      if (sel === "[data-fnx-lang-toggle]") return all.find((n) => n.getAttribute("data-fnx-lang-toggle") === "true") || null;
      return null;
    },
    querySelectorAll: (sel) => {
      const all = walk(body);
      if (sel === "[data-i18n-en][data-i18n-es]") {
        return all.filter((n) => n.hasAttribute("data-i18n-en") && n.hasAttribute("data-i18n-es"));
      }
      if (sel === "[data-i18n-placeholder-en][data-i18n-placeholder-es]") {
        return all.filter((n) => n.hasAttribute("data-i18n-placeholder-en") && n.hasAttribute("data-i18n-placeholder-es"));
      }
      if (sel === "[data-i18n-aria-en][data-i18n-aria-es]") {
        return all.filter((n) => n.hasAttribute("data-i18n-aria-en") && n.hasAttribute("data-i18n-aria-es"));
      }
      if (sel === "[data-i18n-title-en][data-i18n-title-es]") {
        return all.filter((n) => n.hasAttribute("data-i18n-title-en") && n.hasAttribute("data-i18n-title-es"));
      }
      return [];
    },
    addEventListener() {}
  };

  const win = {
    location: {
      get href() {
        return currentUrl.toString();
      },
      get hostname() {
        return currentUrl.hostname;
      },
      get protocol() {
        return currentUrl.protocol;
      },
      get search() {
        return currentUrl.search;
      }
    },
    history: {
      state: null,
      replaceState(_st, _title, nextHref) {
        historyCalls.push(nextHref);
        currentUrl = new URL(nextHref, currentUrl.origin);
      }
    },
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => {
        storageMap.set(k, String(v));
      }
    },
    scrollY: 0,
    requestAnimationFrame: () => 0,
    setTimeout: () => 0,
    clearTimeout: () => {},
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} })
  };

  return { win, doc, storageMap, cookieWrites, historyCalls, staticNode, placeholderNode };
}

describe("Bilingual EN | ES support across all 10 subdomains", () => {
  it("enforces URL > cookie > localStorage > default precedence, syncs cookie/localStorage/URL, and updates ARIA in shell.js", async () => {
    const shellPath = path.join(ROOT, "public/shared/shell.js");
    const shellSrc = fs.readFileSync(shellPath, "utf8");

    expect(shellSrc).toContain("Cambiar idioma entre inglés y español");
    expect(shellSrc).toContain('catalog: "Catálogo"');
    expect(shellSrc).toContain("solo correo asíncrono");
    expect(shellSrc).toContain('source: "Código"');
    expect(EM_DASH_RE.test(shellSrc)).toBe(false);
    expect(ELLIPSIS_RE.test(shellSrc)).toBe(false);

    const origWindow = globalThis.window;
    const origDocument = globalThis.document;
    try {
      // Case 1: ?lang=es overrides cookie=en and localStorage=en
      const env1 = createFakeDom(
        "https://ignis-demo.fnxlabs.net.ar/?app=ignis&lang=es",
        "fnx-lang=en",
        { "fnx-lang": "en" }
      );
      globalThis.window = env1.win;
      globalThis.document = env1.doc;
      vi.resetModules();
      const mod1 = await import("../public/shared/shell.js");
      const seen = [];
      mod1.onLangChange((l) => seen.push(l));
      mod1.initShell({ appId: "ignis", title: "Ignis", bilingual: true, defaultLang: "en" });

      expect(mod1.getLang()).toBe("es");
      expect(env1.doc.documentElement.lang).toBe("es");
      expect(env1.staticNode.textContent).toBe("Hola");
      expect(env1.placeholderNode.getAttribute("placeholder")).toBe("Buscar");

      const langBtn = env1.doc.querySelector("[data-fnx-lang-toggle]");
      expect(langBtn).not.toBeNull();
      expect(langBtn.getAttribute("aria-pressed")).toBe("true");
      expect(langBtn.textContent).toBe("ES | EN");

      // Toggle back to EN: removes lang param while keeping ?app=ignis, persists cookie + localStorage
      langBtn.click();
      expect(mod1.getLang()).toBe("en");
      expect(env1.doc.documentElement.lang).toBe("en");
      expect(env1.staticNode.textContent).toBe("Hello");
      expect(env1.placeholderNode.getAttribute("placeholder")).toBe("Search");
      expect(langBtn.getAttribute("aria-pressed")).toBe("false");
      expect(env1.storageMap.get("fnx-lang")).toBe("en");
      expect(env1.cookieWrites.at(-1)).toContain("fnx-lang=en");
      expect(env1.cookieWrites.at(-1)).toContain("Domain=.fnxlabs.net.ar");
      expect(env1.cookieWrites.at(-1)).toContain("SameSite=Lax");
      expect(env1.cookieWrites.at(-1)).toContain("; Secure");
      expect(env1.historyCalls.at(-1)).toBe("/?app=ignis");
      expect(seen).toEqual(["en"]);

      // Toggle to ES: adds ?lang=es while keeping ?app=ignis
      langBtn.click();
      expect(mod1.getLang()).toBe("es");
      expect(env1.historyCalls.at(-1)).toBe("/?app=ignis&lang=es");
      expect(env1.cookieWrites.at(-1)).toContain("fnx-lang=es");

      // Case 2: Cookie overrides localStorage when ?lang is absent
      const env2 = createFakeDom(
        "https://retro.danielcosenza.com/",
        "fnx-lang=es",
        { "fnx-lang": "en" }
      );
      globalThis.window = env2.win;
      globalThis.document = env2.doc;
      vi.resetModules();
      const mod2 = await import("../public/shared/shell.js");
      mod2.initShell({ appId: "retro", bilingual: true, defaultLang: "en", hideAppBar: true });
      expect(mod2.getLang()).toBe("es");
      mod2.setLang("en");
      expect(env2.cookieWrites.at(-1)).toContain("Domain=.danielcosenza.com");
    } finally {
      globalThis.window = origWindow;
      globalThis.document = origDocument;
    }
  });

  it("wires all 10/10 apps to shell.js?v=20270101b, onLangChange, getLang, balanced EN/ES dictionaries, and zero em dashes or ellipses", () => {
    for (const app of ALL_APPS) {
      const htmlPath = path.join(ROOT, "public/apps", app, "index.html");
      const jsPath = path.join(ROOT, "public/apps", app, "app.js");
      const html = fs.readFileSync(htmlPath, "utf8");
      const js = fs.readFileSync(jsPath, "utf8");

      expect(html, app + " index.html cache-bust").toContain("./app.js?v=20270101b");
      expect(html, app + " zero inline style=").not.toMatch(/\sstyle\s*=/i);
      expect(js, app + " shell import").toContain("/shared/shell.js?v=20270101b");
      expect(js, app + " imports getLang").toMatch(/\bgetLang\b/);
      expect(js, app + " imports onLangChange").toMatch(/\bonLangChange\b/);
      expect(js, app + " enables bilingual toggle").toMatch(/bilingual:\s*true/);
      expect(js, app + " updates document.title").toContain("document.title");
      expect(js, app + " updates meta description").toContain('meta[name="description"]');

      for (const attrBase of ["data-i18n", "data-i18n-placeholder", "data-i18n-aria", "data-i18n-title"]) {
        const enCount = (html.match(new RegExp("\\b" + attrBase + "-en=", "g")) ?? []).length;
        const esCount = (html.match(new RegExp("\\b" + attrBase + "-es=", "g")) ?? []).length;
        expect(enCount, app + " balanced " + attrBase).toBe(esCount);
      }

      const dictMatch = js.match(/const\s+(I18N|STRINGS)\s*=\s*(\{[\s\S]*?\n\});/);
      expect(dictMatch, app + " defines I18N/STRINGS dictionary").not.toBeNull();
      const dictText = dictMatch?.[2] ?? "";
      const enBlock = extractSectionBlock(dictText, "en");
      const esBlock = extractSectionBlock(dictText, "es");
      const enKeys = extractTopLevelKeys(enBlock);
      const esKeys = extractTopLevelKeys(esBlock);
      expect(enKeys.length, app + " non-empty EN keys").toBeGreaterThan(0);
      expect(esKeys, app + " exact EN/ES key parity").toEqual(enKeys);

      expect(EM_DASH_RE.test(html), app + " HTML em dash").toBe(false);
      expect(ELLIPSIS_RE.test(html), app + " HTML ellipsis").toBe(false);
      expect(THREE_DOTS_RE.test(html), app + " HTML three dots").toBe(false);
      expect(EM_DASH_RE.test(js), app + " JS em dash").toBe(false);
      expect(ELLIPSIS_RE.test(js), app + " JS ellipsis").toBe(false);
      STRING_LITERAL_RE.lastIndex = 0;
      let match;
      while ((match = STRING_LITERAL_RE.exec(js)) !== null) {
        expect(THREE_DOTS_RE.test(match[0]), app + " JS string literal three dots: " + match[0]).toBe(false);
      }
    }
  });

  it("includes complete Spanish translations across cupo/providers.js and retro/vault-data.js", async () => {
    const providersPath = path.join(ROOT, "public/apps/cupo/providers.js");
    const vaultPath = path.join(ROOT, "public/apps/retro/vault-data.js");
    const providersSrc = fs.readFileSync(providersPath, "utf8");
    const vaultSrc = fs.readFileSync(vaultPath, "utf8");

    for (const [label, content] of [
      ["cupo/providers.js", providersSrc],
      ["retro/vault-data.js", vaultSrc]
    ]) {
      expect(EM_DASH_RE.test(content), label + " em dash").toBe(false);
      expect(ELLIPSIS_RE.test(content), label + " ellipsis").toBe(false);
      STRING_LITERAL_RE.lastIndex = 0;
      let m;
      while ((m = STRING_LITERAL_RE.exec(content)) !== null) {
        expect(THREE_DOTS_RE.test(m[0]), label + " three dots: " + m[0]).toBe(false);
      }
    }

    const providersMod = await import("../public/apps/cupo/providers.js");
    expect(providersMod.PROVIDERS).toHaveLength(46);
    for (const p of providersMod.PROVIDERS) {
      expect(Boolean(p.windowsEs && p.windowsEs.length > 5), "cupo provider windowsEs: " + p.id).toBe(true);
      expect(Boolean(p.sourceEs && p.sourceEs.length > 5), "cupo provider sourceEs: " + p.id).toBe(true);
    }

    const vaultMod = await import("../public/apps/retro/vault-data.js");
    expect(vaultMod.SYSTEM_MATRIX).toHaveLength(11);
    for (const s of vaultMod.SYSTEM_MATRIX) {
      expect(Boolean(s.eraLabelEs && s.eraLabelEs.length > 2), "retro system eraLabelEs: " + s.id).toBe(true);
      expect(Boolean(s.latencyEs && s.latencyEs.length > 10), "retro system latencyEs: " + s.id).toBe(true);
      expect(Boolean(s.scalingEs && s.scalingEs.length > 10), "retro system scalingEs: " + s.id).toBe(true);
      expect(Boolean(s.notesEs && s.notesEs.length > 10), "retro system notesEs: " + s.id).toBe(true);
    }
    for (const sh of vaultMod.SHADER_PRESETS) {
      expect(Boolean(sh.costLabelEs && sh.costLabelEs.length > 2), "retro shader costLabelEs: " + sh.id).toBe(true);
      expect(Boolean(sh.summaryEs && sh.summaryEs.length > 10), "retro shader summaryEs: " + sh.id).toBe(true);
      expect(Boolean(sh.pairingEs && sh.pairingEs.length > 10), "retro shader pairingEs: " + sh.id).toBe(true);
    }
    for (const row of vaultMod.DISPLAY_CALIBRATION) {
      expect(Boolean(row.integer4xEs && row.integer4xEs.length > 5), "retro calibration integer4xEs: " + row.tier).toBe(true);
      expect(Boolean(row.maskAdviceEs && row.maskAdviceEs.length > 10), "retro calibration maskAdviceEs: " + row.tier).toBe(true);
    }
    for (const layer of vaultMod.STACK_LAYERS) {
      expect(Boolean(layer.badgeEs && layer.badgeEs.length > 2), "retro stack badgeEs: " + layer.id).toBe(true);
      expect(Boolean(layer.summaryEs && layer.summaryEs.length > 10), "retro stack summaryEs: " + layer.id).toBe(true);
      expect(layer.highlightsEs?.length, "retro stack highlightsEs parity: " + layer.id).toBe(layer.highlights.length);
    }
  });
});
