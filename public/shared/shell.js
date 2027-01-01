/* FNX Labs Shared Shell Module
 * Pure ES module, zero inline handlers, strict CSP compatible.
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

const THEME_KEY = "fnx-theme";
const LANG_KEY = "fnx-lang";
const BEP20_WALLET = "0x4B8b80F6718B3Fdf7a20B3F7884701877093EC51";

export const FNX_APPS = [
  { id: "check", label: "Check", host: "check.fnxlabs.net.ar" },
  { id: "status", label: "Status", host: "status.fnxlabs.net.ar" },
  { id: "ignis", label: "Ignis", host: "ignis-demo.fnxlabs.net.ar" },
  { id: "audit", label: "Audit", host: "audit.fnxlabs.net.ar" },
  { id: "compose", label: "Compose", host: "compose.fnxlabs.net.ar" },
  { id: "korvus", label: "Korvus", host: "korvus.fnxlabs.net.ar" },
  { id: "cupo", label: "Cupo", host: "cupo.fnxlabs.net.ar" },
  { id: "roadmap", label: "Roadmap", host: "roadmap.fnxlabs.net.ar" },
  { id: "links", label: "Links", host: "links.fnxlabs.net.ar" }
];

const SHELL_STRINGS = {
  en: {
    skip: "Skip to main content",
    navLabel: "FNX Labs Applications",
    themeLight: "Light",
    themeDark: "Dark",
    themeSwitchToLight: "Switch to light theme",
    themeSwitchToDark: "Switch to dark theme",
    langToggleAria: "Switch language between English and Spanish",
    catalog: "Catalog",
    attribution: "MIT License. Built by Daniel G. Cosenza from FNX Labs.",
    supportLabel: "Voluntary open-source support (async email only):",
    copyWallet: "Copy BEP20",
    copiedWallet: "BEP20 Copied",
    copied: "Copied",
    source: "Source",
    contact: "Email",
    backToTop: "Back to top"
  },
  es: {
    skip: "Ir al contenido principal",
    navLabel: "Aplicaciones de FNX Labs",
    themeLight: "Claro",
    themeDark: "Oscuro",
    themeSwitchToLight: "Cambiar a tema claro",
    themeSwitchToDark: "Cambiar a tema oscuro",
    langToggleAria: "Cambiar idioma entre inglés y español",
    catalog: "Catálogo",
    attribution: "Licencia MIT. Creado por Daniel G. Cosenza de FNX Labs.",
    supportLabel: "Apoyo voluntario open-source (solo correo asíncrono):",
    copyWallet: "Copiar BEP20",
    copiedWallet: "BEP20 Copiado",
    copied: "Copiado",
    source: "Código",
    contact: "Correo",
    backToTop: "Volver arriba"
  }
};

let currentLang = "en";
let currentTheme = "dark";
let activeAppId = "";
let syncThemeButtonFn = null;
const langListeners = new Set();
const themeListeners = new Set();

function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable in restricted browser context
  }
}

function getSharedCookieDomain() {
  const host = window.location.hostname.toLowerCase();
  if (host === "fnxlabs.net.ar" || host.endsWith(".fnxlabs.net.ar")) {
    return ".fnxlabs.net.ar";
  }
  if (host === "danielcosenza.com" || host.endsWith(".danielcosenza.com")) {
    return ".danielcosenza.com";
  }
  return "";
}

function readCookieValue(key, allowedValues) {
  try {
    const parts = document.cookie ? document.cookie.split(";") : [];
    const prefix = key + "=";
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i].trim();
      if (part.startsWith(prefix)) {
        const val = decodeURIComponent(part.slice(prefix.length));
        if (allowedValues.indexOf(val) !== -1) {
          return val;
        }
      }
    }
  } catch {
    // Cookie access unavailable
  }
  return null;
}

function writeCookieValue(key, value) {
  try {
    const domain = getSharedCookieDomain();
    let cookieStr =
      key +
      "=" +
      encodeURIComponent(value) +
      "; Path=/; Max-Age=31536000; SameSite=Lax";
    if (domain) {
      cookieStr += "; Domain=" + domain;
    }
    if (window.location.protocol === "https:") {
      cookieStr += "; Secure";
    }
    document.cookie = cookieStr;
  } catch {
    // Cookie write unavailable
  }
}

function readCookieTheme() {
  return readCookieValue(THEME_KEY, ["light", "dark"]);
}

function writeCookieTheme(theme) {
  writeCookieValue(THEME_KEY, theme);
}

function readCookieLang() {
  return readCookieValue(LANG_KEY, ["en", "es"]);
}

function writeCookieLang(lang) {
  writeCookieValue(LANG_KEY, lang);
}

function readSavedTheme() {
  const cookieTheme = readCookieTheme();
  if (cookieTheme === "light" || cookieTheme === "dark") {
    return cookieTheme;
  }
  const stored = safeStorageGet(THEME_KEY);
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return null;
}

function resolveInitialTheme() {
  const saved = readSavedTheme();
  if (saved) {
    return { theme: saved, explicit: true };
  }
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
    return { theme: "light", explicit: false };
  }
  return { theme: "dark", explicit: false };
}

function updateMetaThemeColor(theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    return;
  }
  if (activeAppId === "ignis") {
    return;
  }
  if (activeAppId === "retro") {
    meta.setAttribute("content", theme === "light" ? "#f6f5f0" : "#090c11");
    return;
  }
  meta.setAttribute("content", theme === "light" ? "#f8fafc" : "#0b1020");
}

function applyTheme(theme, opts) {
  const options = opts || {};
  const normalized = theme === "light" ? "light" : "dark";
  const changed = currentTheme !== normalized || document.documentElement.dataset.theme !== normalized;
  currentTheme = normalized;
  document.documentElement.dataset.theme = normalized;

  if (options.persist) {
    safeStorageSet(THEME_KEY, normalized);
    writeCookieTheme(normalized);
  } else if (options.syncLocal) {
    safeStorageSet(THEME_KEY, normalized);
  }

  updateMetaThemeColor(normalized);

  if (typeof syncThemeButtonFn === "function") {
    syncThemeButtonFn();
  }

  if (changed && !options.silent) {
    const meta = { source: options.source || "api", persist: Boolean(options.persist) };
    themeListeners.forEach((cb) => {
      try {
        cb(normalized, meta);
      } catch {
        // Listener errors should not break shell state updates
      }
    });
  }

  return normalized;
}

export function getTheme() {
  return currentTheme;
}

export function onThemeChange(cb) {
  if (typeof cb !== "function") {
    return function noop() {};
  }
  themeListeners.add(cb);
  return function unsubscribe() {
    themeListeners.delete(cb);
  };
}

export function setTheme(nextTheme, opts) {
  const options = opts ? Object.assign({}, opts) : { persist: true, source: "api" };
  if (options.persist === undefined) {
    options.persist = true;
  }
  if (!options.source) {
    options.source = "api";
  }
  return applyTheme(nextTheme, options);
}

export function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function copyText(text, btnEl, copiedLabel) {
  const payload = String(text == null ? "" : text);
  let ok = false;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(payload);
      ok = true;
    } catch {
      ok = false;
    }
  }

  if (!ok) {
    try {
      const area = document.createElement("textarea");
      area.value = payload;
      area.setAttribute("readonly", "");
      area.className = "fnx-sr-only";
      document.body.appendChild(area);
      area.select();
      ok = document.execCommand("copy");
      document.body.removeChild(area);
    } catch {
      ok = false;
    }
  }

  if (ok && btnEl) {
    const label = copiedLabel || SHELL_STRINGS[currentLang].copied;
    const seq = String((Number(btnEl.dataset.fnxCopySeq) || 0) + 1);
    btnEl.dataset.fnxCopySeq = seq;
    if (!btnEl.classList.contains("copied") || !btnEl.dataset.fnxOriginalText) {
      btnEl.dataset.fnxOriginalText = btnEl.textContent || "";
    }
    btnEl.textContent = label;
    btnEl.classList.add("copied");
    window.setTimeout(() => {
      if (btnEl.dataset.fnxCopySeq !== seq) {
        return;
      }
      if (btnEl.dataset.fnxOriginalText !== undefined) {
        btnEl.textContent = btnEl.dataset.fnxOriginalText;
        delete btnEl.dataset.fnxOriginalText;
      }
      btnEl.classList.remove("copied");
    }, 1800);
  }

  return ok;
}

export async function apiJson(path, opts) {
  const options = opts ? Object.assign({}, opts) : {};
  const headers = new Headers(options.headers || {});
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  let body = options.body;
  if (body !== undefined && body !== null && typeof body === "object" && !(body instanceof FormData) && !(body instanceof Blob) && !(body instanceof URLSearchParams)) {
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    body = JSON.stringify(body);
  }

  const fetchOpts = Object.assign({}, options, { headers, body });
  const response = await fetch(path, fetchOpts);
  const contentType = response.headers.get("content-type") || "";
  let data = null;

  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    const text = await response.text();
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    const msg =
      (data && typeof data === "object" && (data.error || data.message)) ||
      "Request failed with HTTP " + String(response.status);
    const err = new Error(String(msg));
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export function getLang() {
  return currentLang;
}

export function onLangChange(cb) {
  if (typeof cb !== "function") {
    return function noop() {};
  }
  langListeners.add(cb);
  return function unsubscribe() {
    langListeners.delete(cb);
  };
}

function readUrlLang() {
  try {
    const raw = new URLSearchParams(window.location.search).get("lang");
    const normalized = (raw || "").trim().toLowerCase();
    if (normalized === "en" || normalized === "es") {
      return normalized;
    }
  } catch {
    // Ignore malformed query string
  }
  return null;
}

function syncLangQueryParam(lang) {
  try {
    if (!window.history || typeof window.history.replaceState !== "function") {
      return;
    }
    const url = new URL(window.location.href);
    if (lang === "es") {
      url.searchParams.set("lang", "es");
    } else {
      url.searchParams.delete("lang");
    }
    const nextHref = url.pathname + (url.search || "") + (url.hash || "");
    window.history.replaceState(window.history.state, "", nextHref);
  } catch {
    // Ignore history API restrictions
  }
}

function applyLang(nextLang, opts) {
  const options = opts || {};
  const normalized = nextLang === "es" ? "es" : "en";
  currentLang = normalized;
  document.documentElement.lang = normalized;

  if (options.persist !== false) {
    safeStorageSet(LANG_KEY, normalized);
    writeCookieLang(normalized);
  } else if (options.syncLocal) {
    safeStorageSet(LANG_KEY, normalized);
  }

  if (options.updateUrl !== false) {
    syncLangQueryParam(normalized);
  }

  applyStaticI18n(normalized);

  if (!options.silent) {
    langListeners.forEach((cb) => {
      try {
        cb(normalized);
      } catch {
        // Listener errors should not break shell state updates
      }
    });
  }
  return normalized;
}

export function setLang(nextLang, opts) {
  const options = opts ? Object.assign({}, opts) : { persist: true, updateUrl: true };
  if (options.persist === undefined) {
    options.persist = true;
  }
  if (options.updateUrl === undefined) {
    options.updateUrl = true;
  }
  return applyLang(nextLang, options);
}

function applyStaticI18n(lang) {
  const nodes = document.querySelectorAll("[data-i18n-en][data-i18n-es]");
  nodes.forEach((el) => {
    const text = lang === "es" ? el.getAttribute("data-i18n-es") : el.getAttribute("data-i18n-en");
    if (text !== null) {
      el.textContent = text;
    }
  });

  const placeholderNodes = document.querySelectorAll("[data-i18n-placeholder-en][data-i18n-placeholder-es]");
  placeholderNodes.forEach((el) => {
    const val = lang === "es" ? el.getAttribute("data-i18n-placeholder-es") : el.getAttribute("data-i18n-placeholder-en");
    if (val !== null) {
      el.setAttribute("placeholder", val);
    }
  });

  const ariaNodes = document.querySelectorAll("[data-i18n-aria-en][data-i18n-aria-es]");
  ariaNodes.forEach((el) => {
    const val = lang === "es" ? el.getAttribute("data-i18n-aria-es") : el.getAttribute("data-i18n-aria-en");
    if (val !== null) {
      el.setAttribute("aria-label", val);
    }
  });

  const titleNodes = document.querySelectorAll("[data-i18n-title-en][data-i18n-title-es]");
  titleNodes.forEach((el) => {
    const val = lang === "es" ? el.getAttribute("data-i18n-title-es") : el.getAttribute("data-i18n-title-en");
    if (val !== null) {
      el.setAttribute("title", val);
    }
  });
}

function resolveInitialLang(defaultLang) {
  const urlLang = readUrlLang();
  if (urlLang) {
    return urlLang;
  }
  const cookieLang = readCookieLang();
  if (cookieLang) {
    return cookieLang;
  }
  const saved = safeStorageGet(LANG_KEY);
  if (saved === "en" || saved === "es") {
    return saved;
  }
  return defaultLang === "es" ? "es" : "en";
}

function buildAppHref(app) {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return "/?app=" + encodeURIComponent(app.id);
  }
  return "https://" + app.host + "/";
}

function createBrandIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("width", "24");
  svg.setAttribute("height", "24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("fnx-brand-icon");

  const shield = document.createElementNS(ns, "path");
  shield.setAttribute("d", "M32 4 L56 14 V33 C56 47 45 56 32 60 C19 56 8 47 8 33 V14 Z");
  shield.setAttribute("fill", "#121a2f");
  shield.setAttribute("stroke", "#60a5fa");
  shield.setAttribute("stroke-width", "3.5");

  const bolt = document.createElementNS(ns, "path");
  bolt.setAttribute("d", "M35 14 L20 35 H31 L27 50 L44 29 H33 Z");
  bolt.setAttribute("fill", "#fbbf24");

  svg.appendChild(shield);
  svg.appendChild(bolt);
  return svg;
}

function createThemeIcon(kind) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "15");
  svg.setAttribute("height", "15");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("fnx-theme-icon");

  if (kind === "sun") {
    const circle = document.createElementNS(ns, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "4");
    svg.appendChild(circle);

    const rays = [
      ["12", "2", "12", "4"],
      ["12", "20", "12", "22"],
      ["4.93", "4.93", "6.34", "6.34"],
      ["17.66", "17.66", "19.07", "19.07"],
      ["2", "12", "4", "12"],
      ["20", "12", "22", "12"],
      ["6.34", "17.66", "4.93", "19.07"],
      ["19.07", "4.93", "17.66", "6.34"]
    ];
    for (let i = 0; i < rays.length; i += 1) {
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", rays[i][0]);
      line.setAttribute("y1", rays[i][1]);
      line.setAttribute("x2", rays[i][2]);
      line.setAttribute("y2", rays[i][3]);
      svg.appendChild(line);
    }
  } else {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z");
    svg.appendChild(path);
  }

  return svg;
}

function createChevronUpIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "20");
  svg.setAttribute("height", "20");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.25");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const poly = document.createElementNS(ns, "polyline");
  poly.setAttribute("points", "18 15 12 9 6 15");
  svg.appendChild(poly);
  return svg;
}

function initBackToTop(headerEl) {
  let btn = document.querySelector(".fnx-back-to-top");
  if (btn && btn.dataset.fnxBttBound === "1") {
    return btn;
  }

  const initialLabel = (SHELL_STRINGS[currentLang] || SHELL_STRINGS.en).backToTop;
  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fnx-back-to-top";
    btn.appendChild(createChevronUpIcon());
    document.body.appendChild(btn);
  }

  btn.dataset.fnxBttBound = "1";
  btn.setAttribute("aria-label", initialLabel);
  btn.setAttribute("title", initialLabel);
  btn.setAttribute("aria-hidden", "true");
  btn.setAttribute("tabindex", "-1");

  function focusTopLandmark() {
    const target = document.getElementById("top") || headerEl || document.querySelector("header, main, #main-content") || document.body;
    if (!target || typeof target.focus !== "function") {
      return;
    }
    const addedTabindex = !target.hasAttribute("tabindex");
    if (addedTabindex) {
      target.setAttribute("tabindex", "-1");
      target.addEventListener("blur", () => {
        target.removeAttribute("tabindex");
      }, { once: true });
    }
    try {
      target.focus({ preventScroll: true });
    } catch {
      target.focus();
    }
  }

  const THRESHOLD = 160;
  let scrollOpId = 0;
  let isProgrammaticScroll = false;

  function setVisible(visible) {
    if (!visible && document.activeElement === btn) {
      focusTopLandmark();
    }
    btn.classList.toggle("is-visible", visible);
    btn.setAttribute("aria-hidden", visible ? "false" : "true");
    btn.setAttribute("tabindex", visible ? "0" : "-1");
  }

  function syncVisibility() {
    setVisible(window.scrollY > THRESHOLD);
  }

  function stopScroll() {
    if (!isProgrammaticScroll) {
      return;
    }
    scrollOpId += 1;
    isProgrammaticScroll = false;
    window.scrollTo({ top: window.scrollY, behavior: "instant" });
  }

  function scrollToTopAsync() {
    const result = window.scrollTo({ top: 0, behavior: "smooth" });
    if (result instanceof Promise) {
      return result;
    }
    return new Promise((resolve) => {
      let timerId = 0;
      const finish = () => {
        window.clearTimeout(timerId);
        window.removeEventListener("scrollend", finish);
        window.removeEventListener("scroll", onScroll);
        resolve();
      };
      const onScroll = () => {
        window.clearTimeout(timerId);
        if (window.scrollY <= 0) {
          finish();
          return;
        }
        timerId = window.setTimeout(finish, 120);
      };
      window.addEventListener("scrollend", finish, { once: true });
      window.addEventListener("scroll", onScroll, { passive: true });
      timerId = window.setTimeout(finish, 120);
    });
  }

  ["wheel", "touchstart", "keydown"].forEach((evtName) => {
    window.addEventListener(evtName, stopScroll, { passive: true });
  });

  if (typeof window.IntersectionObserver === "function") {
    let sentinel = document.querySelector(".fnx-scroll-sentinel");
    if (!sentinel) {
      sentinel = document.createElement("div");
      sentinel.className = "fnx-scroll-sentinel";
      sentinel.setAttribute("aria-hidden", "true");
      document.body.insertBefore(sentinel, document.body.firstChild);
    }
    const observer = new window.IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) {
        return;
      }
      setVisible(!entry.isIntersecting && window.scrollY > 0);
    }, { threshold: 0 });
    observer.observe(sentinel);
  } else {
    window.addEventListener("scroll", syncVisibility, { passive: true });
  }
  window.addEventListener("pageshow", () => {
    window.requestAnimationFrame(syncVisibility);
  }, { passive: true });

  btn.addEventListener("focusout", (ev) => {
    if (btn.getAttribute("aria-hidden") === "true" && !ev.relatedTarget) {
      focusTopLandmark();
    }
  });

  btn.addEventListener("click", async (ev) => {
    const viaKeyboard = ev.detail === 0;
    const opId = ++scrollOpId;
    const reduced = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    if (reduced || window.scrollY <= 0) {
      isProgrammaticScroll = false;
      window.scrollTo({ top: 0, behavior: "instant" });
      if (viaKeyboard) {
        focusTopLandmark();
      }
      return;
    }

    isProgrammaticScroll = true;
    try {
      await scrollToTopAsync();
    } finally {
      if (opId === scrollOpId) {
        isProgrammaticScroll = false;
      }
    }

    if (opId === scrollOpId && viaKeyboard) {
      focusTopLandmark();
    }
  });

  window.requestAnimationFrame(syncVisibility);
  return btn;
}

export function initShell(options) {
  const opts = options ? Object.assign({}, options) : {};
  const appId = opts.appId || opts.app || "";
  activeAppId = appId;
  const bilingual = Boolean(opts.bilingual);
  const brandName = opts.brandName || (opts.title ? "FNX Labs / " + opts.title : "FNX Labs Apps");
  const homeUrl = opts.homeUrl || "https://www.fnxlabs.net.ar/";
  const homeLabel = opts.homeLabel || "fnxlabs.net.ar";
  const hideAppBar = Boolean(opts.hideAppBar);

  const resolvedTheme = resolveInitialTheme();
  applyTheme(resolvedTheme.theme, {
    persist: false,
    syncLocal: resolvedTheme.explicit,
    silent: true,
    source: "init"
  });
  currentLang = resolveInitialLang(opts.defaultLang || "en");
  document.documentElement.lang = currentLang;

  // Ensure a skip link exists at top of body
  if (!document.querySelector(".fnx-skip-link, .skip-link")) {
    const mainEl = document.querySelector("main");
    if (mainEl && !mainEl.id) {
      mainEl.id = "main-content";
    }
    const skip = document.createElement("a");
    skip.href = mainEl ? "#" + mainEl.id : "#main-content";
    skip.className = "fnx-skip-link";
    skip.textContent = SHELL_STRINGS[currentLang].skip;
    document.body.insertBefore(skip, document.body.firstChild);
  }

  // Build semantic header
  const header = document.createElement("header");
  header.className = "fnx-header";

  const headerInner = document.createElement("div");
  headerInner.className = "fnx-header-inner";

  const brandLink = document.createElement("a");
  brandLink.className = "fnx-brand";
  brandLink.href = homeUrl;
  if (homeUrl.startsWith("http")) {
    brandLink.rel = "noopener noreferrer";
  }
  brandLink.appendChild(createBrandIcon());
  const brandSpan = document.createElement("span");
  brandSpan.textContent = brandName;
  brandLink.appendChild(brandSpan);

  const controls = document.createElement("div");
  controls.className = "fnx-controls";

  let langBtn = null;
  if (bilingual) {
    langBtn = document.createElement("button");
    langBtn.type = "button";
    langBtn.className = "fnx-btn fnx-btn-sm fnx-lang-btn";
    langBtn.setAttribute("data-fnx-lang-toggle", "true");
    langBtn.setAttribute("aria-label", SHELL_STRINGS[currentLang].langToggleAria);
    langBtn.setAttribute("title", SHELL_STRINGS[currentLang].langToggleAria);
    langBtn.setAttribute("aria-pressed", currentLang === "es" ? "true" : "false");
    langBtn.textContent = currentLang === "es" ? "ES | EN" : "EN | ES";
    langBtn.addEventListener("click", () => {
      const next = currentLang === "en" ? "es" : "en";
      setLang(next);
    });
    controls.appendChild(langBtn);
  }

  const themeBtn = document.createElement("button");
  themeBtn.type = "button";
  themeBtn.className = "fnx-btn fnx-btn-sm fnx-theme-btn";
  themeBtn.setAttribute("data-fnx-theme-toggle", "true");

  function syncThemeButton() {
    const dict = SHELL_STRINGS[currentLang] || SHELL_STRINGS.en;
    themeBtn.textContent = "";
    if (currentTheme === "dark") {
      themeBtn.appendChild(createThemeIcon("sun"));
      const labelSpan = document.createElement("span");
      labelSpan.textContent = dict.themeLight;
      themeBtn.appendChild(labelSpan);
      themeBtn.setAttribute("aria-label", dict.themeSwitchToLight);
      themeBtn.setAttribute("title", dict.themeSwitchToLight);
      themeBtn.setAttribute("aria-pressed", "false");
    } else {
      themeBtn.appendChild(createThemeIcon("moon"));
      const labelSpan = document.createElement("span");
      labelSpan.textContent = dict.themeDark;
      themeBtn.appendChild(labelSpan);
      themeBtn.setAttribute("aria-label", dict.themeSwitchToDark);
      themeBtn.setAttribute("title", dict.themeSwitchToDark);
      themeBtn.setAttribute("aria-pressed", "true");
    }
  }

  syncThemeButtonFn = syncThemeButton;

  themeBtn.addEventListener("click", () => {
    const next = currentTheme === "dark" ? "light" : "dark";
    applyTheme(next, { persist: true, source: "user" });
  });
  controls.appendChild(themeBtn);

  headerInner.appendChild(brandLink);
  headerInner.appendChild(controls);
  header.appendChild(headerInner);

  let catalogNavLink = null;
  let navEl = null;

  if (!hideAppBar) {
    navEl = document.createElement("nav");
    navEl.className = "fnx-nav";
    navEl.setAttribute("aria-label", SHELL_STRINGS[currentLang].navLabel);

    const navInner = document.createElement("div");
    navInner.className = "fnx-nav-inner";

    FNX_APPS.forEach((app) => {
      const a = document.createElement("a");
      a.className = "fnx-nav-link";
      a.href = buildAppHref(app);
      a.textContent = app.label;
      if (app.id === appId) {
        a.classList.add("active");
        a.setAttribute("aria-current", "page");
      }
      navInner.appendChild(a);
    });

    const sep = document.createElement("span");
    sep.className = "fnx-nav-sep";
    sep.setAttribute("aria-hidden", "true");
    navInner.appendChild(sep);

    const homeNav = document.createElement("a");
    homeNav.className = "fnx-nav-link fnx-nav-ext";
    homeNav.href = homeUrl;
    homeNav.rel = "noopener noreferrer";
    homeNav.textContent = homeLabel;
    navInner.appendChild(homeNav);

    catalogNavLink = document.createElement("a");
    catalogNavLink.className = "fnx-nav-link fnx-nav-ext";
    catalogNavLink.href = "https://catalog.fnxlabs.net.ar/";
    catalogNavLink.rel = "noopener noreferrer";
    catalogNavLink.textContent = SHELL_STRINGS[currentLang].catalog;
    navInner.appendChild(catalogNavLink);

    navEl.appendChild(navInner);
    header.appendChild(navEl);
  }

  const headerMount = document.getElementById("fnx-header");
  if (headerMount) {
    headerMount.replaceWith(header);
  } else {
    const skipEl = document.querySelector(".fnx-skip-link");
    if (skipEl && skipEl.parentNode === document.body) {
      skipEl.insertAdjacentElement("afterend", header);
    } else {
      document.body.insertBefore(header, document.body.firstChild);
    }
  }

  // Build semantic footer
  const footer = document.createElement("footer");
  footer.className = "fnx-footer";

  const footerInner = document.createElement("div");
  footerInner.className = "fnx-footer-inner";

  const footerTop = document.createElement("div");
  footerTop.className = "fnx-footer-top";

  const attrP = document.createElement("span");
  attrP.textContent = SHELL_STRINGS[currentLang].attribution;

  const footerLinks = document.createElement("div");
  footerLinks.className = "fnx-footer-links";

  const staticFooterLinks = [
    { href: "https://www.fnxlabs.net.ar/", text: "fnxlabs.net.ar" },
    { href: "https://danielcosenza.com/", text: "danielcosenza.com" },
    { href: "https://catalog.fnxlabs.net.ar/", text: "catalog.fnxlabs.net.ar" },
    { href: "https://github.com/dgcosenza/fnxlabs-apps", key: "source" },
    { href: "mailto:contacto@fnxlabs.net.ar", key: "contact" }
  ];

  const dynamicFooterLinks = [];
  staticFooterLinks.forEach((item) => {
    const a = document.createElement("a");
    a.href = item.href;
    if (item.href.startsWith("http")) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    if (item.key) {
      a.textContent = SHELL_STRINGS[currentLang][item.key];
      dynamicFooterLinks.push({ el: a, key: item.key });
    } else {
      a.textContent = item.text;
    }
    footerLinks.appendChild(a);
  });

  footerTop.appendChild(attrP);
  footerTop.appendChild(footerLinks);

  const supportBar = document.createElement("div");
  supportBar.className = "fnx-support-bar";

  const supportLabel = document.createElement("span");
  supportLabel.className = "fnx-support-label";
  supportLabel.textContent = SHELL_STRINGS[currentLang].supportLabel;
  supportBar.appendChild(supportLabel);

  const donationLinks = [
    { href: "https://ko-fi.com/dgcosenza", label: "Ko-fi" },
    { href: "https://www.patreon.com/cw/dgcosenza", label: "Patreon" },
    { href: "https://www.paypal.me/dgcosenza", label: "PayPal.Me" }
  ];

  donationLinks.forEach((d) => {
    const a = document.createElement("a");
    a.className = "fnx-support-link";
    a.href = d.href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = d.label;
    supportBar.appendChild(a);
  });

  const bepBtn = document.createElement("button");
  bepBtn.type = "button";
  bepBtn.className = "fnx-bep20-btn";
  bepBtn.title = "BEP20 (BNB Smart Chain): " + BEP20_WALLET;
  bepBtn.textContent = SHELL_STRINGS[currentLang].copyWallet + ": " + BEP20_WALLET.slice(0, 8) + ".." + BEP20_WALLET.slice(-6);
  bepBtn.addEventListener("click", () => {
    copyText(BEP20_WALLET, bepBtn, SHELL_STRINGS[currentLang].copiedWallet);
  });
  supportBar.appendChild(bepBtn);

  footerInner.appendChild(footerTop);
  footerInner.appendChild(supportBar);
  footer.appendChild(footerInner);

  const footerMount = document.getElementById("fnx-footer");
  if (footerMount) {
    footerMount.replaceWith(footer);
  } else {
    document.body.appendChild(footer);
  }

  const backToTopBtn = initBackToTop(header);

  function syncShellStrings(lang) {
    const dict = SHELL_STRINGS[lang] || SHELL_STRINGS.en;
    const skipEl = document.querySelector(".fnx-skip-link");
    if (skipEl) {
      skipEl.textContent = dict.skip;
    }
    if (navEl) {
      navEl.setAttribute("aria-label", dict.navLabel);
    }
    if (catalogNavLink) {
      catalogNavLink.textContent = dict.catalog;
    }
    if (langBtn) {
      langBtn.textContent = lang === "es" ? "ES | EN" : "EN | ES";
      langBtn.setAttribute("aria-label", dict.langToggleAria);
      langBtn.setAttribute("title", dict.langToggleAria);
      langBtn.setAttribute("aria-pressed", lang === "es" ? "true" : "false");
    }
    attrP.textContent = dict.attribution;
    supportLabel.textContent = dict.supportLabel;
    const walletLabel = dict.copyWallet + ": " + BEP20_WALLET.slice(0, 8) + ".." + BEP20_WALLET.slice(-6);
    if (bepBtn.classList.contains("copied")) {
      bepBtn.dataset.fnxOriginalText = walletLabel;
    } else {
      delete bepBtn.dataset.fnxOriginalText;
      bepBtn.textContent = walletLabel;
    }
    dynamicFooterLinks.forEach((entry) => {
      entry.el.textContent = dict[entry.key];
    });
    if (backToTopBtn) {
      backToTopBtn.setAttribute("aria-label", dict.backToTop);
      backToTopBtn.setAttribute("title", dict.backToTop);
    }
    syncThemeButton();
  }

  onLangChange(syncShellStrings);
  syncShellStrings(currentLang);
  applyStaticI18n(currentLang);

  // Follow OS color scheme changes automatically when no explicit manual preference is saved
  if (window.matchMedia) {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: light)");
    const onOsChange = (ev) => {
      if (readSavedTheme()) {
        return;
      }
      applyTheme(ev.matches ? "light" : "dark", { persist: false, source: "system" });
    };
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", onOsChange);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(onOsChange);
    }
  }

  // Keep tabs and subdomains in sync when preference changes in another tab
  window.addEventListener("storage", (ev) => {
    if (ev.key === THEME_KEY && (ev.newValue === "light" || ev.newValue === "dark")) {
      applyTheme(ev.newValue, { persist: false, source: "sync" });
    } else if (ev.key === LANG_KEY && (ev.newValue === "en" || ev.newValue === "es") && !readUrlLang()) {
      applyLang(ev.newValue, { persist: false, updateUrl: false });
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") {
      return;
    }
    const saved = readSavedTheme();
    if (saved && saved !== currentTheme) {
      applyTheme(saved, { persist: false, syncLocal: true, source: "sync" });
    }
    if (!readUrlLang()) {
      const savedLang = readCookieLang();
      if (savedLang && savedLang !== currentLang) {
        applyLang(savedLang, { persist: false, syncLocal: true, updateUrl: false });
      }
    }
  });

  return {
    getLang,
    setLang,
    onLangChange,
    getTheme,
    onThemeChange,
    setTheme
  };
}
